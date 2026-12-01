// HD wallet derivation (server only). One seed in .env; BIP-44 path m/44'/60'/0'/0/i.
//   i = 0      -> platform gas sponsor ("treasury") — pays gas for refunds, never holds customer funds
//   i = 1, 2.. -> one deposit address per payment request (PRD R7), so every transfer maps to exactly one order
import { mnemonicToAccount, toAccount, type HDAccount, type LocalAccount } from "viem/accounts";
import { IS_STATIC } from "@/static/flag";

export const GAS_SPONSOR_INDEX = 0;

// Static build: no seed ships to the browser. Addresses are derived ahead of time (scripts/build-demo-db.ts)
// and handed in at startup; signing returns a well-formed placeholder the chain model accepts.
const staticAddresses: { start: number; list: `0x${string}`[]; sponsor?: `0x${string}` } = { start: 1, list: [] };
export function setStaticAddresses(start: number, list: `0x${string}`[], sponsor: `0x${string}`) {
  Object.assign(staticAddresses, { start, list, sponsor });
}
const PLACEHOLDER_SIG = `0x${"11".repeat(32)}${"22".repeat(32)}1b` as const;
function staticAccount(index: number): LocalAccount {
  const { start, list, sponsor } = staticAddresses;
  const address = index === GAS_SPONSOR_INDEX ? sponsor! : list[(((index - start) % list.length) + list.length) % list.length];
  return toAccount({
    address,
    signMessage: async () => PLACEHOLDER_SIG,
    signTransaction: async () => PLACEHOLDER_SIG,
    signTypedData: async () => PLACEHOLDER_SIG,
  });
}

function mnemonic() {
  const m = process.env.PLATFORM_MNEMONIC?.trim();
  if (!m) throw new Error("PLATFORM_MNEMONIC is missing — run `npm run setup` to generate a local testnet seed.");
  return m;
}

export function deriveAccount(index: number): HDAccount {
  if (IS_STATIC) return staticAccount(index) as unknown as HDAccount;
  return mnemonicToAccount(mnemonic(), { addressIndex: index });
}

export function deriveAddress(index: number) {
  return deriveAccount(index).address;
}

export function gasSponsor() {
  return deriveAccount(GAS_SPONSOR_INDEX);
}
