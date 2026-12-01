# PRD additions: requirements and decisions added during the prototype stage (v1.1, to be merged into the main PRD once Yixin confirms)

> Chinese original: [PRD-additions.md](PRD-additions.md)

After the prototype ran end to end, a few gaps in the main PRD showed up. Each item below is already built in the prototype. IDs continue after R17 so they can be traced.

## New requirements

| ID | Step | Requirement | Acceptance criteria | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| R18 | Checkout | **Gasless payment**: the buyer signs once (an EIP-3009 authorisation), and the platform submits the transaction and pays the network fee | The buyer can complete payment without spending ETH; the platform only relays authorisations that "pay this order's receiving address, for exactly the amount due" | P0 (proposed) | ✅ Ran for real on testnet |
| R19 | Metrics | **Checkout funnel and drop-off reasons**: view checkout → request created → payment page opened → wallet connected or QR scanned → signed → seen on-chain → succeeded; record drop-off reasons (rejected in wallet, no gas, not enough USDC, wrong chain, …) | "Payment completion rate" can be broken down by step, and wallet transfers can be told apart from gasless payments | P0 (proposed) | ✅ |

The prototype also has a Chinese/English UI switch and a three-part onboarding tour in the console. These are demo tools, not product requirements.

## Revisions to existing decisions

**Decision 2 (confirmation threshold) is now set from measured data**
- Measured on Base Sepolia: one block every 0.2 seconds (over 10,000 blocks). The `safe` head (block committed to Ethereum L1) lags the latest block by about 1–2 minutes; `finalized` lags by about 15–16 minutes.
- Buyer sees success: 10 blocks for small amounts (about 2 seconds), 50 blocks for large amounts (about 10 seconds). Measured median: 3.4 seconds (5 payments).
- Merchant funds available: when the block reaches the `safe` head, with one more reorg check before release. Measured median: 92 seconds (5 payments), which meets the "payment to available < 15 minutes" metric.
- Large orders could wait for `finalized` instead. This is left for engineering review.

## New trade-off

**Gasless: the platform pays gas to buy conversion.** It removes one of the main stablecoin failure causes in the card comparison table, "no token to pay the network fee". On risk, the platform only relays authorisations with "exactly the right amount and exactly the right address", limited to once per request every 30 seconds, so it can't be abused to burn gas. Testnet fees don't reflect mainnet costs; the numbers must be redone with real mainnet fees before launch.

## Verified (2026-11-05)
- Travel rule threshold: [MAS Notice PSN02](https://www.mas.gov.sg/-/media/amld-amendments---30-june-2025/mas-notice-psn02.pdf) (revised 30 June 2025), paragraphs 13.4 and 13.6, confirms S$1,500. Above the threshold, the notice also requires verifying the originator's identity; the prototype only collects the fields and does not do this step.
- Stripe fees: the [Shadeform customer story](https://stripe.com/customers/shadeform) says 1.5% for stablecoin payments and 4.5% for international credit cards. This is one customer's rate; the public price list was not verified.
- Update (2026-12-01): the public price list is now verified. [Stripe's US pricing page](https://stripe.com/pricing) lists stablecoin payments at 1.5% of the transaction amount in USD, and domestic cards at 2.9% + 30¢, plus 1.5% for international cards and 1% if currency conversion is required. The S$1,500 threshold in MAS PSN02 paragraphs 13.4 and 13.6 was also re-checked. See "Sources" in the main PRD.

## Still to verify or decide
- How to refund buyers who paid from an exchange (main PRD, open question 1): still unresolved. The checkout page currently only reminds buyers to pay from their own wallet.
- Whether large orders should wait for `finalized` (about 16 minutes): to be decided together with the results of merchant interviews.

## Requirements removed from the prototype (2026-12-01, Yixin's decision)
- **R16 buyer-location gating** and the **enhanced travel-rule tier** for large orders (residential address, date of birth and a signed proof of wallet control above S$1,500) were taken out of the prototype so a visitor from any country can complete the flow. The PRD still requires both; a production launch would need them back. Every order still keeps a basic payer record (name, country, email, paying wallet).
