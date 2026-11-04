# Research 045: 4-Tier Kids & Teen Ecosystem (*Smiling Babies 0–3y, Mini 4–7y, Junior 8–12y, Teen 13–17y*), Dual-RFID Custody, `PEGI` Age-Gated E-Sports Lounge, Kiln Workshop Tracker & Animation Ops
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — Family-First Thermal Town)  
**Benchmarked Competitors**: Rixos *Rixy Kids Club*, Maxx Royal *Maxxiland*, Ela Excellence *Everland Q*, Disney Cruise Line *Oceaneer Club* (RFID Band Tracking), Center Parcs *Wannabe Workshops*

---

## 1. Executive Rationale: Why the Kids & Teen Ecosystem Is the #1 Driver of Parent Spa Spend & Family Repeat Stays

In a family thermal resort like **Narven Termal Kasaba**, parents cannot book a 2-hour Ashvin balneotherapy cure, couples' *Aile Banyosu*, or clinical FTR session unless their children (`ages 0 to 17`) are safely, happily, and verifiably engaged.
Benchmarking Turkey's ultra-luxury family leaders (*Maxxiland*, *Rixy*, *Everland Q*) and Disney's *Oceaneer* RFID architecture reveals 5 critical functional pillars that Panoptes natively unifies:
1. **Cryptographic Dual-RFID Guardian Custody & Indoor Zone Micro-Location (`Mini & Junior Club`):** Zero possibility of a child wandering out or being picked up by an unauthorized adult (including restricted non-custodial parents under court order).
2. ***Smiling Babies (`0–36 Months`)* 24/7 *Mamahane* (Baby Formula/Puree Kitchen) & Stroller/Sterilizer Kit Provisioning.**
3. **Craft & Kiln Workshop Artifact Tracking (*Seramik Fırını & Atölye Eser Takibi*):** When a child paints a ceramic mug or bakes cookies on Tuesday, tracking that artifact through kiln firing/glazing so it is delivered to the family's apartment before Friday check-out.
4. **`PEGI` Age-Gated & Parent Screen-Time-Capped E-Sports / PS5 / VR Lounge (`Teen Club`).**
5. **Evening Amphitheater, Forest Cinema & Animation Costume/Sound Asset Registry.**

---

## 2. Cryptographic Dual-RFID Guardian Custody & Indoor BLE/RFID Zone Tracking (`GX-02`)

### 2.1 Drop-Off & Pick-Up Dual-Tap Handshake
* **Drop-Off Gate:** Child (`4–12y`) and Parent tap their MIFARE DESFire EV3 wristbands simultaneously at the Mini Club turnstile (`GX-02`).
  * Screen immediately displays: (a) **Severe Allergies (`Peanut, Gluten, Dairy, Bee Sting`)** in flashing red, (b) **Authorized Pick-Up Guardians** (with face photos captured at Front Desk check-in), (c) **Language Spoken (`TR/EN/AR/RU/DE`)**, and (d) **Toilet-Training / Special Needs Notes**.
  * Prints a color-coded tear-proof thermal tyvek badge if needed and unlocks the inner speed-gate.
* **Pick-Up Verification (`ERR_UNAUTHORIZED_GUARDIAN_BLOCK`):**
  * The exit gate **remains magnetically locked** unless the child's wristband is tapped together with an adult wristband listed in `authorized_guardian_companion_ids[]` (or verified via the parent's rotating 6-digit TOTP Custody PIN in `APP-08`).
  * **Self-Sign-Out Eligibility (`Junior 10–12y`):** Disabled by default; can only be enabled if the parent signs the digital `Self-Checkout Permission Waiver` (`TMK Art. 16` guardian gate) in `APP-08`.
* **1-Tap "Parent Needed at Mini Club" Escalation:**
  * Attendant taps `[Summon Parent — Child Crying / Needs Change / Fever]` on the `GX-02` tablet $\rightarrow$ fires a high-priority push notification + WhatsApp message + **Ashvin Spa Cabin Therapist Tablet Alert** (so if the mother is in a silent massage cabin with her phone in a locker, the therapist is gently notified on their wall screen!).

---

## 3. *Smiling Babies (`0–36 Months`)* Concept, 24/7 *Mamahane* & Certified Babysitting

### 3.1 Pre-Arrival Baby Kit Provisioning (`APP-01` -> `OPS-02`)
* When a reservation includes an infant (`fn_age_completed_months < 36`), the system automatically reserves and adds to the Room Attendant's pre-arrival setup checklist:
  * Wooden baby crib with hypoallergenic linen, baby bathtub & thermometer, bottle warmer & steam sterilizer, potty/toilet ring, corner edge-guards, and optional all-terrain forest stroller rental.
* **24/7 *Mamahane* (Baby Nutrition Station) & Custom Puree KDS:**
  * Parents order freshly steamed salt-free/sugar-free vegetable, chicken, or fruit purees (*Taze Bebek Maması*) via `APP-06` specifying exact texture (`IDDSI Level 3 Liquidized / Level 4 Pureed / Finger Food`) and delivery time to their apartment or restaurant table.

### 3.2 Certified 1-on-1 Babysitter (*Özel Bebek Bakıcısı*) Dispatch & 30-Minute Heartbeat Log
* Only staff holding a verified **Child Development Diploma / Pedagojik Formasyon & Pediatric First-Aid Certificate** (`hr_employees_certifications`) can be scheduled for 1-on-1 babysitting.
* During an active babysitting session, the caregiver's mobile app prompts a mandatory **30-Minute Welfare & Activity Check-In** (sleep/feeding/mood log + optional photo) pushed live to the parents' Super-App (`APP-08`).

---

## 4. Gamified Workshops (*Meslek Atölyeleri*), Kiln Artifact Tracker & `PEGI` E-Sports Lounge

### 4.1 Ceramic Kiln, Woodwork & Mini-Chef Artifact Custody (*Atölye Eseri Teslim Takibi*)
* Children participating in pottery/ceramics (*Çömlek & Seramik Boyama*), marbling (*Ebru Sanatı*), or wood-painting workshops have their finished piece tagged with a heat-resistant barcode/number linked to `companion_id` and `checkout_date`.
* When the ceramic kiln batch finishes firing (`24h cycle`), `GX-02` automatically notifies the parents on `APP-08` (*"Elif'in boyadığı seramik kupa fırından çıktı! Mini Club'dan teslim alabilir veya odanıza isteyebilirsiniz"*) and alerts Front Desk if an uncollected child craft remains on the shelf on departure morning!

### 4.2 `PEGI` Age-Gated & Screen-Time-Bounded E-Sports / PS5 / VR Lounge (`Teen Club`)
* When a child or teen taps their wristband to unlock a gaming PC, PlayStation 5, Xbox, or VR simulator pod:
  1. **Automatic `PEGI` Age-Rating Filter (`fn_age_completed_months`):** Reads the player's exact age (`e.g., 118 months = 9y 10m`) and configures the launcher kiosk to display **only** games rated `PEGI 3` and `PEGI 7` (strictly hiding `PEGI 12 / 16 / 18` titles).
  2. **Parent Daily Screen-Time & Spending Quota (`APP-03`):** Enforces the parent's configured daily gaming duration cap (`default: 90 mins/day`) and coinless arcade TRY cap, gracefully warning the player at `T - 5 minutes` before session lock.

---

## 5. Production PostgreSQL 17 DDL for Kids Custody, *Smiling Babies*, Kiln Artifacts & `PEGI` Gaming

```sql
-- 1. Mini Club Cryptographic Dual-RFID Custody & Authorized Guardians
CREATE TABLE gx_miniclub_custody_sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    child_companion_id UUID NOT NULL,
    child_wristband_uid VARCHAR(32) NOT NULL,
    authorized_guardian_ids UUID[] NOT NULL,
    dropoff_guardian_id UUID NOT NULL,
    dropoff_guardian_wristband_uid VARCHAR(32) NOT NULL,
    dropoff_staff_id UUID NOT NULL,
    dropoff_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    current_indoor_zone VARCHAR(32) NOT NULL DEFAULT 'MAIN_PLAYROOM',
    allow_self_checkout BOOLEAN NOT NULL DEFAULT FALSE,
    pickup_guardian_id UUID,
    pickup_guardian_wristband_uid VARCHAR(32),
    pickup_staff_id UUID,
    pickup_at TIMESTAMPTZ,
    status VARCHAR(24) NOT NULL DEFAULT 'IN_CUSTODY' CHECK (status IN ('IN_CUSTODY', 'PARENT_SUMMONED', 'RELEASED_TO_GUARDIAN')),
    CONSTRAINT chk_valid_pickup_guardian CHECK (
        status != 'RELEASED_TO_GUARDIAN'
        OR allow_self_checkout = TRUE
        OR pickup_guardian_id = ANY(authorized_guardian_ids)
    )
);

-- 2. Kids Workshop Ceramic Kiln & Craft Artifact Delivery Tracker
CREATE TABLE gx_kids_workshop_artifacts (
    artifact_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    child_companion_id UUID NOT NULL,
    reservation_id UUID NOT NULL,
    workshop_type VARCHAR(32) NOT NULL CHECK (workshop_type IN ('CERAMIC_POTTERY', 'EBRU_MARBLING', 'WOOD_PAINTING', 'MINI_BAKERY', 'FOREST_HERBARIUM')),
    kiln_tag_no VARCHAR(24) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ready_for_pickup_at TIMESTAMPTZ,
    delivered_to_room_or_parent_at TIMESTAMPTZ,
    guest_checkout_date DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'DRYING_OR_KILN' CHECK (status IN ('DRYING_OR_KILN', 'READY_FOR_CHILD', 'DELIVERED', 'SHIPPED_POST_STAY'))
);

-- 3. PEGI Age-Gated & Screen-Time-Bounded E-Sports / VR Session Controller
CREATE TABLE gx_esports_gaming_sessions (
    gaming_session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    companion_id UUID NOT NULL,
    station_code VARCHAR(24) NOT NULL, -- e.g., 'PS5-POD-04', 'VR-SIM-02'
    player_age_months INTEGER NOT NULL,
    max_allowed_pegi_rating INTEGER NOT NULL CHECK (max_allowed_pegi_rating IN (3, 7, 12, 16, 18)),
    game_title_launched VARCHAR(120) NOT NULL,
    game_pegi_rating INTEGER NOT NULL,
    parent_daily_limit_minutes INTEGER NOT NULL DEFAULT 90,
    used_today_minutes INTEGER NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    CONSTRAINT chk_pegi_age_compliance CHECK (game_pegi_rating <= max_allowed_pegi_rating)
);
```
