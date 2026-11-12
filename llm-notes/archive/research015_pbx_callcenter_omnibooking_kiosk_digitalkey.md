# Strategic Functional & Technical Specification: PBX / FIAS Telephony, Call Center (CRO), Self-Service Wristband Kiosks, Apple/Google Wallet NFC Keys & Direct Booking Engine

**Document Reference:** `SPEC-PANOPTESH-TELEPHONY-KIOSK-015`  
**Classification:** Core Functional, Hardware Interface & Direct Distribution Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — Friday Mass-Turnover Lobby Kiosks, 450+ Room IP/Analog Extensions, Central Reservation & Owner Call Center  
**Competitive Benchmarks:** Oracle FIAS (Fidelio Interface Application Specification), 3CX Hotel Module / Asterisk AMI, TAC|Wrist Kiosk, Assa Abloy Seos / Dormakaba Ambiance Apple Wallet Keys, SynXis / D-Edge Direct Booking Engine

---

## 1. Executive Overview & Retrospective Architectural Reasoning

1. **Breaking the Friday 14:00 Lobby Bottleneck (*Cuma Giriş Kuyruğu Çözümü*):**
   * *Reasoning:* On Friday afternoons at Narven, 350 to 450 timeshare families and weekend hotel guests arrive within a 180-minute window. Even with a <45-second receptionist workflow (`Suite 2`), 400 families $\times$ 45 seconds requires 300 staff-minutes (5 hours of continuous counter work). Deploying **Self-Service Check-In/Out Lobby Kiosks with Motorized RFID Wristband Hoppers** plus **Apple Wallet / Google Wallet NFC Express Keys** offloads 60–70% of pre-registered owners and families away from the physical counter.
2. **Bridging Legacy Apartment Room Phones with Modern Cloud PMS (FIAS / SIP Bridge):**
   * *Reasoning:* In sprawling forest blocks where cellular reception indoors can vary or where maids don't always carry smartphones, the in-room telephone extension remains critical for:
     * **Emergency `112 / 999` Location Pinpointing:** Knowing immediately that `Block D - Apartment 304` dialed emergency services.
     * **Automated Wake-Up Calls (`WK`) with Missed-Wakeup Safety Escalation:** In a thermal/elderly guest demographic, an unanswered wake-up call after 2 automated attempts must dispatch a live security/bellboy knock check!
     * **Dial-Code Housekeeping Status & Minibar Posting (`*901`, `*902`, `*903`):** Allowing maids to update room cleaning states and post minibar items directly from the room telephone keypad via FIAS/Asterisk AMI.

```mermaid
graph TB
    subgraph Kiosk_And_Wallet["1. Self-Service Lobby Kiosks & Digital Wallet Keys"]
        Kiosk[Self-Check-In Kiosk<br/>QR Scan + ICAO TCKK/Passport Reader + Live Face Match]
        Hopper[Motorized RFID Wristband Dispenser<br/>DESFire EV3 Encoding per Adult/Child]
        WalletKey[Apple Wallet & Google Wallet NFC Pass<br/>Express Mode + Power Reserve + Family Key Share]
        Kiosk --> Hopper
    end

    subgraph PBX_And_CRO["2. FIAS / SIP Telephony & Call Center (CRO)"]
        FIASBridge[Local Edge FIAS / Asterisk AMI / 3CX Bridge]
        RoomPhone[In-Room Extension<br/>Wake-Up IVR, Maid *901-*903 Codes, 999 Emergency]
        CROScreenPop[Call Center CTI Screen-Pop<br/>Instant Owner/Guest 360, Aidat Balance & Quote Engine]
        FIASBridge <--> RoomPhone
        FIASBridge <--> CROScreenPop
    end

    subgraph Direct_Web_Engine["3. High-Conversion Direct Web Booking & Upsell Engine"]
        MultiCart[Multi-Room Family & Group Shopping Cart]
        PkgBuilder[Dynamic Thermal Cure + Board + Transfer Bundler]
        CartRecovery[Abandoned Cart WhatsApp/Email Recovery & Promo Engine]
        MultiCart --> PkgBuilder
        PkgBuilder --> CartRecovery
    end
```

---

## 2. Self-Service Lobby Check-In/Out Kiosks & Apple/Google Wallet Keys

### 2.1 Self-Service Kiosk Hardware & 6-Step Arrival Flow
Each lobby kiosk integrates: (a) 27" Touch Display, (b) QR/Barcode Scanner, (c) ICAO 9303 MRZ + NFC Turkish ID (*TCKK*) & Passport Reader, (d) Liveness Camera, (e) BKM TechPOS / EMV Pinpad, and (f) Dual-Hopper Motorized RFID Wristband Dispenser (Adult + Child band sizes):
1. **Step 1 (Lookup):** Guest scans pre-arrival QR code or enters Reservation/Owner Contract Number or TCKN.
2. **Step 2 (ID Scan & KBS Verification):** Each arriving adult and child taps/inserts their TCKK or Passport into the kiosk slot. If a child's OCR birth date crosses an L4 pricing bracket (`P2-D01`), the kiosk calculates the exact supplement on screen.
3. **Step 3 (KVKK Consent & Digital Registration Card):** Guest signs the digital *Konaklama Belgesi* and KVKK consent on the capacitive pad.
4. **Step 4 (Folio / Aidat Settlement & Pre-Auth):** If the reservation has an unpaid balance, utility deposit, or overdue *Yıldat*, the guest taps their credit card on the integrated EMV pinpad.
5. **Step 5 (Room Readiness Check):**
   * **If Room is `INSPECTED_READY`:** Encodes room door access + board turnstile entitlements + wallet mode onto each dispensed MIFARE DESFire EV3 wristband and drops them into the tray one by one (*"Please take Wristband 1 for Ahmet Yılmaz..."*).
   * **If Room is Still in Turnover (`10:00–14:00`):** Dispenses active wristbands pre-loaded with **Campus, Thermal Pool & Restaurant Entitlements** (`EARLY_ARRIVAL_CAMPUS_ACTIVE`), prints a luggage drop tag, and automatically activates the apartment door lock over-the-air (or via lobby updater totem) + sends a WhatsApp message the moment the room is inspected!
6. **Step 6 (Kiosk Express Check-Out & Wristband Return Bin):**
   * Departing guest drops wristbands into the optical/RFID return throat; kiosk checks for unposted minibar/damage holds (`Suite 14`), settles any remaining balance or refunds prepaid wallet balances (`Mode B`), releases ANPR exit barrier clearance (`Suite 2`), and emails the digital receipt.

### 2.2 Apple Wallet & Google Wallet NFC Room Keys (Express Mode)
* Guests with iPhones (iOS 15+) or Android NFC devices can tap **"Add Room & Thermal Key to Apple/Google Wallet"** inside the Narven PWA.
* **Express Mode & Power Reserve:** Works without unlocking the phone or opening an app, and continues to open the apartment door for up to 5 hours after the iPhone battery enters Power Reserve mode.
* **Synchronized Revocation:** When the reservation checks out or moves rooms, the cloud provisioning server pushes an instant pass update over APNs/FCM to revoke or re-key the digital credential.

---

## 3. FIAS / SIP IP-PBX Integration & Central Call Center (CRO)

### 3.1 Full Oracle FIAS / Asterisk AMI / 3CX Hotel Protocol Support
The Local Edge Broker implements a native **FIAS TCP/IP & SIP AMI Server** supporting:
1. **Check-In (`GI`) & Check-Out (`GO`) Sync:**
   * On Check-In: Sets phone display to guest name (`RN|GN`), sets IVR language (`LA` — TR, EN, DE, RU, AR), unbars external dialing (`CS` Class of Service = Unrestricted if credit card pre-auth is on file; Internal-Only if cash/no-deposit).
   * On Check-Out: Bars external dialing, wipes room voicemail box, clears display name, and posts any pending call-accounting records (`PS` Call Detail Records) to the folio.
2. **Automated Wake-Up Calls (`WK`, `WA`, `WC`) & Safety Escalation:**
   * Guest sets wake-up time via PWA, Front Desk, or room phone IVR (`*55 + HHMM`).
   * At target time, PBX rings room and plays localized weather + thermal pool schedule greeting.
   * **Unanswered Escalation (`Wakeup No-Answer`):** If unanswered after 60 seconds, PBX retries in 3 minutes. If the 2nd attempt fails (`WC|AS=N`), Panoptesh automatically opens an **Urgent Front Desk / Bellboy Welfare Check Ticket** (*"Room 408 failed to answer 07:00 wake-up call twice — verify guest welfare"*).
3. **Housekeeping Keypad Codes (`RU` Room Update & `PR` Minibar Posting):**
   * Maids can dial from the room phone:
     * `*901` $\rightarrow$ `CLEAN_AWAITING_INSPECTION`
     * `*902` $\rightarrow$ `DIRTY`
     * `*903` $\rightarrow$ `INSPECTED_READY` (requires Supervisor PIN)
     * `*904 + [DefectCode]` $\rightarrow$ Opens Technical Maintenance ticket (e.g., `*904*12` = Plumbing leak)
     * `*905 + [SKU] * [Qty]` $\rightarrow$ Posts consumed minibar item to guest folio.
4. **Emergency Dialing (`112 / 911 / 999`) Instant Location Intercept:**
   * If any room extension dials an emergency number, the PBX bridges the call while simultaneously firing a **Critical Red Screen-Pop & Siren Alert** on Front Desk, Security Gate, and *Revir* (Infirmary) terminals displaying the exact Block, Floor, Apartment Number, registered guest names, and any clinical intake flags on file!

### 3.2 Central Reservation & Owner Call Center (CRO CTI Screen-Pop)
* When an inbound call hits the reservation or timeshare owner support line:
  * **Instant 360° CTI Popup:** Matches caller E.164 number against `master_account_id` (`Rule 7`) before the agent picks up:
    * Shows guest photo, VIP/Loyalty tier, Deeded Shares owned, current *Yıldat* / *Senet* balance, upcoming reservations, past stay NPS scores, and open DÖF/complaints.
  * **1-Click Quote-to-Payment Link:** Agent configures a room or pre-arrival upsell package on screen and clicks **"Send 3D Secure Payment Link via SMS/WhatsApp"**. The caller completes 3D Secure 2.0 OTP on their phone while still on the line, without ever reading their credit card digits aloud over the phone (PCI-DSS SAQ-A compliance!).

---

## 4. Direct Web Booking Engine, Package Builder & Cart Abandonment Recovery

### 4.1 High-Conversion Direct Booking Engine Features
* **Multi-Room & Multi-Generation Family Cart:** Allows booking e.g. `1x 2+1 Apartment + 1x 1+1 Connecting Studio` in a single checkout with exact adult/child birthdates per room.
* **Flexible Date Calendar Matrix ($\pm 7\text{ Days}$):** Displays lowest available rate per night alongside seasonal thermal events and minimum-stay indicators.
* **Dynamic Thermal Cure & Experience Package Bundler:** Step-by-step add-on funnel for FTR packages, *Aile Banyoları* time slots, *Macera Parkı* passes, VIP Bolu/Ankara/Istanbul airport transfers, and honeymoon/birthday room setups.
* **Live Turkish Bank Installment Matrix Preview:** Shows exact monthly installment amounts (`3, 6, 9, 12 Taksit`) per card family (Bonus, World, Maximum, Axess, Paraf, CardFinans) directly on the checkout page.
* **Cart Abandonment & Price-Match Recovery:** If a logged-in guest or owner abandons checkout at the payment step, triggers an İYS-compliant WhatsApp/Email recovery link (with optional 1-click Call Center callback request).

---

## 5. Production PostgreSQL DDL Schema (Kiosks, FIAS PBX & Wake-Up Escalations)

```sql
-- =============================================================================
-- 1. SELF-SERVICE KIOSK SESSIONS & WRISTBAND HOPPER INVENTORY
-- =============================================================================
CREATE TABLE fo_kiosk_terminals (
    kiosk_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kiosk_code VARCHAR(32) NOT NULL UNIQUE,
    location_zone VARCHAR(128) NOT NULL,
    adult_band_hopper_count INTEGER NOT NULL DEFAULT 0,
    child_band_hopper_count INTEGER NOT NULL DEFAULT 0,
    low_band_alert_threshold INTEGER NOT NULL DEFAULT 25,
    terminal_status VARCHAR(24) NOT NULL DEFAULT 'ONLINE' CHECK (
        terminal_status IN ('ONLINE','LOW_HOPPER_WARNING','OUT_OF_SERVICE','OFFLINE')
    ),
    last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. PBX / FIAS WAKE-UP CALL SCHEDULE & WELFARE CHECK ESCALATION
-- =============================================================================
CREATE TABLE pbx_wakeup_calls (
    wakeup_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL,
    node_id UUID NOT NULL,
    extension_number VARCHAR(16) NOT NULL,
    scheduled_for TIMESTAMPTZ NOT NULL,
    requested_source VARCHAR(24) NOT NULL CHECK (
        requested_source IN ('GUEST_PHONE_IVR','GUEST_PWA','FRONT_DESK','GROUP_BATCH')
    ),
    attempt_count INTEGER NOT NULL DEFAULT 0,
    call_status VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED' CHECK (call_status IN (
        'SCHEDULED','RINGING','ANSWERED_CONFIRMED','NO_ANSWER_RETRYING',
        'FAILED_WELFARE_CHECK_DISPATCHED','CANCELLED'
    )),
    welfare_ticket_id UUID,
    last_attempt_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```



---

## 6. Lobby Kiosk, Digital Key, FIAS IP-PBX & Direct Booking Engine Competitor Matrix (35+ Capabilities)

| Capability / Feature | Ariane / Alliants Kiosk | Assa Abloy / Salto Wallet | Mitel / Nec / Karel FIAS PBX | SynXis / D-Edge IBE | Panoptesh Kiosk, Wallet, PBX & IBE Engine |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Dual-Hopper Motorized MIFARE DESFire EV3 Wristband Dispenser** | Keycard Only | Keycard Only | No | No | **Native (`Hopper A: Adult Band, Hopper B: Child Band`)** |
| **2. Optical MRZ + NFC Chip (`ICAO 9303`) Kiosk Identity Verification** | Yes | No | No | No | **Native (`Desko/Regula + fn_tckn_is_valid + Face Match`)**|
| **3. Apple Wallet & Google Wallet NFC Express Mode Room Key** | Via Partner | Yes | No | No | **Native (`VAS / Smart Tap Provisioned on Check-In`)** |
| **4. FIAS / SIP Wake-Up Call 3-Strike Bellboy Welfare Check Escalation**| No | No | Basic Ring Only | No | **Native (`3 Unanswered Rings -> P1 Bellboy Welfare Task`)**|
| **5. Emergency `112 / 999` Room-Phone Dial Intercept & Location Alert** | No | No | Partial | No | **Native (`Alerts Gate/Revir with Exact Block & Apartment`)**|
| **6. Maid Room-Phone Status Codes (`*901..*905`) + Caller-ID Verify** | No | No | Yes | No | **Native (`Verifies Phone Extension == Assigned Unit`)** |
| **7. Check-In / Check-Out Automatic Room-Phone Class-of-Service (`CoS`)**| No | No | Yes | No | **Native (`Locks External Toll Calls on Checkout`)** |
| **8. Hybrid Multi-Unit + Lock-Off + Thermal Bundle Direct Web IBE** | No | No | No | Room Only | **Native (`Family Child-Age AST + Thermal Cure Builder`)** |

---

## 7. Complete FIAS / SIP IP-PBX Protocol State Machine & Wake-Up Welfare Escalation

1. **`EVENT_CHECKIN` $\rightarrow$ `FIAS GI (Guest In)`:** Unlocks internal campus dialing, sets room display name (`or Pseudonym if INCOGNITO_ALIAS_MODE`), and schedules welcome voicemail/screen greeting.
2. **`EVENT_WAKEUP_SCHEDULED` $\rightarrow$ `FIAS WR (Wakeup Request)`:**
   * Attempt 1 (`T = 00:00`): Rings room SIP extension for 45 seconds + plays localized weather/breakfast audio prompt.
   * Attempt 2 (`T + 03:00`): If unanswered, rings room extension + triggers parallel push alarm on `Panoptesh Super-App`.
   * Attempt 3 (`T + 06:00`): If still unanswered, **automatically spawns a High-Priority `WAKEUP_NO_ANSWER_WELFARE_CHECK` task (`OPS-03`)** on the nearest Bellboy / Floor Supervisor's mobile device (critical for elderly FTR patients or guests catching early flights!).
3. **`EVENT_EMERGENCY_DIAL` (`112 / 911 / 999 / 7777 Revir`):**
   * SIP B2BUA connects the call with zero delay while simultaneously firing a flashing red popup on `OPS-12` (Security Command) and `GX-04` (*Revir* Nurse Station) showing `Caller Apartment #B3-204`, `Occupant Names & Ages`, and `Known Medical Conditions`, and automatically holding the building elevator at the ground floor for the stretcher team!
