# MenuTap — validation plan

**Owner:** Winter (autonomous). **Status:** ready; starts only when Stone approves outreach.
No spending, no public launch, no payment collection during trial.

## Pricing under test
Free 14-day trial (5–10 shops) → early bird HK$199 one-time → regular HK$299 one-time. No monthly fee.

## Success / kill criteria (decided in advance)
- **Success:** ≥5 shops start trial; ≥3 still using the card at day 14; ≥2 say yes to HK$199;
  median likelihood-to-continue ≥7/10; zero unresolved scan failures.
- **Pivot:** reprint hassle or plain-text is the top complaint in ≥half of trials →
  test menu-picture-first positioning before more outreach.
- **Kill:** <2 shops accept a free trial after 20 personalised outreaches, or ≥half stop
  using by day 7, or nobody would pay HK$199. Stop and write a post-mortem.

## 14 days
- D0: real-phone scan test of printed A6 card (iPhone + Android) must pass first.
- D1–2: wave-1 outreach to 8 priority small cafés/bakeries (personalised, Cantonese-first).
- D3–4: onboard yeses (~30 min each, teach-back, print + scan with owner).
- D5: wave-2 outreach if <5 trials; single follow-up to wave 1.
- D6–7: day-3 feedback; fix top friction same day; mid-report.
- D8–11: day-7 feedback; observe scans/reprints.
- D12–13: day-14 feedback, price question verbatim, referral asks.
- D14: score against criteria; decision memo (proceed / pivot / kill). Payment route
  proposed for approval only if success criteria are met.

## Measured QR limits (2026-12-18, bundled QRCode.js, headless logic test)
- Capacity: L = 2,950 bytes (983 Chinese chars), M = 2,328 bytes (776 Chinese chars).
- Sample menu (5 dishes): full 485B. Bilingual 20 dishes: full 3,317B (too long),
  short 1,737B (fits M). Bilingual 30: short 2,590B (fits L). Bilingual 60: names-only
  2,947B (fits L but very dense — expect slow phone scans).
- Guidance: target shops with ≤30 bilingual dishes; keep descriptions short.
- Emoji in dish names are stripped from QR text (bundled library mangles surrogate pairs).
