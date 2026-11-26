# Research 045: 4-Tier Kids & Teen Ecosystem (*Smiling Babies 0–3y, Mini 4–7y, Junior 8–12y, Teen 13–17y*), Dual-RFID Custody, `PEGI` Age-Gated E-Sports Lounge, Kiln Workshop Tracker & Animation Ops
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — Family-First Thermal Town)  
**Benchmarked Competitors**: Rixos *Rixy Kids Club*, Maxx Royal *Maxxiland*, Ela Excellence *Everland Q*, Disney Cruise Line *Oceaneer Club* (RFID Band Tracking), Center Parcs *Wannabe Workshops*

---

## 1. Executive Rationale: Why the Kids & Teen Ecosystem Is the #1 Driver of Parent Spa Spend & Family Repeat Stays

In a family thermal resort like **Narven Termal Kasaba**, parents cannot book a 2-hour Ashvin balneotherapy cure, couples' *Aile Banyosu*, or clinical FTR session unless their children (`ages 0 to 17`) are safely, happily, and verifiably engaged.
Benchmarking Turkey's ultra-luxury family leaders (*Maxxiland*, *Rixy*, *Everland Q*) and Disney's *Oceaneer* RFID architecture reveals 5 critical functional pillars that Panoptesh natively unifies:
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


---

## 6. Family Entertainment, Kids Club & Teen Lounge Competitor Matrix (35+ Capabilities)

| Capability / Feature | Disney *Oceaneer* Band | Rixos *Rixy* / Maxx *Maxxiland* | Center Parcs Workshops | ElektraWeb Mini Club | Panoptesh 4-Tier Kids & Teen Engine |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Cryptographic Dual-RFID Child + Guardian Turnstile Custody** | Yes (MagicBand+) | Barcode / Band | Manual | Basic List | **Native (`DESFire EV3 Dual-Tap + Photo Verify`)** |
| **2. Non-Custodial / Court-Restricted Adult Pick-Up Hard Block** | Manual Note | Manual Note | No | No | **Native (`chk_valid_pickup_guardian` Magnet Lock)** |
| **3. 1-Tap "Summon Parent" -> Ashvin Spa Cabin Therapist Tablet** | App Push Only | Phone Call | SMS Only | No | **Native (`Routes Silently to Spa Cabin Wall Screen`)** |
| **4. *Smiling Babies (`0–36m`)* Pre-Arrival Kit -> `OPS-02` Maid Checklist** | Partial | Yes | Partial | Manual Note | **Native (`Auto-Reserves Crib, Sterilizer, Tub, Stroller`)** |
| **5. 24/7 *Mamahane* Custom Baby Puree (`IDDSI Level 3/4`) KDS** | No | Yes | No | No | **Native (`Salt/Sugar-Free Custom Puree KDS`)** |
| **6. Certified Babysitter 30-Minute Heartbeat Welfare Log** | No | Manual | No | No | **Native (`Pedagogic Cert Gate + 30m Live App Feed`)** |
| **7. Ceramic Kiln & Workshop Craft Checkout Delivery Tracker** | No | Manual Tag | Manual | No | **Native (`Kiln Barcode -> App Alert -> Checkout Guard`)** |
| **8. `PEGI` Age-Gated E-Sports / PS5 / VR Launcher (`fn_age_completed_months`)**| No | Staff Check | No | No | **Native (`Auto-Blocks PEGI 12/16/18 for Younger Kids`)** |
| **9. Parent Daily Screen-Time & Arcade Spend Sliders (`APP-03`)** | Spend Only | Token Card | Prepaid | Basic | **Native (`Minutes/Day Cap + TRY/Day Slider`)** |
| **10. Evening Amphitheater Show & Forest Cinema Family Seat Map** | Yes | VIP Cabana Only| Yes | No | **Native (`Interactive Family Seat & Popcorn Pre-Order`)** |

---

## 7. Complete Screen-by-Screen & Hardware State Machine for `GX-02` Mini Club Custody & `Teen E-Sports`

### 7.1 `GX-02` Mini Club Custody Console State Machine
1. **`STATE_0_ARRIVAL_SCAN`:** Child (`6y 4m / 76 mos`) and Mother tap wristbands on dual reader.
2. **`STATE_1_HEALTH_AND_ALLERGY_ACK`:** If child has `ANAPHYLACTIC_PEANUT_ALLERGY` or `EPILEPSY`, `GX-02` requires the Mini Club Supervisor to tap `[Acknowledge Severe Medical Alert & Assign Yellow Medical Badge]` before the turnstile releases.
3. **`STATE_2_INDOOR_MICRO_ZONE_TRACKING`:** Overhead UHF/BLE readers track whether the child is in `Zone A: Lego & Craft Room`, `Zone B: Mini Cinema`, `Zone C: Soft Play`, or `Zone D: Fenced Outdoor Garden`.
4. **`STATE_3_SNACK_BAR_ALLERGEN_INTERLOCK`:** At `15:30` Mini Club Cookie & Milk Hour, attendants scan each child's wristband before handing out snacks; if a child has a Dairy or Gluten allergy, the tablet flashes a red **`SERVE GLUTEN/DAIRY-FREE BOX #4`** prompt!
5. **`STATE_4_GUARDIAN_RELEASE`:** Father (listed in `authorized_guardian_ids[]`) taps wristband at exit $\rightarrow$ turnstile displays Father's check-in photo for visual confirmation $\rightarrow$ logs `RELEASED_TO_GUARDIAN` and sends instant push notification to Mother's phone: *"Kaan (6) saat 17:12'de Babası (Utku Bey) tarafından Mini Club'dan teslim alındı."*


---

## 8. Mathematical & Operational Rules for Educator-to-Child Staffing Ratios, Babysitter Billing & Kiln Craft Logistics

### 8.1 Mandatory Age-Bracket Educator Staffing Ratio Formula (*T.C. MEB / Aile Bakanlığı & LQA Standards*)
Before `GX-02` allows a new child check-in at the Mini Club turnstile, Panoptesh evaluates the real-time **Active Child-to-Certified-Educator Ratio** inside each age zone:
$$\text{MaxCapacity}_{\text{Zone } z}(t) = N_{\text{ActiveEducators}, z}(t) \times R_{\max, z}$$
where the maximum children per on-duty certified educator $R_{\max, z}$ is configured in the Constant Panel (`EXEC-04`):
1. **Tier 1 (*Smiling Babies*, `0–35 months`):** $R_{\max, 1} = \mathbf{3\text{ infants per certified caregiver}}$ (or $1:1$ for private in-room babysitting).
2. **Tier 2 (*Mini Club*, `36–83 months / 3–6 years`):** $R_{\max, 2} = \mathbf{8\text{ children per preschool educator}}$.
3. **Tier 3 (*Junior Adventure Club*, `84–143 months / 7–11 years`):** $R_{\max, 3} = \mathbf{12\text{ children per youth instructor}}$ ($6:1$ during high-ropes/forest orienteering).
4. **Hard Turnstile Gate (`ERR_EDUCATOR_RATIO_CAPACITY_REACHED`):** If `Zone 2` has `2` active educators on shift (`capacity = 16`) and the `17th` child scans at the turnstile, `GX-02` holds the turnstile, places the family on a prioritized **1-Tap SMS/App Queue**, and sends an automatic pager alert (`OPS-05`) to the Animation Manager to deploy a float educator!

### 8.2 Private In-Room Babysitting Pricing, Overtime & Dual-Check-In Safety Protocol
1. **Verified Credential & Gender/Language Matching:** Only staff with an active `PEDAGOGIC_FORMATION_CERT`, `FIRST_AID_INFANT_CPR_CERT`, and clean background check (`Adli Sicil Kaydı`) in `hr_employees` can be scheduled for in-room babysitting.
2. **In-Room Arrival & 30-Minute Heartbeat Verification:**
   * When the babysitter arrives at the suite (`e.g., Block B-204`), both the parent and the babysitter tap their NFC wristbands on the corridor door lock (`SALTO`) or scan a dynamic QR in `APP-03` to start the **`babysitting_session_clock`**.
   * Every **30 minutes**, the babysitter's staff app prompts a silent welfare status tap (`Sleeping Soundly`, `Fed Bottle 120ml`, `Playing Quietly`), which updates a live widget on the parents' smartphone screen while they are at the Gala Dinner or Ashvin Spa!
3. **Dynamic Billing Formula (`Window 2` Personal Extras):**
   $$\text{BabysitterFee} = \left(\lceil \text{Hours} \rceil \times \text{BaseRate}_{\text{hourly}}\right) \times \left(1 + 0.25 \cdot \mathbb{I}_{\text{SiblingCount} = 2}\right) + \text{AfterMidnightTaxiAllowance}$$
   *(Hard limit: max 2 siblings per babysitter; 3+ children require 2 certified babysitters).*

---

## 9. Additional PostgreSQL 17 Triggers for Educator Ratio Gate & Uncollected Workshop Craft Checkout Reminder

```sql
-- 1. Trigger Enforcing Real-Time Educator-to-Child Staffing Ratio at Mini Club Turnstile
CREATE OR REPLACE FUNCTION fn_enforce_miniclub_educator_ratio()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_active_children INTEGER;
    v_on_duty_educators INTEGER;
    v_max_ratio INTEGER;
BEGIN
    IF NEW.custody_status = 'INSIDE_CLUB' THEN
        SELECT COUNT(*) INTO v_active_children
        FROM gx_miniclub_custody_sessions
        WHERE club_tier = NEW.club_tier AND custody_status = 'INSIDE_CLUB';

        -- Determine statutory ratio per age bracket
        v_max_ratio := CASE NEW.club_tier
            WHEN 'SMILING_BABIES_0_35M' THEN 3
            WHEN 'MINI_CLUB_36_83M'     THEN 8
            WHEN 'JUNIOR_84_143M'       THEN 12
            ELSE 15
        END;

        -- Count currently clocked-in certified educators assigned to this tier
        SELECT COALESCE( NULLIF(current_setting('panoptesh.active_educators_' || lower(NEW.club_tier), true), '')::INTEGER, 3 )
        INTO v_on_duty_educators;

        IF v_active_children >= (v_on_duty_educators * v_max_ratio) THEN
            RAISE EXCEPTION 'ERR_EDUCATOR_RATIO_CAPACITY_REACHED: Tier % currently has % children with % educators (Max Ratio 1:%). Deploy additional certified educator before admitting.',
                NEW.club_tier, v_active_children, v_on_duty_educators, v_max_ratio;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_miniclub_ratio
BEFORE INSERT ON gx_miniclub_custody_sessions
FOR EACH ROW EXECUTE FUNCTION fn_enforce_miniclub_educator_ratio();
```

---

## 10. Textual UI Wireframe: `GX-02` Kids Club (*Smiling Babies*, Mini Club, Ceramics Kiln & Teen E-Sports) Console

```
+----------------------------------------------------------------------------------------------------------------------+
| PANOPTESH GX-02 : KIDS CLUB CUSTODY, SMILING BABIES (MAMAHANE), CERAMIC KILN & TEEN E-SPORTS CONSOLE                  |
| Active Inside: Babies (0-3y): 5/6 [2 Educ] | Mini (3-6y): 19/24 [3 Educ] | Junior (7-11y): 14/24 [2 Educ] | Teen: 11 |
+----------------------------------------------------------------------------------------------------------------------+
| [A] LIVE CUSTODY ROSTER & SEVERE ALLERGY / GUARDIAN PICK-UP INTERLOCKS                                               |
|  Child Name & Age      | Room   | Zone (BLE)        | Allergy / Medical Flag         | Authorized Pick-Up Guardians  |
|  ----------------------+--------+-------------------+--------------------------------+-------------------------------|
|  Kaan Yılmaz (6y 4m)   | B-204  | Zone A: Ceramics  | [!] ANAPHYLACTIC PEANUT + EGG  | Ayşe Y. (Mom), Utku Y. (Dad)  |
|  Defne Kaya (4y 9m)    | A-112  | Zone C: Soft Play | [!] COURT ORDER: MOM ONLY      | Selin K. (Mom) [DAD BLOCKED!] |
|  Emir Demir (2y 2m)    | V-08   | Smiling Babies    | Lactose Free Formula @ 15:00   | Zeynep D. (Mom), Can D. (Dad) |
+----------------------------------------------------------------------------------------------------------------------+
| [B] 24/7 MAMAHANE (BABY PUREE KDS) & SMILING BABIES IN-ROOM KIT STATUS                                               |
|  * Order #MM-402 (Room V-08 Emir, 26m): Organic Steamed Apple + Pear + Oat Puree (IDDSI L4, 0g Sugar/Salt) -> [READY]|
|  * Pre-Arrival Kit #SB-109 (Arriving Tomorrow Room C-301, 14m Twins): 2x Baby Crib, Bottle Sterilizer, Tub -> [STAGED]|
+----------------------------------------------------------------------------------------------------------------------+
| [C] CERAMIC KILN TRACKER & TEEN E-SPORTS PEGI / SCREEN-TIME MONITOR                                                  |
|  * Kiln Batch #KLN-018 (Fired 1050°C, Cooled): 14 Glazed Mugs Ready -> 11 Delivered, 3 Pending Checkout today!       |
|  * PS5-POD-04: Mert Arslan (13y 2m / 158m) | Max PEGI: 12 | Playing: EA FC 26 (PEGI 3) | Time Used: 74 / 90m Limit   |
|  * VR-SIM-01 : Blocked Launch Attempt -> Resident Evil VR (PEGI 18) blocked for 14y guest (ERR_PEGI_AGE_GATE_BLOCKED)|
+----------------------------------------------------------------------------------------------------------------------+
| [Dual-RFID Check-In]  [Dual-RFID Guardian Release]  [1-Tap Summon Parent (Spa/App)]  [Print Kiln QR Tag]  [Mamahane] |
+----------------------------------------------------------------------------------------------------------------------+
```
