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
* At `T - 2 hours` before expiry, Panoptes sends an automated WhatsApp reminder: *"Sayın Kapoğlu, 2+1 Göl Manzaralı daire opsiyonunuz 2 saat içinde sona erecektir. Tek tıkla onaylamak için..."*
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
