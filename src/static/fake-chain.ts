// Static build only: a small in-browser model of the chain, served as a JSON-RPC endpoint. The engine, refunds,
// the payment page and the built-in wallet talk to it through ordinary viem/wagmi clients, so the code path is
// the same one the local app runs against Base Sepolia. Blocks advance with wall-clock time (0.2 s each);
// transfers sent through it become Transfer logs that the engine's scanner picks up.
import { decodeFunctionData, encodeAbiParameters, encodeFunctionResult, erc20Abi, getAddress, keccak256, pad, parseAbi, toHex, type Hex } from "viem";
import { getSetting, setSetting } from "@/lib/settings";

const CHAIN_ID_HEX = "0x14a34"; // 84532
const BLOCK_MS = 200;
/** How far the L1-posted ("safe") head trails the tip: 150 blocks ≈ 30 s. */
const SAFE_LAG = 150n;
const TRANSFER_TOPIC = keccak256(toHex("Transfer(address,address,uint256)"));
const STATE_KEY = "static:chain";

const eip3009Abi = parseAbi([
  "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)",
]);
const metaAbi = parseAbi(["function version() view returns (string)"]);

interface Tx {
  hash: Hex;
  block: string;
  from: string;
  to: string | null;
  /** Token transfers only. */
  token?: string;
  recipient?: string;
  value?: string;
}

interface ChainState {
  /** Block number at `t0`. */
  base: string;
  t0: number;
  txs: Tx[];
  /** Addresses that never hold ETH (the built-in wallet), so the payment page offers the gasless path. */
  noEth: string[];
}

let state: ChainState | undefined;

const symbols: Record<string, string> = {};
export function registerTokenSymbol(address: string, symbol: string) {
  symbols[address.toLowerCase()] = symbol;
}

async function load(): Promise<ChainState> {
  if (state) return state;
  const raw = await getSetting(STATE_KEY);
  state = raw ? (JSON.parse(raw) as ChainState) : { base: "0", t0: Date.now(), txs: [], noEth: [] };
  return state;
}

async function save() {
  if (state) await setSetting(STATE_KEY, JSON.stringify(state));
}

/** Starts (or restarts) the chain at `block` now. */
export async function resetChain(block: bigint) {
  state = { base: block.toString(), t0: Date.now(), txs: [], noEth: (await load()).noEth };
  await save();
}

export async function markNoEth(address: string) {
  const s = await load();
  if (!s.noEth.includes(address.toLowerCase())) {
    s.noEth.push(address.toLowerCase());
    await save();
  }
}

function latestOf(s: ChainState) {
  return BigInt(s.base) + BigInt(Math.max(0, Math.floor((Date.now() - s.t0) / BLOCK_MS)));
}

/** Tests: move the chain forward without waiting. */
export async function advanceChain(ms: number) {
  const s = await load();
  s.t0 -= ms;
  await save();
}

export async function latestBlock() {
  return latestOf(await load());
}

function blockHash(n: bigint): Hex {
  return keccak256(toHex(`confluence-block-${n}`));
}

function blockTs(s: ChainState, n: bigint) {
  return Math.floor((s.t0 + Number(n - BigInt(s.base)) * BLOCK_MS) / 1000);
}

function blockJson(s: ChainState, n: bigint) {
  return {
    number: toHex(n),
    hash: blockHash(n),
    parentHash: blockHash(n - 1n),
    timestamp: toHex(blockTs(s, n)),
    baseFeePerGas: "0x1",
    gasLimit: "0x1c9c380",
    gasUsed: "0x0",
    miner: "0x4200000000000000000000000000000000000011",
    nonce: "0x0000000000000000",
    difficulty: "0x0",
    extraData: "0x",
    logsBloom: `0x${"0".repeat(512)}`,
    receiptsRoot: blockHash(n),
    sha3Uncles: blockHash(n),
    stateRoot: blockHash(n),
    transactionsRoot: blockHash(n),
    size: "0x0",
    transactions: [],
    uncles: [],
    mixHash: blockHash(n),
  };
}

function logJson(tx: Tx, logIndex = 0) {
  return {
    address: getAddress(tx.token!),
    topics: [TRANSFER_TOPIC, pad(tx.from as Hex, { size: 32 }), pad(tx.recipient as Hex, { size: 32 })],
    data: encodeAbiParameters([{ type: "uint256" }], [BigInt(tx.value!)]),
    blockNumber: toHex(BigInt(tx.block)),
    blockHash: blockHash(BigInt(tx.block)),
    transactionHash: tx.hash,
    transactionIndex: "0x0",
    logIndex: toHex(logIndex),
    removed: false,
  };
}

function toBlockNumber(s: ChainState, tag: unknown): bigint {
  const latest = latestOf(s);
  if (tag === undefined || tag === "latest" || tag === "pending") return latest;
  if (tag === "safe" || tag === "finalized") return latest - SAFE_LAG;
  if (tag === "earliest") return 0n;
  return BigInt(tag as string);
}

function randomHash(): Hex {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return toHex(b);
}

async function send(tx: { from: string; to?: string; data?: Hex; value?: Hex }): Promise<Hex> {
  const s = await load();
  const hash = randomHash();
  const block = (latestOf(s) + 1n).toString();
  const rec: Tx = { hash, block, from: tx.from.toLowerCase(), to: tx.to?.toLowerCase() ?? null };
  if (tx.to && tx.data && tx.data !== "0x") {
    try {
      const d = decodeFunctionData({ abi: [...erc20Abi, ...eip3009Abi], data: tx.data });
      if (d.functionName === "transfer") {
        const [to, value] = d.args as readonly [string, bigint];
        Object.assign(rec, { token: tx.to.toLowerCase(), recipient: to.toLowerCase(), value: value.toString() });
      } else if (d.functionName === "transferWithAuthorization") {
        const [from, to, value] = d.args as unknown as readonly [string, string, bigint];
        Object.assign(rec, { token: tx.to.toLowerCase(), from: from.toLowerCase(), recipient: to.toLowerCase(), value: value.toString() });
      }
    } catch {
      // Not a token call: a plain contract call with no logs.
    }
  }
  s.txs.push(rec);
  if (s.txs.length > 2000) s.txs = s.txs.slice(-2000);
  await save();
  return hash;
}

function receiptJson(s: ChainState, tx: Tx) {
  const n = BigInt(tx.block);
  return {
    transactionHash: tx.hash,
    transactionIndex: "0x0",
    blockHash: blockHash(n),
    blockNumber: toHex(n),
    from: tx.from,
    to: tx.to,
    status: "0x1",
    type: "0x2",
    gasUsed: "0xc350",
    cumulativeGasUsed: "0xc350",
    effectiveGasPrice: "0x1",
    contractAddress: null,
    logs: tx.token ? [logJson(tx)] : [],
    logsBloom: `0x${"0".repeat(512)}`,
  };
}

/** EIP-1193 request handler. */
export async function fakeRpc({ method, params = [] }: { method: string; params?: unknown[] }): Promise<unknown> {
  const s = await load();
  const p = params as unknown[];
  switch (method) {
    case "eth_chainId":
      return CHAIN_ID_HEX;
    case "net_version":
      return "84532";
    case "eth_blockNumber":
      return toHex(latestOf(s));
    case "eth_getBlockByNumber": {
      const n = toBlockNumber(s, p[0]);
      return blockJson(s, n);
    }
    case "eth_getBlockByHash":
      return blockJson(s, latestOf(s));
    case "eth_getLogs": {
      const f = (p[0] ?? {}) as { fromBlock?: string; toBlock?: string; topics?: (Hex | Hex[] | null)[]; address?: string | string[] };
      const from = f.fromBlock ? toBlockNumber(s, f.fromBlock) : 0n;
      const to = f.toBlock ? toBlockNumber(s, f.toBlock) : latestOf(s);
      const want = (i: number) => {
        const t = f.topics?.[i];
        if (t === undefined || t === null) return null;
        return (Array.isArray(t) ? t : [t]).map((x) => x.toLowerCase());
      };
      const t0 = want(0);
      const t1 = want(1);
      const t2 = want(2);
      const addrs = f.address ? (Array.isArray(f.address) ? f.address : [f.address]).map((a) => a.toLowerCase()) : null;
      return s.txs
        .filter((tx) => tx.token && BigInt(tx.block) >= from && BigInt(tx.block) <= to)
        .map((tx) => logJson(tx))
        .filter((l) => (!t0 || t0.includes(l.topics[0].toLowerCase())) && (!t1 || t1.includes(l.topics[1].toLowerCase())) && (!t2 || t2.includes(l.topics[2].toLowerCase())))
        .filter((l) => !addrs || addrs.includes(l.address.toLowerCase()));
    }
    case "eth_getTransactionReceipt": {
      const tx = s.txs.find((t) => t.hash.toLowerCase() === String(p[0]).toLowerCase());
      if (!tx || BigInt(tx.block) > latestOf(s)) return null;
      return receiptJson(s, tx);
    }
    case "eth_getTransactionByHash": {
      const tx = s.txs.find((t) => t.hash.toLowerCase() === String(p[0]).toLowerCase());
      if (!tx) return null;
      return { hash: tx.hash, blockHash: blockHash(BigInt(tx.block)), blockNumber: toHex(BigInt(tx.block)), from: tx.from, to: tx.to, input: "0x", value: "0x0", nonce: "0x0", gas: "0xc350", gasPrice: "0x1", type: "0x0", transactionIndex: "0x0", chainId: CHAIN_ID_HEX, v: "0x1b", r: "0x1", s: "0x1" };
    }
    case "eth_call": {
      const call = p[0] as { to: string; data: Hex };
      const sym = symbols[call.to.toLowerCase()] ?? "USDC";
      try {
        const d = decodeFunctionData({ abi: [...erc20Abi, ...metaAbi], data: call.data });
        switch (d.functionName) {
          case "balanceOf":
            return encodeFunctionResult({ abi: erc20Abi, functionName: "balanceOf", result: 1_000_000_000n });
          case "symbol":
            return encodeFunctionResult({ abi: erc20Abi, functionName: "symbol", result: sym });
          case "name":
            return encodeFunctionResult({ abi: erc20Abi, functionName: "name", result: sym });
          case "decimals":
            return encodeFunctionResult({ abi: erc20Abi, functionName: "decimals", result: 6 });
          case "version":
            return encodeFunctionResult({ abi: metaAbi, functionName: "version", result: "2" });
        }
      } catch {
        // fall through
      }
      return "0x";
    }
    case "eth_getBalance":
      return s.noEth.includes(String(p[0]).toLowerCase()) ? "0x0" : "0xde0b6b3a7640000";
    case "eth_getCode":
      return "0x";
    case "eth_getTransactionCount":
      return "0x0";
    case "eth_estimateGas":
      return "0xc350";
    case "eth_gasPrice":
      return "0x3b9aca00";
    case "eth_maxPriorityFeePerGas":
      return "0x1";
    case "eth_feeHistory":
      return { oldestBlock: toHex(latestOf(s)), baseFeePerGas: ["0x1", "0x1"], gasUsedRatio: [0.1], reward: [["0x1"]] };
    case "eth_sendTransaction":
      return send(p[0] as { from: string; to?: string; data?: Hex; value?: Hex });
    default:
      throw Object.assign(new Error(`Method ${method} is not supported`), { code: 4200 });
  }
}
