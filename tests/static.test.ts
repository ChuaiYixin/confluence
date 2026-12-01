// The static site's backend, end to end in Node: the app's own engine on SQLite/WebAssembly and the local
// chain model, starting from public/demo/seed.db. Run through `npm test` (tsconfig.static.json maps the
// database and i18n modules the way the static build does).
//   checkout → built-in wallet signs a gasless authorisation → chain → success → funds available → refund → settle
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";

process.env.NEXT_PUBLIC_STATIC = "1";
const g = globalThis as unknown as { __confluenceWasmDir: string; __confluenceSeed: Uint8Array };
g.__confluenceWasmDir = "node_modules/sql.js/dist";
g.__confluenceSeed = new Uint8Array(fs.readFileSync("public/demo/seed.db"));

test("static site: a full payment, refund and settlement run in the browser stack", { skip: !fs.existsSync("public/demo/seed.db") }, async () => {
  const { openStaticDb, db, schema } = await import("../src/static/db");
  const { eq } = await import("drizzle-orm");
  await openStaticDb();
  const { getSetting } = await import("../src/lib/settings");
  const { setStaticAddresses } = await import("../src/lib/hd");
  const addr = JSON.parse((await getSetting("static:addresses"))!);
  setStaticAddresses(addr.start, addr.list, addr.sponsor);
  const chain = await import("../src/static/fake-chain");
  await chain.resetChain(BigInt((await getSetting("cursor:base-sepolia"))!));

  const { createCheckout } = await import("../src/lib/payments");
  const { scan, evaluate, expire } = await import("../src/lib/engine");
  const { processRefunds } = await import("../src/lib/refunds");
  const tick = async () => {
    const r = await scan();
    await evaluate(r.latest, r.safe);
    await expire(r.latestTs);
    await processRefunds();
  };
  const pr = async (id: string) => (await db.query.paymentRequests.findFirst({ where: eq(schema.paymentRequests.id, id) }))!;

  // 1. Order: a fresh deposit address from the pre-derived list.
  const { paymentRequestId } = await createCheckout({ quantity: 1, fullName: "Jordan Lee", email: "jordan@example.com", country: "US", shippingAddress: "1 Main St" } as never);
  assert.ok(paymentRequestId, "payment request created");
  const p0 = await pr(paymentRequestId);
  assert.equal(p0.address, addr.list[0]);

  // 2. Built-in wallet signs an EIP-3009 authorisation; the gasless route verifies it and submits it.
  const buyer = privateKeyToAccount(generatePrivateKey());
  const { TRANSFER_WITH_AUTHORIZATION_TYPES, usdcDomain } = await import("../src/lib/eip3009-types");
  const now = Math.floor(Date.now() / 1000);
  const auth = { from: buyer.address, to: p0.address as `0x${string}`, value: p0.amountOnchain, validAfter: "0", validBefore: String(now + 1800), nonce: `0x${"ab".repeat(32)}` as `0x${string}` };
  const signature = await buyer.signTypedData({ domain: usdcDomain(), types: TRANSFER_WITH_AUTHORIZATION_TYPES, primaryType: "TransferWithAuthorization", message: { ...auth, value: BigInt(auth.value), validAfter: 0n, validBefore: BigInt(auth.validBefore) } });
  const { POST: gasless } = await import("../src/app/api/payments/[id]/gasless/route");
  const res = await gasless(new Request("http://x/api", { method: "POST", body: JSON.stringify({ authorization: auth, signature }) }), { params: Promise.resolve({ id: paymentRequestId }) });
  assert.equal(res.status, 200, await res.clone().text());

  // 3. The scanner finds it on the chain model; a few seconds of blocks later the buyer sees success.
  await chain.advanceChain(1000);
  await tick();
  assert.equal((await pr(paymentRequestId)).status, "confirming");
  await chain.advanceChain(15_000);
  await tick();
  await tick();
  const p1 = await pr(paymentRequestId);
  assert.equal(p1.status, "succeeded");
  assert.equal(p1.payerAddress?.toLowerCase(), buyer.address.toLowerCase());

  // 4. Once the block is behind the safe head, the merchant's funds are available.
  await chain.advanceChain(40_000);
  await tick();
  assert.equal((await pr(paymentRequestId)).fundsStatus, "available");

  // 5. Refund in full: goes back to the paying wallet through the same EIP-3009 path, on the chain model.
  const { createRefund } = await import("../src/lib/refunds");
  const { refundableOnchain } = await import("../src/lib/queries");
  const p2 = await pr(paymentRequestId);
  const refunds = await db.select().from(schema.refunds).where(eq(schema.refunds.paymentRequestId, p2.id));
  const r = await createRefund({ pr: p2, reason: "merchant_full", kind: "full", amountOnchain: refundableOnchain(p2, refunds) });
  assert.equal(r.method, "eip3009");
  await tick();
  await chain.advanceChain(5_000);
  await tick();
  const done = (await db.query.refunds.findFirst({ where: eq(schema.refunds.id, r.id) }))!;
  assert.equal(done.status, "succeeded");
  assert.match(done.txHash ?? "", /^0x[0-9a-f]{64}$/);
  assert.equal((await pr(paymentRequestId)).status, "refunded");

  // 6. Settlement still runs on the seed's available balance.
  const { runSettlement } = await import("../src/lib/settlement");
  const { availableToSettle } = await import("../src/lib/settlement");
  if ((await availableToSettle()).items.length) assert.match(await runSettlement(), /^stl_/);
});
