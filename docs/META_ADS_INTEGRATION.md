# LeadPulse Enterprise — Meta Ads Integration Architecture

## 1. Overview
LeadPulse Enterprise connects to the **Meta Marketing Graph API (v19.0+)** to aggregate advertising spend, creative performance, impressions, link clicks, and video view telemetry across ad accounts.
Attribution is linked cross-platform with Razorpay captured payments via UTM campaign tags and unique tracking tokens.

---

## 2. Meta Ads Data Model
Advertising entities are synchronized in a hierarchical relational model:
1. `meta_business_accounts` (Tenant-scoped Meta Business Manager)
2. `meta_ad_accounts` (Ad accounts tied to the business)
3. `meta_campaigns` (Top-level campaigns: Objective, Budget, Status)
4. `meta_adsets` (Targeting groups, audience segments)
5. `video_creatives` & `meta_ads` (Video creatives, thumbnails, aspect ratios, headlines)
6. `meta_ad_daily_insights` (Daily time-series snapshots of spend, impressions, clicks, CPC, CTR)

---

## 3. The 27-Metric Attribution Matrix
For every synced campaign, LeadPulse extracts and computes:
- **Spend:** Total ad spend in INR.
- **Impressions & Reach:** Total impressions and unique accounts reached.
- **Clicks & CTR:** Total link clicks and click-through rate (`clicks / impressions * 100`).
- **CPC & CPM:** Cost per click and cost per mille (1,000 impressions).
- **Video Retention Telemetry:**
  - 3-second video plays
  - 25% video watches
  - 50% video watches
  - 75% video watches
  - 100% video watches
- **Cross-Platform Financial Metrics:**
  - Leads captured (`leads` with matching `utm_campaign`)
  - Cost Per Lead (CPL): `Spend / Leads`
  - Orders Created & Payments Captured
  - Gross Revenue Generated
  - Blended Return on Ad Spend (ROAS): `Gross Revenue / Meta Spend`

---

## 4. Precedence & Anti-Double-Counting Rules
When computing purchases from Meta insights vs actual Razorpay captured payments:
- **Razorpay is the Single Source of Financial Truth.**
- Meta pixel purchase counts (`actions.purchase`) are stored for algorithmic comparison, but revenue displayed in LeadPulse KPI cards is computed directly from captured transactions in `captured_payments`.
- Zero-spend safeguards prevent division-by-zero exceptions when computing ROAS or CPL on newly launched campaigns.
