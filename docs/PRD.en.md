# PRD: Stablecoin Cross-Border Checkout (Portfolio Piece 1)

> Chinese original: [PRD.md](PRD.md)

2026-10-23 · Yixin

> The original lives in a Claude document: https://claude.ai/artifact/NFr6QYn4WzgDMqNQuA8jgw . This file is an exported copy. If the two differ, Yixin's latest note wins.

## Summary

A stablecoin checkout product for Singapore cross-border e-commerce merchants: overseas buyers pay in USDC, and merchants receive SGD or USDC, as they choose.

- **Users**: small and mid-sized Singapore cross-border e-commerce merchants (the paying customers), and their overseas buyers.
- **Scenario**: a US buyer places a USD 120 order with a Singapore store and pays with USDC from their wallet. The merchant sees the money the same day, and it is converted to SGD and credited automatically, according to the merchant's settings.
- **Success criteria**: three things must beat the merchant's current cross-border card acquiring: the conversion rate from the buyer clicking "Pay with USDC" to a successful payment, the merchant's all-in cost per order, and the time from payment to funds landing in the merchant's account (target values are in "Metrics").

This is a mock PRD for a portfolio. "We" are a fictional Singapore payment service provider. Every external fact is cited.

## Background and problem

The payment problem for small cross-border merchants is "expensive, slow, and exposed to chargebacks". Stablecoins solve the first two, but bring two new problems: buyer friction and compliance.

**Merchant pain points**

- **High fees**: cross-border card acquiring charges card fees, cross-border fees and an FX spread. For reference, one analysis compares Stripe's stablecoin payments (1.5% of the transaction) with card payments (2.9% of the transaction plus USD 0.30) [Eco](https://eco.com/support/en/articles/15083174-stripe-stablecoin-payments-2026).
- **Slow settlement**: card payments go through clearing and settlement, so the merchant gets the money days later. Small merchants have their cash flow tied up.
- **Chargeback risk**: buyers can file a chargeback long after the purchase. The merchant loses both the goods and the money.

**What stablecoins solve**

- An on-chain transfer completes in seconds to minutes and cannot be reversed. There are no chargebacks.
- A USD stablecoin is pegged one-to-one to the US dollar, so there is no currency conversion on the buyer's side.

**New problems stablecoins bring**

- **Buyer friction**: the buyer needs a wallet, needs USDC, and must pick the right chain. Sending on the wrong chain or sending the wrong amount are the most common failures.
- **No chargebacks also means no buyer protection**: only the merchant can start a refund. The platform has to design dispute handling separately.
- **Compliance**: anti-money laundering, the travel rule and restrictions based on the buyer's location all have to be built into the product.

## Goals and non-goals

Version 1 does only three things: get paid, match the payment, and cash out. Everything else waits for the next version.

**Goals**

1. A buyer can pay with USDC on a single page, without copying an address or calculating an amount.
2. The merchant sees the status of every payment in the dashboard, matched one-to-one with their own order numbers.
3. The merchant can keep USDC, or have it converted to SGD automatically and paid into a Singapore bank account.
4. The merchant can issue a refund, sent back to the buyer's original paying address.

**Non-goals (not in version 1)**

- Other stablecoins (USDT, XSGD, etc.): get one working first.
- Fiat on-ramp for buyers: we only serve buyers who already hold USDC.
- Agent-initiated payments: add them once the checkout flow is stable.
- Dispute arbitration: version 1 only offers merchant-initiated refunds.
- Subscriptions and instalments.

## Users and scenarios

Each of the three roles has one main fear: the buyer fears losing the money in transit, the merchant fears not getting paid, and finance fears the books not matching.

| Role | Who | Job to be done | Biggest fear |
| --- | --- | --- | --- |
| Merchant | Owner of a small Singapore cross-border e-commerce business selling designer accessories; average order about USD 100 | Add a cheaper way to get paid, and get the money sooner | Receiving money of unknown origin; money stuck on-chain that can't be cashed out |
| Buyer | US consumer who already holds USDC in a self-custody wallet or on an exchange | Pay as smoothly as with a card | Sending on the wrong chain, sending the wrong amount, paying and the merchant not recognising it |
| Finance / ops | The merchant's part-time accountant, or the platform's own ops staff | Match on-chain receipts to orders and bank credits every day | An on-chain transaction with no matching order |

Why the scenario uses a US buyer: some Southeast Asian markets restrict crypto assets as a means of payment. For example, Bank Indonesia prohibits using cryptocurrency as a means of payment [BeInCrypto](https://beincrypto.com/indonesian-bank-prohibits-cryptocurrency-payment-tool/). So access based on the buyer's location is itself a product requirement. See "Compliance and risk".

## End-to-end flow

One payment involves five parties and eight steps. The design principle: we absorb the complexity, and the buyer does only two things, choose the payment method and sign.

```mermaid
flowchart LR
  subgraph Buyer
    A[Choose USDC]
    C[Sign payment in wallet]
  end
  subgraph Us
    B[Create payment request<br/>amount · address · chain · 15 min]
    E[Screen and match order<br/>freeze for review on a hit]
    G[Daily conversion to SGD]
  end
  subgraph Blockchain
    D[On-chain confirmation]
  end
  subgraph Merchant
    F[Receive success notice<br/>Webhook]
  end
  subgraph Bank
    H[SGD credited]
  end
  A --> B --> C --> D --> E --> F --> G --> H
```

The buyer acts only at A and C. Screening and matching happen before the merchant sees "success", so money of questionable origin never enters the merchant's balance.

## Functional requirements

17 requirements, 14 of them P0. The test for priority: without it, would money fail to arrive, fail to match, or breach compliance?

| ID | Step | Requirement | Acceptance criteria | Priority |
| --- | --- | --- | --- | --- |
| R1 | Checkout | The checkout page offers "Pay with USDC" and creates a payment request per order: amount, receiving address, chain, expiry time | One order maps to only one active payment request | P0 Must |
| R2 | Checkout | The buyer chooses a chain. Only supported chains are shown, with estimated network fee and confirmation time | Unsupported chains cannot be selected | P0 Must |
| R3 | Checkout | Support both connecting a wallet and scanning a QR code; amount and address are filled in automatically | The buyer never types an amount or address by hand | P0 Must |
| R4 | Checkout | The payment request has a countdown and expires when it ends | Funds that arrive after expiry go to the exception queue (R14) | P0 Must |
| R5 | On-chain confirmation | Watch the receiving address and mark success based on each chain's confirmation threshold | Thresholds are configurable per chain; below the threshold the status is "Confirming" | P0 Must |
| R6 | On-chain confirmation | Buyer and merchant both see the status in real time: Awaiting payment, Confirming, Succeeded, Expired, Exception | The display refreshes within 5 seconds of a status change | P0 Must |
| R7 | On-chain confirmation | Each payment request uses its own receiving address; incoming funds are matched to the order automatically | 100% of normal payments are matched automatically, with no manual work | P0 Must |
| R8 | Merchant crediting | The merchant dashboard lists each order: order number, amount, chain, transaction hash, status, fee | Every payment can be opened in a block explorer to check | P0 Must |
| R9 | Merchant crediting | Status changes are sent to the merchant's system by webhook | Failed deliveries retry automatically; the merchant can see the delivery log | P0 Must |
| R10 | Payout | The merchant sets a settlement preference: keep USDC, or convert to SGD daily and pay into a Singapore bank account | The rate and fees are shown before conversion; each credit can be traced back to its orders | P0 Must |
| R11 | Payout | Merchants who keep USDC can withdraw to their own allowlisted wallets | Adding a new allowlisted address requires a second verification | P1 Should |
| R12 | Reconciliation | Daily reconciliation statement: three-way match of on-chain receipts, FX conversion and bank credits; exportable as CSV | Mismatched amounts are flagged red automatically | P0 Must |
| R13 | Refund | The merchant starts a full refund, sent back to the buyer's original paying address | The address is screened again before the refund; the buyer gets a refund notice | P0 Must |
| R14 | Exceptions | Exception queue for funds: underpaid, overpaid, arrived after expiry, non-USDC token received | Each type has a default handling rule; see "Exceptions and edge cases" | P1 Should |
| R15 | Compliance | The paying address is screened for sanctions and high risk before crediting | Funds that hit are frozen for review and do not enter the merchant's balance | P0 Must |
| R16 | Compliance | Buyer-location access: USDC payment is not shown in restricted regions | The compliance team can edit the access list in the back office | P0 Must |
| R17 | Checkout | Partial refunds; multi-language checkout page | Version 2 | P2 Could |

Merchant KYB onboarding happens before this product and is out of scope for this document.

## Key product decisions and trade-offs

Each of the five decisions trades off "buyer experience" against "merchant risk".

**1. Which chains to support**

- Chosen: version 1 supports only three chains, one major public chain plus two chains with low fees and fast confirmation, e.g. Ethereum, Base, Solana.
- Not chosen: support every chain where USDC is issued.
- Why: every extra chain adds another set of listeners, confirmation rules and payout routes, and another way to send on the wrong chain. For reference, Stripe's stablecoin payments also support only a few chains [Eco](https://eco.com/support/en/articles/15083174-stripe-stablecoin-payments-2026).

**2. How to set the confirmation threshold**

- Chosen: configured per chain, with different thresholds for small and large amounts. For small amounts we can tell the buyer "payment succeeded" sooner, but the merchant's balance only becomes available after final confirmation.
- Not chosen: wait for final confirmation on every chain before telling the buyer.
- Why: splitting "buyer sees success" and "merchant funds available" into two states lets us serve both experience and safety. The exact threshold for each chain is pending engineering review.

**3. How long to lock the rate**

- Chosen: the buyer side is priced in USD and the USDC amount does not change; the payment request is valid for 15 minutes initially. On the merchant side, the SGD conversion rate is set at daily settlement and shown in the dashboard in advance.
- Not chosen: quote the buyer in SGD.
- Why: paying in USD is the most intuitive for a USD buyer. FX risk stays in the merchant's settlement step, where the merchant chooses to keep USDC or convert to SGD.

**4. How refunds work**

- Chosen: refunds go only to the original paying address, in USDC. This matches Stripe's approach: stablecoin refunds go back to the buyer's original wallet address [Eco](https://eco.com/support/en/articles/15083174-stripe-stablecoin-payments-2026).
- Not chosen: let the buyer provide a new address.
- Why: a new address is the most common entry point for fraud and money laundering. The cost: buyers who paid from an exchange may not receive the refund directly. This is listed under open questions.

**5. Which currency to settle to the merchant**

- Chosen: by default, convert to SGD automatically every day; the merchant can switch to keeping USDC.
- Not chosen: keep USDC by default.
- Why: target merchants pay their costs and salaries in SGD, so the default should be one most of them never need to change. For merchants new to crypto, "the money is back in the bank" is also the strongest sense of safety.

## Exceptions and edge cases

On-chain transfers cannot be reversed, so every exception needs a default handling rule decided in advance, not a judgement call by support on the day.

| Exception | How it happens | Default handling | What the buyer sees |
| --- | --- | --- | --- |
| Underpaid | Buyer transfers manually, deducts the network fee or types the wrong amount | Can top up the difference while the payment request is valid; after expiry, refund in full | "X USDC still due", one-click top-up |
| Overpaid | Duplicate payment or wrong amount | Complete the order as normal; refund the excess to the original address automatically | "The extra X USDC will be refunded" |
| Arrived after expiry | Buyer transfers after the countdown ends | Goes to the exception queue; if the item is still in stock the merchant confirms acceptance, otherwise refund | "Payment expired, waiting for the merchant to confirm" |
| Wrong chain | Pays on chain A but sends to an address format for chain B | Best-effort recovery for chains with the same address format; others cannot be recovered; rely on checkout to prevent it | Large chain name shown before paying; wallet switches chain automatically on connect |
| Non-USDC token received | Buyer sends USDT or another token | Not credited; refunded after manual review | "Only USDC is accepted" |
| Address screening hit | Paying address is on a sanctions or high-risk list | Frozen for review, not added to the merchant's balance, handled under the compliance process | "Payment processing", screening result not disclosed |
| Chain congestion or reorg | Confirmation takes longer, or a confirmed transaction is rolled back | Merchant balance is not released before final confirmation (see decision 2) | "Confirming, about X minutes left" |
| Paid from an exchange | Paying address is an exchange hot wallet, not owned by the buyer | Credited as normal; a refund may not reach the buyer, see open questions | Before paying: "We recommend paying from your own wallet" |

## Compliance and risk

This section lists only the points that shape product design. The full analysis is in portfolio piece 2. This is not legal advice.

- **Singapore travel rule**: under MAS Notice PSN02, transfers between digital payment token service providers must carry originator and beneficiary information at any amount, and fuller information above SGD 1,500 [Notabene](https://notabene.id/world/singapore). The SGD 1,500 threshold has been checked against the original [MAS Notice PSN02](https://www.mas.gov.sg/-/media/amld-amendments---30-june-2025/mas-notice-psn02.pdf) (version last revised 30 June 2025, paragraphs 13.4 and 13.6; above the threshold, the notice also requires verifying the originator's identity). This means the checkout page must be able to collect buyer information, tiered by amount.
- **Self-custody wallets**: the same source (Notabene) says transactions with self-custody wallets are not subject to the travel rule but are high risk and call for enhanced due diligence, including verifying that the customer actually controls the wallet. In the product, "connect wallet and sign" can complete this verification along the way. This is one reason R3 recommends connecting a wallet first.
- **Buyer location**: some markets restrict crypto-asset payments. This maps to the R16 access list.
- **Sanctions screening**: both paying and refund addresses are screened. This maps to R13 and R15.
- **Licensing**: offering this kind of service in Singapore requires the relevant licence under the Payment Services Act. The mock assumes "we" are licensed.

## Metrics

The North Star metric is "weekly value of stablecoin orders successfully credited": it requires both that the buyer can pay and that the merchant gets paid. The targets below are assumptions for the portfolio, not backed by real data. After launch, reset them with the first month of data.

| Metric | Definition | Assumed target | Why it matters |
| --- | --- | --- | --- |
| Payment completion rate | Share of payment requests paid successfully within the validity window | No lower than the merchant's current card payment completion rate | Shows whether buyer friction is too high |
| Exception rate | Incoming payments sent to the exception queue ÷ all incoming payments | Below 2% | Measures the error-prevention design of checkout |
| Payment-to-available time | Median time from buyer payment to merchant balance available | Under 15 minutes | The "fast" that merchants care about most |
| SGD settlement time | Time from payment to SGD landing in the merchant's bank account | By the next business day | Merchant cash flow |
| Merchant all-in fee rate | Platform fee + FX cost, as a share of order value | Lower than the merchant's current cross-border card acquiring | The reason a merchant turns it on |
| Auto-reconciliation rate | Share matched to orders and bank credits without manual work | Above 98% | Whether finance is willing to keep using it |

Counter-metrics (must not get worse): refund failure rate, address-screening false-positive rate.

## Cards vs stablecoins

For the same USD 120 cross-border order, the two routes differ mainly in settlement speed, chargebacks and buyer friction.

| Step | Bank card | Stablecoin (this product) |
| --- | --- | --- |
| What the buyer needs | A card | A wallet and USDC on the right chain |
| Authorisation | Issuer approves or declines in real time | Buyer signs in the wallet |
| Clearing and settlement | Cleared through the card network, settled to the merchant by the acquirer; takes days | Funds arrive on on-chain confirmation; SGD conversion at daily settlement |
| Fee reference | Stripe card payments: 2.9% + USD 0.30 | Stripe stablecoin payments: 1.5% |
| Chargebacks | Buyer can file; merchant bears the risk | None; only merchant-initiated refunds |
| FX | Converted by issuer or acquirer, with a spread | No conversion on the buyer side; merchant side converts to SGD at the settlement rate |
| Main failure causes | Risk-rule declines, insufficient funds | Wrong chain, wrong amount, no token to pay the network fee |

The fee reference first came from [Eco](https://eco.com/support/en/articles/15083174-stripe-stablecoin-payments-2026)'s summary of Stripe pricing. On 2026-12-01 it was checked against Stripe's official US pricing page, [stripe.com/pricing](https://stripe.com/pricing): stablecoins are "1.5% of the transaction amount in USD" (including conversion to fiat, wallet and AML screening, fraud prevention and gas sponsorship); domestic cards are 2.9% + 30¢, plus 1.5% for international cards and 1% if currency conversion is required. These are standard prices for US businesses. Per [Stripe's stablecoin payments docs](https://docs.stripe.com/payments/stablecoin-payments), businesses that can accept stablecoin payments are in the US (private preview in the EU, Hong Kong, Mexico and Switzerland); Singapore is not listed. The figures only show the order of magnitude and are not this product's pricing.

## Prototype scope

The prototype has to prove one thing: a testnet USDC payment really can travel from the buyer's wallet to the merchant dashboard and be matched to the order. One chain runs on a real testnet; the rest uses mock data.

**Pages**

1. Product checkout page: with an extra "Pay with USDC" option.
2. Payment page: chain selection, connect wallet or scan, amount, countdown, large chain name.
3. Confirming page: confirmation progress and estimated time left.
4. Payment success page: order number, transaction hash link.
5. Exception pages: underpaid with top-up, expired.
6. Merchant dashboard: order list, order detail (with on-chain data), refund button.
7. Reconciliation page: on-chain receipts, FX conversion and bank credits side by side in three columns, mismatches in red (mock data).

**Approach**

- Build a web app with AI coding tools, connected to test USDC on one EVM testnet. The author has written contracts on Polygon before, so this part is familiar.
- Put one line at the bottom of the page: "This prototype connects to testnet only and does not handle real funds."
- In the long-form write-up, add a separate section, "How I built this prototype with AI": which tools were used, how much time they saved, and where the AI got things wrong.

## Two-week plan

Matches the portfolio schedule from 26 October to 8 November.

- [ ] 10/29–10/31: finalise the flow chart and requirements table; look up confirmation times per chain and fill them into decision 2
- [ ] 11/1–11/5: build the prototype and complete one testnet payment end to end
- [ ] 11/7–11/8: write the English long-form piece, structured to match the rest of the portfolio, and have an English teacher review the terminology

## Open questions

- How do we refund buyers who paid from an exchange? Options: detect exchange addresses at payment time and warn the buyer, or at refund time let the buyer provide a new address after verification.
- What exact confirmation threshold should each chain use? Needs engineering review.
- Should merchants get a "keep books in USD, convert to SGD periodically" option? Ask 5 to 10 target merchants first.
- At which step does collecting buyer information (travel rule) hurt conversion least? Covered in portfolio piece 2.

## Sources

- [Eco: Stripe stablecoin payments 2026 summary](https://eco.com/support/en/articles/15083174-stripe-stablecoin-payments-2026) (third-party summary. Its fee figures, 1.5% for stablecoins and 2.9% + USD 0.30 for cards, were checked on 2026-12-01 against Stripe's official US pricing page; see the next item)
- [Stripe pricing (US)](https://stripe.com/pricing): stablecoins 1.5% of the transaction amount in USD; domestic cards 2.9% + 30¢, +1.5% for international cards, +1% if currency conversion is required (checked 2026-12-01 against the Internet Archive copy of the US page from 2026-11-30, since stripe.com redirects this location to the Malaysian page)
- [Stripe docs: Stablecoin payments](https://docs.stripe.com/payments/stablecoin-payments): supported business locations; refunds always go back as stablecoins to the customer's original wallet
- [Notabene: Singapore travel rule](https://notabene.id/world/singapore) (the SGD 1,500 threshold was checked against the MAS PSN02 original, see the next item; the self-custody wallet point does not appear in PSN02 and still rests on Notabene only)
- [MAS Notice PSN02](https://www.mas.gov.sg/-/media/amld-amendments---30-june-2025/mas-notice-psn02.pdf) (issued 2 April 2024, last revised 30 June 2025): paragraph 13.4 covers value transfers at or below S$1,500, paragraph 13.6 covers value transfers above S$1,500
- [BeInCrypto: Bank Indonesia prohibits cryptocurrency as a payment tool](https://beincrypto.com/indonesian-bank-prohibits-cryptocurrency-payment-tool/)
