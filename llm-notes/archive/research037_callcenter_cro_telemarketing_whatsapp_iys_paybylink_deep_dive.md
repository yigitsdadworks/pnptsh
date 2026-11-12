# Research 037: Central Reservation Office (`CRO`), Outbound Timeshare Telemarketing, Skill-Based CTI Screen-Pop, Interactive WhatsApp Quote Cards, PCI Pay-By-Link & Turkish *İYS* Firewall
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — `444 / 0850` Inbound CRO & Outbound Timeshare Tour Telemarketing)  
**Benchmarked Competitors**: Revinate Reservation Sales (Navis), Genesys Cloud CX Hospitality, Alotech / CallCenterStudio (Turkey), Karel / Avaya IP Office, WhatsApp Business Platform (Meta Cloud API)

---

## 1. Executive Rationale: Why `444 / 0850` Voice + WhatsApp Commerce Drives 50%+ of Turkish Family & Timeshare Revenue

In the Turkish family resort, thermal health, and *Devremülk* market, multi-generational families booking a 7-night apartment stay (`2 Adults + 2 Children + 2 Grandparents`) or a 14-day *Fizik Tedavi (FTR)* cure overwhelmingly prefer speaking to a reservation specialist or messaging on WhatsApp to confirm child brackets, lock-off door layouts, thermal pool rules, and credit card installment (*Taksit*) options.

Standard PMSs treat the phone call as an external unmeasured black box—forcing agents to manually type quotes into WhatsApp, read credit card numbers aloud over the phone (a severe PCI-DSS & KVKK violation), and lose track of 70% of "I'll ask my spouse and call back" leads.

---

## 2. Skill-Based SIP/WebRTC CTI Routing & `< 200ms` 360° Caller Screen-Pop

### 2.1 Intelligent Caller Cohort Classification before First Ring
When an inbound call (`SIP INVITE`) or WhatsApp message arrives from phone number $P$:
1. **Cohort 1 — Active In-House Guest (`pms_reservations.status = 'IN_HOUSE'`):**
   * Bypasses general sales queue; routes immediately to **Guest Relations / Concierge Desk** and pops up `Room #`, `Wristband Balances`, `Active HK/Maintenance Tickets`, and `Today's Spa/Restaurant Bookings`.
2. **Cohort 2 — Deeded Timeshare Owner (`ts_fractional_deeds.owner_id IS NOT NULL`):**
   * Routes to **Member Services (`Üye İlişkileri` — `TS-08`)**; pops up the owner's *Tapu* week, 5-year calendar, ClubPoints balance, *Aidat* status, and any open *Nama Yazılı Senet* installments.
3. **Cohort 3 — Active Option-Hold / Abandoned Web Cart Lead (`last_quote_age < 72h`):**
   * Routes via **Sticky Agent Routing** directly back to the exact CRO agent who created their quote (`or Senior Closer backup`) with the saved quote pre-loaded on screen!
4. **Cohort 4 — Medical / FTR Inquiry (IVR Selection `#3` or Health Tourism Number):**
   * Routes to **Ashvin Patient Coordinator (`SPA-03`)** with multi-day *Termal Kür* & *KDV 13/l* eligibility tools.
5. **Cohort 5 — New Transient Hotel Inquiry:**
   * Routes to the highest-converting available CRO Sales Agent (`weighted by historical RPC — Revenue Per Call`).

---

## 3. "Good / Better / Best" 3-Option Quote Studio, Option Holds (`Opsiyon`) & PCI-Safe Pay-By-Link

### 3.1 Live 1-Click 3-Option WhatsApp / Email Interactive Quote Card (`Teklif Kartı`)
While speaking with the guest on the phone, the CRO agent selects dates and family composition (`e.g., 2 Adults + Child 9y + Child 4y`) on `FO-02` and clicks **`[Send 3-Tier WhatsApp Quote]`**:
* **Option 1 (Standard):** `1+1 Garden Apartment — Bed & Breakfast`
* **Option 2 (Recommended — Highlighted):** `2+1 Lake-View Apartment — Half Board + 1 Free Aile Banyosu Session`
* **Option 3 (VIP Upgrade):** `3+1 Lock-Off Villa — Full Board + Unlimited Thermal & Adventure Park Pass`
* Each option card in WhatsApp displays exact Turkish Bank Installment tables (`Bonus / World / Maximum / Axess 3, 6, 9 Taksit` monthly amounts) and a **`[Select & Pay Securely with 3D-Secure]`** button!

### 3.2 Time-Bounded Inventory Option Holds (*Opsiyonlu Rezervasyon — Otomatik Düşen Blokaj*)
* Agents can place a reservation on **`OPTION_HOLD`** for `4 hours`, `24 hours`, or `48 hours` (bounded by Constant Panel rules based on days-to-arrival).
* At `T - 2 hours` before expiry, Panoptesh sends an automated WhatsApp reminder: *"Sayın Kapoğlu, 2+1 Göl Manzaralı daire opsiyonunuz 2 saat içinde sona erecektir. Tek tıkla onaylamak için..."*
* If unpaid at expiry, the hold automatically releases back to sellable CRS inventory (`or escalates to the agent's follow-up queue`).

### 3.3 Zero-Voice-PAN PCI-DSS Level 1 Payment Capture (`3DS Link` + `DTMF IVR Masking`)
* **Strict Security Rule:** Call center agents are **prohibited** from asking guests to read their 16-digit credit card number or CVV aloud.
* **Method A — Instant WhatsApp / SMS 3D-Secure Link:** Agent clicks `[Push 3DS Payment Link]`; the agent's screen shows live status (`Link Delivered -> Guest Opened Page -> Bank 3DS SMS Sent -> APPROVED / DECLINED_INSUFFICIENT_FUNDS`) while keeping the guest on the line!
* **Method B — DTMF Tone Masking:** If the guest prefers phone entry, the agent transfers the audio stream into the **PCI DTMF Vault Bridge**: the guest types their card number and OTP on their telephone keypad (with dual-tone frequencies muted and masked as `****` on the agent's recording and screen).

---

## 4. Outbound Telemarketing Dialer, Turkish *İYS* Firewall & AI Call QA Coaching

### 4.1 Real-Time Turkish *İYS (İleti Yönetim Sistemi)* Pre-Dial Firewall
* Before any outbound marketing campaign call (`Erken Rezervasyon Kampanyası` or `Devremülk Tanıtım Turu Daveti`) or bulk WhatsApp/SMS is initiated:
  1. Queries `iam_kvkk_iys_consents` synced bi-directionally with the official **İYS API (`iys.org.tr`)**.
  2. **Hard Dial Block:** If `iys_voice_consent != 'ONAY'` (or if the recipient tapped `RET` on İYS, or if current time is outside `09:00–20:00` or on an official holiday blackout), the dialer refuses to place the call (`ERR_IYS_CONSENT_BLOCKED`).

### 4.2 Post-Call AI Speech-to-Text Rubric & Conversion Attribution (`Tier-1 Local Whisper/LLM`)
* Locally transcribed call recordings (with PII & DTMF stripped) are scored against a 10-point hospitality sales rubric:
  1. Verified exact child birth dates (`fn_age_completed_months`)?
  2. Offered room category or board (`BB -> HB`) upsell?
  3. Mentioned *Aile Banyosu* / Ashvin Spa pre-booking?
  4. Sent interactive WhatsApp Quote Card before hanging up?
* Attributes agent commissions accurately even when the guest calls Agent A in the morning and completes payment via the WhatsApp 3DS link at `22:30` that night!

---

## 5. Production PostgreSQL 17 DDL for CRO Call Center, Quote Cards & PCI Pay-By-Link

```sql
-- 1. CRO Call & Omnichannel Interaction Log with Sticky Agent Attribution
CREATE TABLE cro_interactions (
    interaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_type VARCHAR(24) NOT NULL CHECK (channel_type IN ('SIP_INBOUND', 'SIP_OUTBOUND', 'WHATSAPP', 'WEBCHAT', 'CALLBACK_REQ')),
    caller_e164 VARCHAR(20) NOT NULL,
    resolved_identity_id UUID,
    detected_cohort VARCHAR(32) NOT NULL CHECK (detected_cohort IN ('IN_HOUSE_GUEST', 'TIMESHARE_OWNER', 'ACTIVE_QUOTE_LEAD', 'MEDICAL_FTR_LEAD', 'NEW_PROSPECT')),
    assigned_agent_id UUID NOT NULL,
    sip_call_id VARCHAR(64),
    ring_duration_sec INTEGER NOT NULL DEFAULT 0,
    talk_duration_sec INTEGER NOT NULL DEFAULT 0,
    iys_consent_verified BOOLEAN NOT NULL DEFAULT TRUE,
    ai_rubric_score_pct NUMERIC(5,2),
    outcome_status VARCHAR(32) NOT NULL CHECK (outcome_status IN ('BOOKED_PAID', 'QUOTE_SENT_OPTION_HOLD', 'FOLLOWUP_SCHEDULED', 'OWNER_SERVICE_RESOLVED', 'NOT_INTERESTED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Interactive 3-Tier Quote Cards & PCI 3DS Pay-By-Link Sessions
CREATE TABLE cro_quote_cards (
    quote_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    interaction_id UUID REFERENCES cro_interactions(interaction_id),
    agent_id UUID NOT NULL,
    guest_identity_id UUID NOT NULL,
    checkin_date DATE NOT NULL,
    checkout_date DATE NOT NULL,
    adult_count INTEGER NOT NULL,
    child_ages_months INTEGER[] NOT NULL DEFAULT '{}',
    options_payload_json JSONB NOT NULL, -- Good / Better / Best 3-tier options & installment tables
    selected_option_index INTEGER,
    option_hold_expires_at TIMESTAMPTZ NOT NULL,
    paybylink_token UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    paybylink_status VARCHAR(24) NOT NULL DEFAULT 'SENT' CHECK (paybylink_status IN ('SENT', 'OPENED', '3DS_IN_PROGRESS', 'PAID_CONVERTED', 'EXPIRED')),
    converted_reservation_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```


---

## 6. 40-Capability Hospitality Call Center & Conversational Commerce Competitor Matrix

To benchmark **Panoptesh CRO (`FO-02` / `TS-01` / `SPA-03`)** against global hospitality voice-sales leaders and Turkish cloud PBX platforms, the matrix below evaluates **40 critical capabilities** across **Revinate Reservation Sales (formerly Navis)**, **Genesys Cloud CX**, **Alotech / CallCenterStudio**, **Karel IP PBX**, **ElektraWeb Call Center Module**, and **Panoptesh Native CRO Engine**.

| # | Capability / Feature Domain | Revinate (Navis) | Genesys Cloud CX | Alotech (Turkey) | Karel IP PBX | ElektraWeb Call Center | **Panoptesh CRO Engine** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | **WebRTC Browser Softphone (`Zero Desktop App`)** | ✅ | ✅ | ✅ | ⚠️ Add-on | ⚠️ External | **✅ Native WebRTC + SIP (`<200ms` Pop)** |
| **2** | **Pre-Ring 5-Cohort Caller Classification** | ⚠️ Hotel only | ⚠️ Custom API | ❌ | ❌ | ⚠️ Basic Guest | **✅ In-House / Owner / Quote / FTR / Lead** |
| **3** | **Deeded Timeshare (*Devremülk Tapu/Dönem*) Screen-Pop** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Native Tapu Week, ClubPoints & Aidat Pop** |
| **4** | **Clinical FTR / Thermal Cure Screen-Pop (`KDV 13/l`)** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Native Ashvin FTR & Doctor Slot Pop** |
| **5** | **Sticky Agent Routing (`72h Active Quote Owner`)** | ✅ | ✅ | ✅ | ⚠️ Basic | ⚠️ Manual | **✅ Auto-Routes to Exact Quote Creator** |
| **6** | **RPC (*Revenue Per Call*) Performance-Weighted ACD** | ✅ | ⚠️ Custom | ❌ | ❌ | ❌ | **✅ Real-Time RPC & Conversion-Weighted** |
| **7** | **1-Click "Good / Better / Best" 3-Tier Quote Builder** | ⚠️ Email Focus | ❌ | ❌ | ❌ | ⚠️ Single Quote | **✅ Native 3-Option Card (`1+1 / 2+1 / 3+1`)** |
| **8** | **Live Turkish Bank *Taksit* (`3/6/9/12`) Quote Table** | ❌ | ❌ | ❌ | ❌ | ⚠️ Manual | **✅ Live BKM BIN + Vade Farkı Matrix** |
| **9** | **Interactive WhatsApp Multi-Option Card (`Meta Cloud`)** | ❌ | ⚠️ Generic Bot | ⚠️ Generic Bot | ❌ | ⚠️ Plain Text | **✅ Rich Carousel + `[Select & Pay]` CTA** |
| **10** | **Exact Child Age in Completed Months (`fn_age_months`)** | ❌ | ❌ | ❌ | ❌ | ⚠️ Year-based | **✅ Exact Check-In Day Month-Bracket Engine** |
| **11** | **Lock-Off Villa (`3+1 -> 2+1 + 1+0`) Split Quoting** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Native Lock-Off Tree Availability** |
| **12** | **Time-Bounded Inventory `OPTION_HOLD` (`4h / 24h / 48h`)** | ❌ (PMS side) | ❌ | ❌ | ❌ | ✅ | **✅ Auto-Release + `T-2h` WhatsApp Nudge** |
| **13** | **Real-Time Live 3DS Payment Progress on Agent Screen** | ❌ | ❌ | ⚠️ Basic Link | ❌ | ⚠️ Post-hook | **✅ `Delivered -> Opened -> 3DS -> Approved`** |
| **14** | **PCI-DSS Level 1 DTMF Keypad Tone Masking (`****`)** | ✅ | ✅ | ✅ | ⚠️ Add-on | ❌ | **✅ Native SIP RTP DTMF Strip & Vault** |
| **15** | **Split-Card / Multi-Card Payment over WhatsApp Link** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Family/Group Split Link (`2+ Cards`)** |
| **16** | **Turkish *İYS (`iys.org.tr`)* Pre-Dial Hard Firewall** | ❌ | ❌ | ⚠️ Custom Int. | ❌ | ❌ | **✅ Native Real-Time Voice/SMS/WA Gate** |
| **17** | **Statutory Turkish Calling Window (`09:00–20:00`) Lock** | ⚠️ US TCPA | ✅ | ✅ | ⚠️ Manual | ❌ | **✅ Hard Dial Block Outside Allowed Hours** |
| **18** | **Predictive / Progressive Outbound Timeshare Dialer** | ⚠️ Outbound | ✅ | ✅ | ✅ | ❌ | **✅ Native Tour-Invitation Progressive Dialer** |
| **19** | **Timeshare Tour Couple Qualification & Gift Voucher** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Native Tour Slot + QR Voucher Issue** |
| **20** | **14-Day *Cayma Hakkı* (`6502`) Post-Tour Call Guardrail** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Blocks Illegal Early Collection Calls** |
| **21** | **Owner *Aidat* & *Nama Yazılı Senet* Reminder Dialer** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Native Delinquency Tier Queue + Link** |
| **22** | **Owner ClubPoints Exchange & Bank-to-Next-Year Assisted** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ 1-Click Agent-Assisted Point Banking** |
| **23** | **In-House Guest Desk Bypass (`Room # + Open Tickets`)** | ❌ | ❌ | ❌ | ❌ | ⚠️ Basic | **✅ Instant Bypass to Concierge w/ Live Room** |
| **24** | **Simultaneous *Aile Banyosu* & Spa Add-On Booking** | ❌ | ❌ | ❌ | ❌ | ⚠️ Separate UI | **✅ Single-Screen Room + Aile Banyosu Cart** |
| **25** | **Abandoned Web Booking Engine Cart Recovery Queue** | ✅ | ⚠️ Webhook | ❌ | ❌ | ⚠️ Basic | **✅ `<15 min` High-Intent Callback Queue** |
| **26** | **OTA Masked-Email / Virtual-Card Guest Upgrade Pitch** | ✅ | ❌ | ❌ | ❌ | ❌ | **✅ Direct-Extend & Room-Upgrade Script** |
| **27** | **Local Whisper/LLM Turkish Speech-to-Text Transcription** | ⚠️ English/EU | ✅ (Cloud Cost) | ✅ (Per-Min Fee) | ❌ | ❌ | **✅ Zero-Per-Min-Fee Tier-1 Local Whisper** |
| **28** | **Automated 10-Point Hospitality Sales Rubric QA Score** | ⚠️ Manual QA | ✅ | ⚠️ Add-on | ❌ | ❌ | **✅ 100% of Calls Scored Automatically** |
| **29** | **PII & Credit Card Redaction in Audio Recordings** | ✅ | ✅ | ✅ | ❌ | ❌ | **✅ Automatic RTP Pause + Transcript Mask** |
| **30** | **Real-Time Competitor / OTA Rate Disparity Proof Widget** | ✅ | ❌ | ❌ | ❌ | ⚠️ Basic | **✅ Live OTA vs Direct Parity Comparison** |
| **31** | **Agent Objection-Handling Battlecards (`Dynamic Pop`)** | ✅ | ⚠️ Scripting | ❌ | ❌ | ❌ | **✅ Triggered by Live Keyword Detection** |
| **32** | **Multi-Touch Attribution (`Morning Call -> Night WA Pay`)** | ✅ | ❌ | ❌ | ❌ | ❌ | **✅ Time-Decay + Role-Weighted Commission** |
| **33** | **Clawback on Cancelled / *Cayma* Exercised Bookings** | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Automatic Payroll Commission Reversal** |
| **34** | **B2B Corporate / MICE Group Block Inquiry Transfer** | ✅ | ❌ | ❌ | ❌ | ✅ | **✅ 1-Click Escalation to `B2B-02` Desk** |
| **35** | **Multilingual Routing (`TR / EN / DE / RU / AR`)** | ✅ | ✅ | ✅ | ✅ | ✅ | **✅ DID + IVR + WhatsApp Language Auto-Detect** |
| **36** | **Callback-in-Queue (`Sıranız Gelince Biz Arayalım`)** | ✅ | ✅ | ✅ | ✅ | ❌ | **✅ Holds Virtual Queue Position & Auto-Dials** |
| **37** | **Missed-Call Instant WhatsApp Auto-Recovery (`<5 sec`)** | ❌ | ⚠️ Workflow | ❌ | ❌ | ❌ | **✅ Auto-Sends Interactive WA Menu on Drop** |
| **38** | **Wallboard Telemetry (`SLA %, ASA, Abandon %, Today TRY`)** | ✅ | ✅ | ✅ | ✅ | ⚠️ Basic | **✅ Live Revenue + Queue SLA Wallboard** |
| **39** | **KVKK Explicit Consent Audio Snippet Vault (`Sesli Onay`)** | ❌ | ⚠️ Custom | ✅ | ❌ | ❌ | **✅ Hashes & Links Audio Consent to `iam_kvkk`** |
| **40** | **Zero External Per-Seat CTI/CRM Integration Middleware** | ❌ | ❌ | ❌ | ❌ | ⚠️ Partial | **✅ 100% Unified inside Single PostgreSQL DB** |

---

## 7. Complete Call-Flow State Machine, WhatsApp Interactive JSON Template Payload (`Good / Better / Best` + Bank `Taksit` Table) & Multi-Touch Agent Commission Attribution Formula

### 7.1 Deterministic Call-Flow & Conversational Commerce State Machine

Every inbound or outbound CRO interaction transitions through a strict 11-state finite state machine (`cro_interactions.state_code`) governing SIP audio, WhatsApp quote pushes, inventory `OPTION_HOLD` timers, and 3DS payment webhooks:

```mermaid
stateDiagram-v2
    [*] --> S01_RINGING_COHORT_RESOLVE: SIP INVITE / WA Inbound
    S01_RINGING_COHORT_RESOLVE --> S02_INHOUSE_CONCIERGE: Cohort = IN_HOUSE_GUEST
    S01_RINGING_COHORT_RESOLVE --> S03_OWNER_SERVICES: Cohort = TIMESHARE_OWNER
    S01_RINGING_COHORT_RESOLVE --> S04_STICKY_AGENT_POP: Cohort = ACTIVE_QUOTE_LEAD (<72h)
    S01_RINGING_COHORT_RESOLVE --> S05_DISCOVERY_AND_QUOTING: Cohort = NEW_PROSPECT / FTR_LEAD

    S04_STICKY_AGENT_POP --> S06_3TIER_QUOTE_PUSHED: Resume / Modify Saved Quote
    S05_DISCOVERY_AND_QUOTING --> S06_3TIER_QUOTE_PUSHED: Agent Sends Good/Better/Best WA Card

    S06_3TIER_QUOTE_PUSHED --> S07_OPTION_HOLD_ACTIVE: Guest Requests Time to Decide (4h-48h Hold)
    S06_3TIER_QUOTE_PUSHED --> S08_PCI_3DS_PAYMENT_IN_FLIGHT: Guest Taps [Pay Now] or Enters DTMF Vault

    S07_OPTION_HOLD_ACTIVE --> S08_PCI_3DS_PAYMENT_IN_FLIGHT: Guest Opens WA Link & Starts 3DS
    S07_OPTION_HOLD_ACTIVE --> S09_T_MINUS_2H_WA_NUDGE: Hold Timer Reaches T - 2 Hours
    S09_T_MINUS_2H_WA_NUDGE --> S08_PCI_3DS_PAYMENT_IN_FLIGHT: Guest Clicks Nudge CTA
    S09_T_MINUS_2H_WA_NUDGE --> S10_HOLD_EXPIRED_INVENTORY_RELEASED: Timer Hits 00:00 Unpaid

    S08_PCI_3DS_PAYMENT_IN_FLIGHT --> S11_CONVERTED_BOOKED_PAID: Bank 3DS Auth = APPROVED (Folio + Voucher Created)
    S08_PCI_3DS_PAYMENT_IN_FLIGHT --> S06_3TIER_QUOTE_PUSHED: 3DS Declined -> Agent Offers Alternate Card / Split-Link
```

#### State Transition Invariants & Hard Failure Safeguards:
1. **No Phantom Inventory Lock (`S06 -> S07`):** Creating a 3-Tier Quote Card (`S06`) does **not** lock physical room inventory until the agent explicitly activates **`OPTION_HOLD` (`S07`)** on the guest's chosen tier (`Option 1, 2, or 3`). Once `S07` is entered, `pms_inventory_holds` decrements sellable availability across all OTAs (Booking.com, Expedia, ETS) within `< 2 seconds` so an OTA cannot double-book the apartment while the family is completing their 3D-Secure payment!
2. **Idempotent Webhook Conversion (`S08 -> S11`):** If the guest completes 3DS payment at `23:14` while the hold expired at `23:00` (`S10`), the payment gateway pre-check verifies live CRS availability *before* capturing the 3DS authorization; if the last unit was sold at `23:05`, the gateway voids the pre-auth immediately and alerts the on-duty Night Supervisor to offer a complimentary upgrade to the next higher category (`2+1 -> 3+1`).

---

### 7.2 Production WhatsApp Business Cloud API Interactive JSON Payload (`Good / Better / Best` Carousel + Turkish Bank *Taksit* Table)

When the CRO agent clicks **`[Send 3-Tier WhatsApp Quote]`** on `FO-02`, Panoptesh dispatches the following **Meta WhatsApp Cloud API (`v21.0`) Interactive Carousel Template** (`cro_3tier_family_quote_tr_v3`) populated with live child-bracket pricing and Turkish bank credit card installment (*Taksit*) schedules:

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+905321234567",
  "type": "template",
  "template": {
    "name": "narven_cro_3tier_quote_carousel_v3",
    "language": { "code": "tr" },
    "components": [
      {
        "type": "body",
        "parameters": [
          { "type": "text", "text": "Ahmet Kapoğlu" },
          { "type": "text", "text": "16 Kasım 2026 – 20 Kasım 2026 (4 Gece)" },
          { "type": "text", "text": "2 Yetişkin + 2 Çocuk (9 Yaş, 4 Yaş)" },
          { "type": "text", "text": "Ayşe Yılmaz (Dahili: 4108)" },
          { "type": "text", "text": "04.11.2026 Saat 21:30" }
        ]
      },
      {
        "type": "carousel",
        "cards": [
          {
            "card_index": 0,
            "components": [
              {
                "type": "header",
                "parameters": [
                  {
                    "type": "image",
                    "image": { "link": "https://cdn.narven.com.tr/rooms/1plus1_garden_suite.jpg" }
                  }
                ]
              },
              {
                "type": "body",
                "parameters": [
                  { "type": "text", "text": "SEÇENEK 1 (Ekonomik): 1+1 Bahçe Manzaralı Daire (65 m²)" },
                  { "type": "text", "text": "Oda + Açık Büfe Kahvaltı (BB) + Termal Havuzlar Dahil" },
                  { "type": "text", "text": "28.400,00 TL" },
                  { "type": "text", "text": "Peşin Fiyatına 3 Taksit: 3 x 9.466,67 TL | 6 Taksit: 6 x 5.041,00 TL (Bonus/World/Maximum/Axess)" }
                ]
              },
              {
                "type": "button",
                "sub_type": "url",
                "index": "0",
                "parameters": [
                  { "type": "text", "text": "pay/9f8e7d6c-01?tier=1&3ds=true" }
                ]
              }
            ]
          },
          {
            "card_index": 1,
            "components": [
              {
                "type": "header",
                "parameters": [
                  {
                    "type": "image",
                    "image": { "link": "https://cdn.narven.com.tr/rooms/2plus1_lake_residence.jpg" }
                  }
                ]
              },
              {
                "type": "body",
                "parameters": [
                  { "type": "text", "text": "⭐ SEÇENEK 2 (ÖNERİLEN): 2+1 Göl Manzaralı Geniş Daire (105 m²)" },
                  { "type": "text", "text": "Yarım Pansiyon (Sabah + Akşam Büfe) + 1 Seans Özel Aile Banyosu Hediye!" },
                  { "type": "text", "text": "38.900,00 TL" },
                  { "type": "text", "text": "Peşin Fiyatına 3 Taksit: 3 x 12.966,67 TL | 6 Taksit: 6 x 6.904,75 TL | 9 Taksit: 9 x 4.819,20 TL" }
                ]
              },
              {
                "type": "button",
                "sub_type": "url",
                "index": "0",
                "parameters": [
                  { "type": "text", "text": "pay/9f8e7d6c-01?tier=2&3ds=true" }
                ]
              }
            ]
          },
          {
            "card_index": 2,
            "components": [
              {
                "type": "header",
                "parameters": [
                  {
                    "type": "image",
                    "image": { "link": "https://cdn.narven.com.tr/rooms/3plus1_vip_forest_villa.jpg" }
                  }
                ]
              },
              {
                "type": "body",
                "parameters": [
                  { "type": "text", "text": "👑 SEÇENEK 3 (VIP): 3+1 Orman & Göl Manzaralı Özel Villa (165 m²)" },
                  { "type": "text", "text": "Tam Pansiyon Plus + Özel Şömine + Sınırsız Macera Parkı & VIP Aile Banyosu" },
                  { "type": "text", "text": "54.600,00 TL" },
                  { "type": "text", "text": "Peşin Fiyatına 3 Taksit: 3 x 18.200,00 TL | 6 Taksit: 6 x 9.691,50 TL | 9 Taksit: 9 x 6.764,33 TL" }
                ]
              },
              {
                "type": "button",
                "sub_type": "url",
                "index": "0",
                "parameters": [
                  { "type": "text", "text": "pay/9f8e7d6c-01?tier=3&3ds=true" }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}
```

#### Interactive Pay-By-Link Checkout Page Capabilities (`https://pay.narven.com.tr/pay/9f8e7d6c-01`):
1. **Live BKM BIN Installment Lookup:** As soon as the guest enters the first 8 digits (`BIN`) of their Turkish credit card, the page queries the active Virtual POS matrix (`Garanti Bonus, Yapı Kredi World, İş Bankası Maximum, Akbank Axess, Ziraat Bankkart Combo`) and renders the exact installment radio buttons (`Tek Çekim, 3 Taksit Peşin Fiyatına, 6 Taksit, 9 Taksit`).
2. **Commercial Card (`Ticari Kart`) Detection & VUK e-Fatura Auto-Capture:** If the BIN belongs to a Turkish Corporate/Commercial Card, the page offers a 1-click toggle *"Şirketim Adına e-Fatura İstiyorum"*, verifies the company's VKN against GİB `Mükellef Sorgulama`, and binds the corporate billing profile to the reservation folio automatically.
3. **Split-Payment Across Multiple Family Cards (*Çoklu Kart ile Parçalı Ödeme*):** Allows the guest to pay `20,000.00 TRY` on Card A and the remaining `18,900.00 TRY` on Card B (or via Instant FAST IBAN Transfer) within the same quote session.

---

### 7.3 Multi-Touch Agent Commission Attribution Formula & Anti-Gaming Rules

In high-volume Turkish resort call centers, bookings frequently involve **multiple agent touches** across shifts:
* **Touch 1 (Discovery & Quote Creator — $A_{\text{quote}}$):** Agent Ayşe spends 14 minutes on a morning inbound call qualifying the family, explaining thermal pool rules, and sending the 3-Tier WhatsApp Quote Card (`Option 2 = 38,900 TRY`).
* **Touch 2 (Follow-Up / Objection Closer — $A_{\text{close}}$):** While Ayşe is off-shift in the evening, the guest calls back asking to add a crib and verify installment rates; Evening Agent Burak answers, adjusts the quote, and triggers the 3DS payment link while on the phone.
* **Touch 3 (Self-Service Async Web/WA Checkout):** Alternatively, the guest taps Ayşe's WhatsApp 3DS link at `22:45` and pays without speaking to a second agent.

#### Mathematical Multi-Touch Commission Split Model (`cro_commission_ledger`)

Let $R_{\text{net}}$ be the **Net Realized Accommodation & Package Revenue (excluding KDV and *Konaklama Vergisi*)** after check-out (or after the 14-day *Cayma Hakkı* window for timeshare packages), and let $\beta_{\text{tier}}$ be the commission rate for the booked room tier (`e.g., 1.25% for Option 1 Standard, 1.75% for Option 2 Recommended Upsell, 2.25% for Option 3 VIP Villa`) multiplied by the agent's **AI Call QA Rubric Multiplier ($\mu_{\text{QA}} \in [0.80, 1.20]$)**:

$$\text{TotalCommissionPool } (C_{\text{pool}}) = R_{\text{net}} \times \beta_{\text{tier}} \times \mu_{\text{QA}}$$

Panoptesh distributes $C_{\text{pool}}$ across participating agents $(A_1, \dots, A_k)$ within the **7-Day Attribution Lookback Window** using a **Role-Weighted + Talk-Time-Bounded Split Formula**:

$$C(A_i) = C_{\text{pool}} \times \left( w_{\text{origin}} \cdot \mathbb{I}(A_i = A_{\text{quote}}) + w_{\text{assist}} \cdot \frac{\min(\tau_i, 900)}{\sum_{j} \min(\tau_j, 900)} + w_{\text{closer}} \cdot \mathbb{I}(A_i = A_{\text{close}}) \right)$$

Where the three attribution weights sum to $1.00$ under two distinct conversion topologies:

| Conversion Scenario | Originator / Quote Creator Weight ($w_{\text{origin}}$) | Qualifying Talk-Time Assist Weight ($w_{\text{assist}}$) | Live Payment Closer Weight ($w_{\text{closer}}$) | Anti-Gaming / Fairness Rule Enforced by Panoptesh |
| :--- | :---: | :---: | :---: | :--- |
| **Scenario A — Single Agent + Async Self-Service WhatsApp 3DS Checkout** | **`100.0%`** (`1.00`) | `0.0%` | `0.0%` | Agent who built and pushed the converted WhatsApp Quote Card earns **100% of the commission** even if the guest pays at `02:00 AM` while the agent is asleep! |
| **Scenario B — Multi-Agent Assisted Conversion (`Originator != Closer`)** | **`50.0%`** (`0.50`) | **`20.0%`** (`0.20`) | **`30.0%`** (`0.30`) | Second agent ($A_{\text{close}}$) ONLY qualifies for the `30%` Closer share if their call duration $\tau_{\text{close}} \ge \mathbf{90\text{ seconds}}$ AND they actively re-sent the 3DS link or modified the quote (prevents "link-sniping" where a second agent merely re-sends an existing link in 15 seconds to steal commission!). |

#### Hard Anti-Gaming & Payroll Clawback Rules (`HR-04` Integration):
1. **Quote Cloning Lock (`Quote Stealing Prevention`):** If an active quote (`quote_age < 72h`) already exists for `caller_e164` or `guest_identity_id`, a second agent is **blocked from creating a brand-new blank quote** to overwrite `originator_agent_id`; they must open and revise the existing `quote_id`, preserving $A_{\text{quote}}$'s `50%` originator credit.
2. **Realized-Stay / Post-Cooling-Off Vesting Gate:**
   * **Transient Hotel Bookings:** Commission transitions from `PENDING_STAY` to `VESTED_PAYABLE` only upon **`CHECKED_OUT_PAID`** (or non-refundable no-show collection). If a booking is cancelled and refunded prior to check-in, `cro_commission_ledger` automatically posts a reversal (`0.00 TRY` payout).
   * **Timeshare (`Devremülk`) & Tour Packages:** Commission is strictly held in `ESCROW_COOLING_OFF` until `CURRENT_DATE > contract.cooling_off_expires_at` (`Day 15` after the statutory 14-day *TKHK Art. 50 Cayma Hakkı* window) AND the down payment is cleared.

```sql
-- 3. Multi-Touch CRO Agent Commission Attribution & Vesting Ledger
CREATE TABLE cro_commission_ledger (
    commission_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL,
    quote_id UUID NOT NULL REFERENCES cro_quote_cards(quote_id),
    agent_id UUID NOT NULL,
    attribution_role VARCHAR(24) NOT NULL CHECK (attribution_role IN ('SOLE_ORIGINATOR', 'MULTI_ORIGINATOR_50', 'TALK_ASSIST_20', 'LIVE_CLOSER_30')),
    booked_tier_index INTEGER NOT NULL CHECK (booked_tier_index IN (1, 2, 3)),
    net_eligible_revenue_try NUMERIC(14,2) NOT NULL,
    tier_commission_rate_pct NUMERIC(5,3) NOT NULL,
    ai_qa_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.00,
    attribution_share_pct NUMERIC(5,2) NOT NULL,
    earned_commission_try NUMERIC(12,2) NOT NULL,
    vesting_status VARCHAR(24) NOT NULL DEFAULT 'PENDING_STAY' CHECK (vesting_status IN ('PENDING_STAY', 'ESCROW_14D_CAYMA', 'VESTED_PAYABLE', 'CLAWED_BACK_CANCELLED')),
    payroll_period_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```


#### 7.4 Worked Numerical Walkthrough: Multi-Touch CRO Commission + AI Call QA Multiplier

Consider the 4-night `2+1 Göl Manzaralı Geniş Daire` quote (`Option 2 — Recommended Tier`) sold to the **Kapoğlu Family** for **`38,900.00 TRY` Gross** (`16–20 Nov 2026`):

1. **Step 1 — Tax Stripping (`10% KDV` + `2% Konaklama Vergisi`) to Derive Net Commissionable Base ($R_{\text{net}}$):**
   * Gross Package Price (inclusive of `10% KDV` and `2% Konaklama Vergisi` = `1.12` divisor):
     $$R_{\text{net}} = \frac{38,900.00\text{ TRY}}{1.12} = \mathbf{34,732.14\text{ TRY}}$$
   * (`KDV 10%` = `3,473.21 TRY`; `Konaklama Vergisi 2%` = `694.65 TRY`).

2. **Step 2 — Tier Commission Rate ($\beta_{\text{tier}}$) & AI Call QA Rubric Score ($\mu_{\text{QA}}$):**
   * Because the guest selected **Option 2 (`Recommended Upsell Tier — 2+1 Half Board + Free Aile Banyosu`)**, the tier commission rate is $\beta_2 = \mathbf{1.75\%}$ (vs. `1.25%` on Option 1).
   * Panoptesh's local Whisper/LLM post-call evaluator scored Originator Agent Ayşe's 14-minute call (`840 sec`) at **`94 / 100`** on the 10-point Hospitality Sales Rubric (verified child birth dates in months, pitched `1+1 -> 2+1` upsell, pitched *Aile Banyosu*, pushed 3-Tier WhatsApp card), yielding a QA multiplier of $\mu_{\text{QA}} = \mathbf{1.15}$ (`+15%` quality bonus):
     $$C_{\text{pool}} = 34,732.14\text{ TRY} \times 0.0175 \times 1.15 = \mathbf{699.03\text{ TRY}}$$

3. **Step 3 — Multi-Agent Attribution Split (`Originator Ayşe` + `Evening Closer Burak`):**
   * **Morning Inbound Call (Agent Ayşe — $A_{\text{quote}}$):** Talk duration $\tau_1 = 840\text{ sec}$; created `quote_id = 9f8e7d6c-01` and sent the WhatsApp Carousel.
   * **Evening Inbound Callback (Agent Burak — $A_{\text{close}}$):** Talk duration $\tau_2 = 210\text{ sec}$ ($\ge 90\text{ sec}$ threshold); added baby crib note, re-pushed the 3DS link while on the line, and guided the guest through `6 Taksit` 3DS approval.
   * **Talk-Time Assist Pool ($\tau_1 + \tau_2 = 1,050\text{ sec}$):**
     * Ayşe's Assist Share: $20\% \times \frac{840}{1,050} = \mathbf{16.00\%}$
     * Burak's Assist Share: $20\% \times \frac{210}{1,050} = \mathbf{4.00\%}$
   * **Final Payout Breakdown (`cro_commission_ledger`):**

| CRO Sales Agent | Role(s) Credited | Attribution Share (%) | Vested Commission (TRY) | Vesting Trigger |
| :--- | :--- | ---: | ---: | :--- |
| **Ayşe Yılmaz (`4108`)** | Quote Originator (`50.0%`) + Talk Assist (`16.0%`) | **`66.00%`** | **`461.36 TRY`** | Vests to `HR-04` Payroll at Check-Out (`2026-11-20`) |
| **Burak Demir (`4112`)** | Live 3DS Closer (`30.0%`) + Talk Assist (`4.0%`) | **`34.00%`** | **`237.67 TRY`** | Vests to `HR-04` Payroll at Check-Out (`2026-11-20`) |
| **Total Distributed** | **100% Reconciled (`Zero Unallocated Leakage`)** | **`100.00%`** | **`699.03 TRY`** | Audited against Folio `#F-2026-88412` |
