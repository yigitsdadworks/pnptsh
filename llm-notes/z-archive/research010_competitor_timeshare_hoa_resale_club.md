# Research 010: Global & Turkish Timeshare, Vacation Club, Secondary Resale, HOA General Assembly & Sales Floor Functional Specification

**Platform:** Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`)  
**Flagship Deployment Target:** Narven Termal Kasaba (Bolu, Türkiye) — Mixed-Use Thermal Resort, Deeded Devremülk (1/52 & 1/26 Fractional Shares), Vacation Club Points Overlay, and Toplu Yapı Site Management  
**Document Scope:** Exhaustive functional architecture, data models, statutory Turkish compliance (*634 Sayılı Kat Mülkiyeti Kanunu* & *6502 Sayılı Tüketicinin Korunması Hakkında Kanun*), mathematical calculation engines, screen-by-screen operational workflows, edge-case rules, and reporting catalogs across 6 core enterprise domains.

---

## Section 1: Global & Turkish Timeshare Competitor Matrix

### 1.1 Architectural Landscape Overview

Global and Turkish vacation ownership platforms bifurcate into four distinct software lineages, none of which individually solves the complete requirements of a large-scale Turkish thermal mixed-use town like **Narven Termal Kasaba**:

1. **Global Dedicated Timeshare & Vacation Club Suites (SPI Software Orange Series, Viewpoint PMS, Merlin Software):**
   - Purpose-built around a **Unified Owner Lifecycle Database** spanning Pre-Sales Marketing (OPC/Telemarketing), Tour Desk & Sales Floor Contracting, Consumer Mortgage Servicing, Vacation Club Points/Weeks Inventory, External Exchange (RCI/II/7Across), and HOA Maintenance Fee Billing.
   - *Gap in Türkiye:* Lack native Turkish statutory integrations—no *Tapu ve Kadastro (TAKBİS)* title deed share formatting (`Ada/Parsel/Bağımsız Bölüm/Dönem Hisse Pay-Payda`), no physical *Senet* (promissory note) portfolio printing/protesto workflows, no *6502 Sayılı Kanun* 14-day rescission & *Ön Bilgilendirme Formu* lockouts, no *634 Sayılı KMK* General Assembly proxy limits (5% / 40-unit rule), and no Turkish e-Fatura/e-Arşiv/KBS/MERNİS integrations.
2. **Global Mixed-Use / Condo-Hotel PMS (Resort Data Processing - RDP, Track PMS):**
   - Excel at hybrid transient hotel + fractional owner accounting, rental pool revenue splits, rotation priorities, and smart-lock integrations.
   - *Gap in Türkiye:* Weak front-end timeshare sales floor automation (OPC -> Liner -> TO -> VLO pipelines) and zero Turkish KMK HOA governance or sub-metered thermal heating/water billing per stay.
3. **Turkish Hospitality PMS with Devremülk Add-Ons (ElektraWeb Devremülk Modülü):**
   - Strong integration with Turkish Front Office, KBS (Kimlik Bildirim Sistemi), e-Fatura, and basic contract/period (*dönem*) tracking, *yıldat* (annual maintenance fee) accrual, and *senet* payment schedules.
   - *Gap:* Lacks sophisticated multi-tier Vacation Club Points overlays (HGV/MVC/DVC style banking, borrowing, rescue, split-week housekeeping fee automation, short-notice Open Season/Bonus Time), automated RCI Trading Power (TPU) bidirectional sync, formal Secondary Resale Marketplace with Right of First Refusal (*Önalım / Şufa*), and KMK statutory General Assembly (*Kat Malikleri / Temsilciler Kurulu*) quorum/proxy engines.
4. **Turkish Site & Toplu Yapı Management Platforms (Apsiyon, Biyos, Senyonet):**
   - Industry standard for Turkish residential condominiums and *Toplu Yapı* estates: *İşletme Projesi* vs *Demirbaş* accounting, KMK General Assembly proxy validation, bulk SMS/push notifications, and meter reading (*kalorimetre / sıcak-soğuk su sayaç okuma*).
   - *Gap:* Built for 365-day full-year apartment residents/tenants, **not** 52-week rotating timeshare owners (`20,000+ co-owners across 500 physical villas/apartments`). They cannot link utility sub-meters dynamically to a 7-night or 3-night check-in/check-out reservation folio, nor handle RCI spacebanking, points conversion, or tour wave sales floors.

---

### 1.2 Comprehensive 58-Capability Competitor Matrix

Legend:
- **✅ Native / Best-in-Class:** Full built-in workflow, automated rules, and dedicated screens.
- **◐ Partial / Workaround:** Basic table support or requires manual overrides/custom scripts.
- **❌ Absent:** Not supported natively.

| # | Capability / Functional Domain | SPI Orange | RDP | Viewpoint | Merlin | ElektraWeb Devremülk | Apsiyon / Senyonet | **Panoptesh Target** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A** | **Ownership & Inventory Structures** | | | | | | | |
| 1 | Fixed Week (`Sabit Dönem` 1–52 + 53rd Leap Week) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | **✅ Native** |
| 2 | Floating Week (`Esnek Dönem` by Season Band: Red/White/Blue) | ✅ | ✅ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 3 | Rotating / Priority Calendar Week (Lutz/Quarter Share Rotation) | ✅ | ✅ | ◐ | ✅ | ❌ | ❌ | **✅ Native** |
| 4 | Biennial Odd/Even Year (`Tek Yıl / Çift Yıl` 1/104 Share) | ✅ | ✅ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 5 | Triennial Ownership (`Üç Yılda Bir` 1/156 Share) | ✅ | ◐ | ◐ | ✅ | ❌ | ❌ | **✅ Native** |
| 6 | Points-Based Vacation Club Overlay on Deeded Weeks | ✅ | ◐ | ✅ | ✅ | ❌ | ❌ | **✅ Native** |
| 7 | Physical Lock-Off Unit Splitting (`A+B Kapılı Bağlantılı Ünite`) | ✅ | ✅ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 8 | Turkish Title Deed Schema (`Ada/Parsel/Bağımsız Bölüm/Hisse Pay-Payda`) | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | **✅ Native** |
| 9 | Maintenance Week Hold (`Bakım Haftası / Büyük Onarım Dönemi` KMK m.61) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | **✅ Native** |
| **B** | **Vacation Club, Points & Usage Mechanics** | | | | | | | |
| 10 | Home Resort / Home Week Priority Window (e.g., 12–9 Mo Out) | ✅ | ✅ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 11 | Club Season All-Resort Window (e.g., 9–0 Mo Out) | ✅ | ◐ | ✅ | ✅ | ❌ | ❌ | **✅ Native** |
| 12 | Split-Week Stays (3-Night Weekend + 4-Night Midweek) | ✅ | ✅ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 13 | Split-Week Extra Turnover Housekeeping Fee Engine | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | **✅ Native** |
| 14 | Points Banking (`Puan Aktarma / Erteleme` with Tier Deadlines) | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | **✅ Native** |
| 15 | Points Borrowing (`Gelecek Yıldan Puan Çekme` + Prepaid *Yıldat* Gate) | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | **✅ Native** |
| 16 | Points Rescue / Paid Extension for Expiring Points | ✅ | ❌ | ◐ | ✅ | ❌ | ❌ | **✅ Native** |
| 17 | Short-Notice "Open Season / Bonus Time" Owner Cash Rates | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | **✅ Native** |
| 18 | Guest Certificate (`Misafir Sertifikası`) Quota, Fee & Anti-Commercial Rules | ✅ | ◐ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 19 | VIP Loyalty Tier Benefits (Bronze/Silver/Gold/Platinum Upgrade & Discounts) | ✅ | ❌ | ◐ | ✅ | ❌ | ❌ | **✅ Native** |
| **C** | **External & Internal Exchange Networks** | | | | | | | |
| 20 | RCI Weeks Spacebank Deposit Gate (Blocks Unpaid *Yıldat* / Loan Delinquency) | ✅ | ◐ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 21 | Automated RCI Trading Power (TPU) Bidirectional API Back-Loading | ◐ | ❌ | ✅ | ◐ | ❌ | ❌ | **✅ Native** |
| 22 | Interval International (II) TDI & Request-First / Deposit-First Sync | ✅ | ❌ | ◐ | ✅ | ❌ | ❌ | **✅ Native** |
| 23 | 7Across (formerly DAE) & Direct Exchange Feed | ◐ | ❌ | ✅ | ◐ | ❌ | ❌ | **✅ Native** |
| 24 | Bulk Spacebanking (Developer/HOA Bulk Deposit Allocation) | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | **✅ Native** |
| 25 | Inbound Exchange Guest Manifest Import & Auto-Reservation Creation | ✅ | ◐ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 26 | Inbound Exchange Resort Utility / Energy Surcharge Collection | ✅ | ✅ | ✅ | ✅ | ◐ | ❌ | **✅ Native** |
| 27 | Internal Member-to-Member Direct Swap Bulletin Board (`Dönem Takas Pazarı`) | ◐ | ❌ | ✅ | ◐ | ❌ | ❌ | **✅ Native** |
| **D** | **Secondary Resale, Title Transfer, Inheritance & ROFR** | | | | | | | |
| 28 | Official Resort-Managed Secondary Resale Listing Board (`İkinci El İlan Panosu`) | ◐ | ❌ | ✅ | ◐ | ❌ | ❌ | **✅ Native** |
| 29 | Automated *Borcu Yoktur* (No-Debt Clearance Certificate) Gate | ✅ | ◐ | ✅ | ✅ | ◐ | ✅ | **✅ Native** |
| 30 | Right of First Refusal (`Önalım / Şufa Hakkı`) Evaluation Timer & Buyback | ✅ | ❌ | ◐ | ◐ | ❌ | ❌ | **✅ Native** |
| 31 | *Tapu Harcı* (4% Title Duty), Döner Sermaye & Transfer Fee Ledger | ❌ | ❌ | ❌ | ❌ | ◐ | ❌ | **✅ Native** |
| 32 | Deceased Owner / *Veraset İlamı* Co-Heir Splitting (`Elbirliği / Paylı Miras`) | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | **✅ Native** |
| 33 | Statutory Co-Heir Representative Appointment (`Ortak Temsilci Atama` KMK) | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | **✅ Native** |
| 34 | Contract Upgrade / Reload Equity Migration Calculator (`Üst Tipe Geçiş`) | ✅ | ❌ | ◐ | ✅ | ✅ | ❌ | **✅ Native** |
| 35 | Deedback / Graceful Exit / Hardship Surrender Workflow (`Tasfiye / İade`) | ✅ | ❌ | ✅ | ◐ | ❌ | ❌ | **✅ Native** |
| **E** | **HOA / Kat Malikleri Genel Kurulu & Stay Sub-Metering** | | | | | | | |
| 36 | KMK Statutory General Assembly Notice (`Çağrı Mektubu` / PTT İadeli / KEP) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | **✅ Native** |
| 37 | Digital & Physical Proxy Registration (`Vekaletname Kayıt`) | ◐ | ❌ | ✅ | ◐ | ❌ | ✅ | **✅ Native** |
| 38 | Statutory KMK Madde 31 Proxy Cap Engine (5% Max or ≤40 Units = Max 2) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | **✅ Native** |
| 39 | Owner Self-Ownership Vote Cap Engine (Max 1/3 of Total Votes per KMK m.31) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | **✅ Native** |
| 40 | *Arsa Payı* (Land Share) Weighted Quorum & Resolution Voting | ◐ | ❌ | ✅ | ◐ | ❌ | ✅ | **✅ Native** |
| 41 | *Blok Temsilcileri* -> *Toplu Yapı Temsilciler Kurulu* Two-Tier Hierarchy | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | **✅ Native** |
| 42 | Digital *Karar Defteri* (Resolution Book) & *Denetim Kurulu* Audit Portal | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | **✅ Native** |
| 43 | Dual Fund Accounting: *İşletme Projesi* (OpEx) vs *Demirbaş / Yenileme Fonu* (CapEx) | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | **✅ Native** |
| 44 | Annual Maintenance Fee (*Yıldat*) CPI/TÜFE Escalation & Penalty (KMK 5%/mo) | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | **✅ Native** |
| 45 | **Stay-Based Smart/Manual Sub-Metering** (Check-In vs Check-Out Electric/Heat/Water) | ❌ | ◐ | ◐ | ◐ | ◐ | ❌ | **✅ Native** |
| 46 | KMK Madde 64 Administrative Eviction Packet (`Mülki Amir Zabıta Tahliye Dosyası`) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | **✅ Native** |
| **F** | **Timeshare Sales Floor, OPC, Tour Gifting & Senet Servicing** | | | | | | | |
| 47 | Off-Premise Contact (OPC) Booth App, Lead Capture & Gift Voucher Issuance | ✅ | ❌ | ❌ | ✅ | ◐ | ❌ | **✅ Native** |
| 48 | Telemarketing / Mini-Vac Package Booking & Qualification Engine | ✅ | ❌ | ❌ | ✅ | ◐ | ❌ | **✅ Native** |
| 49 | Tour Wave Capacity Scheduler & Reception Tour Desk Check-In Queue | ✅ | ❌ | ❌ | ✅ | ◐ | ❌ | **✅ Native** |
| 50 | Live Sales Floor Rotation Board (`Podium -> Liner -> TO/Closer -> VLO`) | ✅ | ❌ | ❌ | ✅ | ◐ | ❌ | **✅ Native** |
| 51 | Tour Gift Inventory, Cost Attribution (Chargeback to OPC/Sales) & Redemption | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | **✅ Native** |
| 52 | *6502 Sayılı Kanun* 14-Day Rescission (`Cayma Hakkı`) & Payment/Senet Lockout | ❌ | ❌ | ❌ | ❌ | ◐ | ❌ | **✅ Native** |
| 53 | *Ön Bilgilendirme Formu* Tracking (Prevents 14-Day Rescission Expanding to 1 Year) | ❌ | ❌ | ❌ | ❌ | ◐ | ❌ | **✅ Native** |
| 54 | Multi-Tier Split Commission Engine (OPC + Liner + TO + Manager + Chargebacks) | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ | **✅ Native** |
| 55 | Turkish Physical *Senet* (Promissory Note) Printing, Barcode & Bank Collection (*Tahsil/Teminat*) | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | **✅ Native** |
| 56 | Early Payoff Discount Calculator (`Erken Kapama İndirimi` per 6502 Law) | ◐ | ❌ | ❌ | ◐ | ◐ | ❌ | **✅ Native** |
| 57 | Default Cure, Notary *Muacceliyet İhbarnamesi* & Protesto Tracking | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | **✅ Native** |
| 58 | Owner Rental Pool (`Kiralama Havuzu`) Revenue Share & Turkish *Stopaj/KDV* Tax Handling | ❌ | ❌ | ❌ | ❌ | ◐ | ❌ | **✅ Native** |

---

## Section 2: Advanced Vacation Club, Points, Biennial & Split-Week Mechanics

### 2.1 Core Ownership & Inventory Typologies

Panoptesh supports a hybrid multi-layered inventory architecture where a single physical villa/apartment (`Bağımsız Bölüm`) at Narven Termal Kasaba can simultaneously host traditional deeded fixed-week owners, floating seasonal owners, and Vacation Club Points members.

```mermaid
flowchart TD
    A["Physical Unit (Bağımsız Bölüm)<br/>e.g., Block C2, Apt 14 (2+1 Thermal Villa)"] --> B["52 Deeded Calendar Intervals (Dönem 1..52)<br/>+ Week 53 Leap Interval + Maintenance Hold Days"]
    B --> C1["Fixed Week (Sabit Dönem)<br/>1/52 Deeded Share (or 2/52 14-Day)"]
    B --> C2["Biennial / Triennial Share<br/>Odd Year (1/104) / Even Year (1/104) / Triennial (1/156)"]
    B --> C3["Floating Season Band (Esnek Dönem)<br/>Thermal Peak Red / Holiday Super-Red / White / Blue"]
    C1 --> D["Optional Vacation Club Points Overlay<br/>(Owner Converts Deeded Week into Annual ClubPoints)"]
    C2 --> D
    C3 --> D
    D --> E1["Home Week Priority Booking<br/>(12 to 9 Months Before Check-In)"]
    D --> E2["Club All-Resort / Any-Unit Booking<br/>(9 Months to Check-In)"]
    D --> E3["Split-Week Stay<br/>(3-Night Weekend + 4-Night Midweek)"]
    D --> E4["Banking / Borrowing / Rescue<br/>(Shift Points Across Use Years)"]
```

#### 2.1.1 Deeded Fixed Weeks (`Sabit Dönem Devremülk`)
- **Statutory Basis:** Under **634 Sayılı KMK Madde 59**, the minimum statutory duration of a deeded *devremülk* period in Türkiye is **7 days** (lowered from 15 days by statutory amendment). Narven supports both legacy 14-day (`1/26` share) and modern 7-day (`1/52` share) deeded intervals.
- **Check-In Day Staggering (`Giriş Günü Dağıtımı`):** To prevent 500 units checking in simultaneously on Saturday at 14:00 (which collapses Front Desk, Bellboy, and Housekeeping operations), physical blocks are assigned staggered weekly turnover days:
  - *Group A Blocks:* Friday-to-Friday (`Cuma Girişli`)
  - *Group B Blocks:* Saturday-to-Saturday (`Cumartesi Girişli`)
  - *Group C Blocks:* Sunday-to-Sunday (`Pazar Girişli`)
  - *Group D Blocks:* Monday-to-Monday (`Pazartesi Girişli`)
- **Week 53 (`53. Hafta / Artık Hafta`) & Maintenance Week (`Bakım Dönemi`):**
  - Every calendar year contains $365 \text{ days} = 52 \times 7 + 1 \text{ day}$ (or $+2 \text{ days}$ in leap years). Every 5–6 years, ISO calendar alignment produces a **53rd week**.
  - Per KMK Madde 61, the *Devremülk Sözleşmesi* designates either:
    1. ** dedicated Maintenance Period (`Bakım Haftası`):** e.g., 1 or 2 weeks per year reserved for HOA deep renovation (boiler descaling, thermal pipe flushing, furniture replacement) where fractional shares are `1/50` or `1/51`, OR
    2. **Rolling Deep-Clean Buffer + Week 53 Developer/HOA Allocation:** Where all 52 weeks are sold (`1/52`), and the extra 1–2 days per year accumulate into Week 53, which is governed by contract (either assigned to HOA Reserve Fund rental revenue, offered to Platinum Club members via points, or assigned to deep maintenance).

#### 2.1.2 Floating Weeks (`Esnek Dönem`) & Rotating Priority Weeks
- **Floating Season Bands (`Sezon Bantları`):** An owner holds a deeded `1/52` share in a specific unit type (e.g., `1+1 Thermal Suite`) within a designated season band rather than a fixed week number:
  - **Super-Red / Holiday (`Özel Bayram & Sömestr Dönemi`):** Ramazan Bayramı, Kurban Bayramı (dynamically mapped across Hijri-to-Gregorian calendar shifts!), 15-Day Winter School Semester Break (*Yarıyıl Tatili*), New Year's Week.
  - **Red / High Season (`Kırmızı Dönem`):** Summer July–August + Peak Autumn/Winter Thermal Weeks.
  - **White / Shoulder Season (`Beyaz Dönem`):** May–June, September–October.
  - **Blue / Value Season (`Mavi Dönem`):** November (non-holiday), March–April.
- **Dynamic Hijri Holiday Calendar Engine:** Because Ramazan and Kurban Bayramı shift backward by ~11 days each Gregorian year, a fixed ISO week (e.g., Week 24) may coincide with Kurban Bayramı one year and ordinary summer two years later. Panoptesh includes a **Hijri Holiday Overlay Engine** that flags whether a specific Week $W$ in Year $Y$ intersects an official Turkish religious/national holiday, adjusting Floating Band eligibility and Points charts automatically.

#### 2.1.3 Biennial (`İki Yılda Bir`) & Triennial (`Üç Yılda Bir`) Ownerships
- **Biennial Odd-Year (`Tek Yıl Devremülk`):** Owner holds a `1/104` title deed share (or `0.5` week equivalent) granting usage rights only in odd calendar years ($2025, 2027, 2029\dots$).
- **Biennial Even-Year (`Çift Yıl Devremülk`):** Owner holds a `1/104` share granting usage rights only in even calendar years ($2026, 2028, 2030\dots$).
- **Triennial (`Üç Yılda Bir Devremülk`):** Owner holds a `1/156` share mapped to Cycle `A` ($2025, 2028, 2031$), Cycle `B` ($2026, 2029, 2032$), or Cycle `C` ($2027, 2030, 2033$).
- **Biennial/Triennial Billing & Points Allocation Modes:**
  - *Mode 1 — Usage-Year Full Billing (`Kullanım Yılında Tam Aidat`):* Owner is billed $100\%$ of the annual *Yıldat* only in their active usage year (plus optional small annual Club membership fee in off-years).
  - *Mode 2 — Annualized 50% Billing (`Her Yıl %50 Aidat / Puan`):* Owner pays $50\%$ of the annual *Yıldat* every year and receives $50\%$ of the annual ClubPoints every year, which they can auto-bank from their off-year into their usage year at zero banking fee.

---

### 2.2 Points-Based Vacation Club Overlay & Valuation Grid

Drawing from **Hilton Grand Vacations (HGV ClubPoints)**, **Marriott Vacation Club (Abound Club Points)**, and **Disney Vacation Club (DVC Vacation Points)**, Panoptesh implements a **Dual-Ledger Deeded + Points Architecture**. Every owner retains their underlying legal Turkish title deed share (`Tapu Hissesi`), while opting into the **Narven Vacation Club Overlay**.

#### 2.2.1 Annual Points Conversion Formula & Seasonal Unit Chart
Each physical unit type $u$, view/location category $v$, and season band $s$ has an established **Weekly Points Value** $P_{\text{week}}(u, v, s)$, broken down across the 7 nights of the week into daily weights $w_d$ (where $\sum_{d=1}^{7} w_d = 1.00$):

$$\text{Midweek Nights (Mon, Tue, Wed, Thu)} = 10\% \text{ of Weekly Points per night } (4 \times 10\% = 40\%)$$

$$\text{Weekend Nights (Fri, Sat)} = 20\% \text{ of Weekly Points per night } (2 \times 20\% = 40\%)$$

$$\text{Sunday Night (Sun)} = 20\% \text{ of Weekly Points per night } (1 \times 20\% = 20\%)$$

**Sample Narven ClubPoints Valuation Matrix (Base Currency: `Narven ClubPoints`):**

| Unit Type (`Ünite Tipi`) | Max Occ | Season Band (`Sezon`) | Mon–Thu (Per Night) | Fri–Sun (Per Night) | Full 7-Night Week Total |
| :--- | :---: | :--- | :---: | :---: | :---: |
| **1+0 Studio Thermal** | 2 | Blue (`Mavi`) | 350 pts | 700 pts | **3,500 pts** |
| **1+0 Studio Thermal** | 2 | White (`Beyaz`) | 500 pts | 1,000 pts | **5,000 pts** |
| **1+0 Studio Thermal** | 2 | Red (`Kırmızı`) | 700 pts | 1,400 pts | **7,000 pts** |
| **1+0 Studio Thermal** | 2 | Super-Red (`Sömestr/Bayram`) | 900 pts | 1,800 pts | **9,000 pts** |
| **1+1 Residence Suite** | 4 | Blue (`Mavi`) | 500 pts | 1,000 pts | **5,000 pts** |
| **1+1 Residence Suite** | 4 | White (`Beyaz`) | 750 pts | 1,500 pts | **7,500 pts** |
| **1+1 Residence Suite** | 4 | Red (`Kırmızı`) | 1,000 pts | 2,000 pts | **10,000 pts** |
| **1+1 Residence Suite** | 4 | Super-Red (`Sömestr/Bayram`) | 1,300 pts | 2,600 pts | **13,000 pts** |
| **2+1 Family Suite (Lock-Off Eligible)** | 6 | Blue (`Mavi`) | 750 pts | 1,500 pts | **7,500 pts** |
| **2+1 Family Suite (Lock-Off Eligible)** | 6 | White (`Beyaz`) | 1,100 pts | 2,200 pts | **11,000 pts** |
| **2+1 Family Suite (Lock-Off Eligible)** | 6 | Red (`Kırmızı`) | 1,500 pts | 3,000 pts | **15,000 pts** |
| **2+1 Family Suite (Lock-Off Eligible)** | 6 | Super-Red (`Sömestr/Bayram`) | 2,000 pts | 4,000 pts | **20,000 pts** |
| **3+1 Dublex Thermal Villa (Forest View)** | 8 | Blue (`Mavi`) | 1,100 pts | 2,200 pts | **11,000 pts** |
| **3+1 Dublex Thermal Villa (Forest View)** | 8 | White (`Beyaz`) | 1,600 pts | 3,200 pts | **16,000 pts** |
| **3+1 Dublex Thermal Villa (Forest View)** | 8 | Red (`Kırmızı`) | 2,200 pts | 4,400 pts | **22,000 pts** |
| **3+1 Dublex Thermal Villa (Forest View)** | 8 | Super-Red (`Sömestr/Bayram`) | 3,000 pts | 6,000 pts | **30,000 pts** |
| **4+1 VIP Private Pool Villa** | 10 | Red / Super-Red | 4,000 pts | 8,000 pts | **40,000 pts** |

#### 2.2.2 Skim-Free Equilibrium Invariant (`Toplam Puan Dengesi Kuralı`)
Following Disney Vacation Club (DVC) statutory trust rules, the total points chart across all 52 weeks of a physical unit must remain **mathematically invariant** unless balanced:
- If management increases points required for Friday/Saturday nights or shifts a week due to religious holidays, it must correspondingly decrease points on other nights/weeks so that $\sum_{w=1}^{52} P_{\text{week}}(u, w)$ remains constant, ensuring a deeded owner of a `1/52` share is never diluted out of affording a 7-night stay in their owned season band.

#### 2.2.3 Booking Window Hierarchy (`Rezervasyon Öncelik Pencereleri`)
1. **Auto-Confirmed Fixed Deeded Home Week (`Sabit Dönem Otomatik Blokaj` — 365+ Days Out):**
   - For fixed-week owners who have *not* elected to convert their upcoming year into ClubPoints, the system automatically creates a `HOME_WEEK_RESERVED` block 365 days prior to check-in.
   - To release their fixed week into the Points Pool for year $Y$, the owner must execute a **"Convert Home Week to Points" (`Dönemi Puana Çevir`)** action at least **9 months (270 days)** prior to their deeded check-in date.
2. **Home Priority Window (`Ev Sahibi Öncelik Penceresi` — 12 Months to 9 Months Before Check-In):**
   - Floating-week owners and Points owners booking within their deeded unit type and season band can reserve full 7-night stays starting at 365 days out at 09:00 TRT.
3. **Club All-Access Window (`Kulüp Genel Rezervasyon Penceresi` — 9 Months to Check-In):**
   - At 270 days prior to check-in, all unreserved Home Week inventory merges into the **Central Club Inventory Pool**. Any Club member can spend ClubPoints to book any unit size (`1+0` up to `4+1`), any season, and any duration (`1 to 21 nights`), subject to split-week rules.
4. **Short-Notice Open Season / Bonus Time Window (`Son Dakika Nakit Fırsat Penceresi` — 30 Days to Check-In):**
   - Starting 30 days prior to arrival (45 days for Gold/Platinum VIP tiers), unsold Club inventory becomes bookable by owners for **discounted cash rates** without burning ClubPoints.

---

### 2.3 Split-Week Stays & Lock-Off Unit Splitting

#### 2.3.1 Split-Week Mechanics (`Bölünmüş Hafta Konaklama`)
Instead of consuming all 7 nights consecutively, an owner (either via Points or via a Split-Eligible Floating/Fixed Week contract) can split their 7-night entitlement into two separate stays:
- **Segment A — Midweek Stay (`Hafta İçi Konaklama`):** 4 Nights (Monday Check-In 15:00 $\rightarrow$ Friday Check-Out 11:00) = $40\%$ of weekly points.
- **Segment B — Weekend Stay (`Hafta Sonu Konaklama`):** 3 Nights (Friday Check-In 15:00 $\rightarrow$ Monday Check-Out 11:00) = $60\%$ of weekly points.
- **Orphan Night Prevention Rule (`Yetim Gece Engelleme Algoritması`):**
  - The reservation engine prohibits any booking that leaves a single isolated 1-night gap (`Orphan Night`) between two existing reservations in the same unit unless that 1 night is the only remaining night in the calendar gap.
  - Weekend minimum stay requirement: Any reservation touching a Friday or Saturday night during Red/Super-Red season requires a minimum 2-night or 3-night stay until the 14-day short-notice window opens.

#### 2.3.2 Split-Week Additional Turnover Housekeeping Fee (`Ek Temizlik ve Çamaşır Ücreti`)
- **Economic Rationale:** The annual maintenance fee (*Yıldat*) includes the cost of **one (1)** full departure deep-clean and linen change per 7-night interval. When an owner splits a 7-night week into a 4-night stay and a 3-night stay, Housekeeping must perform **two (2)** full departure turn-overs (stripping beds, sanitizing thermal jacuzzis/hammams, replacing bathrobes and towels).
- **Automated Fee Matrix & Housekeeping Token Model:**
  - Every `7,500–40,000` annual points allotment (or 1 deeded week) grants **1 Complimentary Housekeeping Token (`Ücretsiz Temizlik Hakkı`)** per use year.
  - The first reservation booked in the Use Year consumes the free Housekeeping Token ($0\text{ TRY}$ departure cleaning fee).
  - The second (and any subsequent) split reservation in the same Use Year automatically triggers a mandatory **Split-Stay Turnover Fee (`Bölünmüş Dönem Ek Temizlik Ücreti`)** scaled by unit size:
    - `1+0 Studio`: $1,250\text{ TRY}$
    - `1+1 Suite`: $1,750\text{ TRY}$
    - `2+1 Family Suite`: $2,400\text{ TRY}$
    - `3+1 Thermal Villa`: $3,200\text{ TRY}$
    - `4+1 VIP Pool Villa`: $4,500\text{ TRY}$
  - *VIP Override:* Gold tier owners receive 1 extra free housekeeping token per year; Platinum tier owners receive unlimited split-stay housekeeping tokens.

#### 2.3.3 Lock-Off Unit Splitting (`Bağlantılı Ünite / Lock-Off Bölme`)
Physical `2+1 Lock-Off Suites` consist of a Master `1+1 Residence` (full kitchen, living room, thermal bath, main entrance door `104-A`) connected via a dual-deadbolt soundproof interior door to a `1+0 Studio` (kitchenette, thermal tub, independent corridor entrance door `104-B`).
- **Owner Split Options:**
  1. **Occupy Full `2+1` (`104-AB`):** 7 nights in full unit ($15,000\text{ pts}$).
  2. **Occupy `1+1` (`104-A`) + Deposit `1+0` (`104-B`) to RCI/Rental Pool:** Owner stays in the `1+1` ($9,000\text{ pts}$) and deposits the `1+0` ($6,000\text{ pts}$) for an external exchange or second week of vacation!
  3. **Two Sequential Weeks:** Owner stays 1 full week in the `1+1` in July and 1 full week in the `1+0` in November using a single annual `2+1` deeded ownership.
- **PMS Parent-Child Inventory Locking (`Ana-Alt Oda Kilit Mekanizması`):**
  - Booking `104-AB` immediately places an `INVENTORY_COMPONENT_LOCK` on both `104-A` and `104-B`.
  - Booking either `104-A` or `104-B` immediately locks `104-AB` from being sold as a whole unit for overlapping dates, and prompts Housekeeping at check-in to verify the connecting interior doors are double-locked (`INTERIOR_DOOR_LOCKED_VERIFIED = TRUE`).

---

### 2.4 Banking, Borrowing & Points Rescue Workflows

#### 2.4.1 Points Buckets & Strict Consumption Priority Order (`FIFO Puan Harcama Sırası`)
Every Club member's point ledger is partitioned into discrete **Point Buckets** per Use Year (`Kullanım Yılı`). When making a reservation, the deduction engine automatically consumes points in strict expiring-first order:
1. **`RESCUED_POINTS` (`Kurtarılmış / Uzatılmış Puanlar`):** Points rescued from prior year expiration (strictly restricted to booking within 60 days of check-in).
2. **`HOLDING_ACCOUNT_POINTS` (`Askıdaki İptal Puanları`):** Points returned from a late reservation cancellation (<30 days before check-in).
3. **`BANKED_POINTS` (`Geçen Yıldan Devreden Puanlar`):** Points banked from Use Year $Y-1$ into Use Year $Y$ (cannot be banked a second time).
4. **`BORROWED_POINTS` (`Gelecek Yıldan Çekilen Puanlar`):** Points already pulled from Use Year $Y+1$ into Use Year $Y$ (locked in Year $Y$).
5. **`CURRENT_YEAR_POINTS` (`Cari Yıl Puanları`):** Standard annual allocation for Use Year $Y$.

#### 2.4.2 Banking (`Puan Erteleme / Gelecek Yıla Aktarma`) Rules & Deadlines
To prevent all owners from dumping unused points in December when no calendar weeks remain to absorb them, Panoptesh enforces a **Tiered Banking Cutoff Schedule** (modeled on DVC/HGV):

| Window Before End of Use Year | Max % of Annual Allotment Bankable | Banking Fee (Standard / Silver / Gold / Platinum) |
| :--- | :---: | :--- |
| **12 to 4 Months Before Year-End** (e.g., Jan 1 – Aug 31) | **100%** of Annual Points | $1,500\text{ TRY}$ / $1,000\text{ TRY}$ / $500\text{ TRY}$ / **Free** |
| **4 to 2 Months Before Year-End** (e.g., Sep 1 – Oct 31) | **50%** of Annual Points | $2,250\text{ TRY}$ / $1,500\text{ TRY}$ / $750\text{ TRY}$ / **Free** |
| **Last 60 Days of Use Year** (e.g., Nov 1 – Dec 31) | **0% (Standard Banking Closed)** — Must use *Points Rescue* or RCI Deposit | N/A |

- **Irreversibility Rule:** Once points are banked from Year $Y$ into Year $Y+1$, the transaction is **final and irreversible**. Banked points expire strictly at the end of Year $Y+1$ unless converted into an external RCI/II deposit before deadline.

#### 2.4.3 Borrowing (`Gelecek Yıldan Puan Çekme`) & Prepaid *Yıldat* Gate
An owner booking a stay in Use Year $Y$ who lacks sufficient current-year points can borrow up to $100\%$ of their Use Year $Y+1$ point allotment, subject to a strict financial gate:
- **Mandatory Prepaid *Yıldat* Gate (`Gelecek Yıl Aidat Ön Ödeme Şartı`):**
  - Because future Year $Y+1$ budgets may not yet be ratified by the HOA General Assembly, the system calculates an **Estimated Advance Maintenance Fee (`Tahmini Gelecek Yıl Yıldat Avansı`)**:
    $$\text{Advance Deposit}_{Y+1} = \text{Yıldat}_{Y} \times \left(1 + \text{Expected TÜFE Escalation Rate}\right) \times \left(\frac{\text{Points Borrowed}}{\text{Total Annual Points}_{Y+1}}\right)$$
  - The owner must pay this advance deposit (minimum $100\%$ of the borrowed points' pro-rata *Yıldat*) via credit card/EFT before the borrowed points are minted into Year $Y$.
  - Once the actual Year $Y+1$ *İşletme Projesi* budget is approved by the General Assembly, the advance payment is credited against the owner's Year $Y+1$ *Yıldat* invoice, billing only the positive or negative reconciliation delta (`Mahsuplaşma Farkı`).
- **Cancellation of a Reservation Funded by Borrowed Points:** If the owner later cancels the Year $Y$ reservation, the borrowed points **remain in Use Year $Y$** and cannot return to Year $Y+1$.

#### 2.4.4 Points Expiry & Rescue (`Süresi Dolan Puanları Kurtarma`) Workflow
When an owner reaches the final 60 days of Use Year $Y$ (after the normal Banking deadline has passed) with unspent `CURRENT_YEAR_POINTS` or `BANKED_POINTS`:
- Automated multi-channel alerts (SMS, Email, Mobile Push) trigger at **T-90, T-60, T-30, and T-7 days** before Use Year expiration.
- **Rescue Option 1 — Paid Points Rescue Extension (`Ücretli Puan Kurtarma`):**
  - Owner pays a Rescue Fee of **$0.35\text{ TRY}$ per point** (minimum $2,500\text{ TRY}$) before Dec 31.
  - Points move into the `RESCUED_POINTS` bucket in Year $Y+1$, valid for 6 months (until June 30 of $Y+1$), restricted to booking within a 45-day short-notice window.
- **Rescue Option 2 — RCI / 7Across Late Spacebank Deposit:**
  - Owner transfers expiring ClubPoints into their RCI Points/Weeks account (extends validity by 24 months inside RCI for an administrative transfer fee).
- **Rescue Option 3 — Thermal Spa / F&B / Resort Credit Conversion (`Tesis İçi Harcama Kredisine Dönüştürme`):**
  - Owner converts expiring points into `Narven Resort Wallet Credit` (usable for Thermal Spa massages, A La Carte restaurants, or market purchases) at a conservative conversion rate so HOA room inventory is not impacted.

---

### 2.5 Short-Notice "Bonus Time / Open Season" & Guest Certificates

#### 2.5.1 Open Season / Bonus Time Cash Rates (`Açık Sezon İndirimli Malik Konaklaması`)
Modeled directly on **HGV Open Season** and **RDP Bonus Time**:
- **Window:** Opens **30 days** prior to check-in (45 days for Gold/Platinum owners).
- **Minimum Stay:** 2 nights.
- **Pricing Formula:**
  - Instead of paying transient OTA rack rates (e.g., Booking.com / ETS Tur rate of $8,500\text{ TRY/night}$), owners pay a **Member Open Season Rate** pegged either to:
    1. **1.4x Pro-Rata Daily *Yıldat* + Turnover Fee** (for off-peak Blue/White seasons), OR
    2. **45% to 55% Discount off BAR (Best Available Rate)** (for Red season).
- **Strict Rules:**
  - Open Season bookings are **non-refundable and non-changeable** once booked (100% cash prepayment at booking).
  - **Owner Must Occupy (`Bizzat Konaklama Şartı`):** Guest Certificates are strictly prohibited on Open Season cash bookings to prevent owners from arbitraging discounted rooms onto Airbnb/Sahibinden.

#### 2.5.2 Guest Certificates (`Misafir Sertifikası`) & Anti-Commercial Enforcement
Under **KMK Madde 59**, deeded owners have the statutory right to let third parties use their deeded period unless restricted by club rules on non-deeded points/bonus stays. Panoptesh separates **Deeded Home Week Guest Usage** from **Club Points / Exchange Guest Usage**:
- **Workflow (`Misafir Sertifikası Düzenleme`):**
  1. Owner selects an existing confirmed reservation in the Owner Portal or Mobile App and clicks **"Assign Guest (`Misafir Tanımla`)"**.
  2. Owner enters Primary Guest's Full Name, T.C. Kimlik / Passport Number, Mobile Phone, Email, and accompanying family members.
  3. **Quota & Fee Calculation:**
     - **Deeded Fixed Home Week:** First 2 Guest Certificates per year are **Free** (statutory courtesy); subsequent changes within 14 days of arrival incur an administrative modification fee ($500\text{ TRY}$).
     - **Club Points / Split-Week Stays:** Standard owners receive **1 Free Guest Certificate** per year; additional Guest Certificates cost **$1,500\text{ TRY}$** each, up to an annual cap of **4 Guest Certificates per contract**.
  4. **Digital Voucher & Security QR Generation:**
     - System generates a barcoded PDF/Apple Wallet **Narven Guest Certificate (`Misafir Giriş Belgesi`)** and sends an SMS link to the guest for Pre-Check-In KBS ID verification and vehicle license plate (`Plaka Tanıma Sistemi - PTS`) registration at the main resort gate.
  5. **Front Desk Check-In Enforcement:**
     - If a third party arrives at Reception without the owner present and without an active Guest Certificate on the reservation, the PMS blocks check-in (`CHECKIN_BLOCKED_NO_GUEST_CERT`) and sends an instant push/SMS OTP approval request to the registered owner to authorize the guest and pay any applicable certificate fee.

---

## Section 3: External Exchange Networks (RCI, Interval International, 7Across) & Direct Exchange

### 3.1 External Exchange Architecture & Spacebanking Verification Gate

Narven Termal Kasaba connects to global exchange clearinghouses—primarily **RCI (Resort Condominiums International — Weeks & Points)**, **Interval International (II)**, and **7Across (formerly DAE)**—allowing Bolu owners to swap their week for resorts in over 100 countries, while bringing high-spending international and domestic exchange guests into Narven.

```mermaid
sequenceDiagram
    participant Owner as Timeshare Owner (Portal/App)
    participant Panoptesh as Panoptesh Exchange Gate Engine
    participant Accounting as HOA Yıldat & Senet Ledger
    participant RCI as RCI / II / 7Across API (B2B)
    participant PMS as Panoptesh Front Office PMS

    Owner->>Panoptesh: Request Spacebank Deposit (Contract #10492, Year 2027 Week 30)
    Panoptesh->>Accounting: Check 4-Point Financial & Legal Clearance
    Accounting-->>Panoptesh: 1. Year 2027 Yıldat Paid? (YES)<br/>2. Overdue Senet/Mortgage? (NO)<br/>3. Existing Reservation/Lock? (NO)<br/>4. Legal Lien/İcra? (NO)
    Panoptesh->>PMS: Place Inventory Hold (Status: SPACEBANK_DEPOSITED_RCI)
    Panoptesh->>RCI: Transmit Deposit Payload (ResortID, UnitType, Week 30, CheckInDate, MemberRCI_ID)
    RCI-->>Panoptesh: Confirm Deposit + Return Assigned TPU (e.g., 32 Trading Power Units)
    Panoptesh->>Owner: Update Portal with RCI Deposit Confirmation & 32 TPU Balance
    Note over RCI,PMS: Later: Inbound RCI Guest Books Week 30 at Narven
    RCI->>Panoptesh: Inbound Exchange Manifest Webhook / Batch XML (Guest Name, RCI Cert #)
    Panoptesh->>PMS: Auto-Create Reservation Mapped to Spacebanked Inventory + Attach Utility/Energy Fee Folio
```

#### 3.1.1 The 5-Point Spacebanking Verification Gate (`RCI/II Depozito Onay Kalkanı`)
When an owner initiates a deposit of their week into RCI, Interval International, or 7Across (either via the Owner Portal or requested through RCI's call center via B2B verification feed), Panoptesh executes an automated **5-Point Validation Gate** before releasing the week:
1. **Maintenance Fee Clearance (`Yıldat Ödeme Kontrolü`):** The annual maintenance fee (*Yıldat*) for the specific usage year being deposited **must be 100% paid in full**. If depositing a future year (e.g., depositing 2028 week in 2026), the owner must pay an **Estimated Advance *Yıldat*** just like Points Borrowing.
2. **Mortgage / *Senet* Delinquency Check (`Vadesi Geçmiş Senet Kontrolü`):** Owner must have zero overdue promissory notes (*vadesi geçmiş protestolu/gecikmiş senet*) > 15 days past due.
3. **Unencumbered Usage Right Check:** The interval must not already be converted to ClubPoints, split, rented in the Rental Pool, or listed on the Secondary Resale Marketplace.
4. **Deposit Lead-Time Window Check:** Must be deposited at least **14 days prior to check-in** (and >= 270 days prior for 100% RCI Trading Power).
5. **Active External Membership Check:** Validates that the owner's `RCI_SUBSCRIBER_ID` or `II_MEMBER_NUMBER` is active and not expired.

---

### 3.2 Trading Power (RCI TPU) & Travel Demand Index (II TDI) Valuation Engine

#### 3.2.1 RCI Weeks Trading Power Units (TPU) Sliding-Scale Mechanics
In RCI Weeks, every deposited week is assigned **Deposit Trading Power (`Depozito Takas Gücü - TPU`)** on a scale typically ranging from `5 TPU` to `60 TPU` based on:
1. **Base Week Demand & Seasonality:** Summer July/August, Winter Semester Break, and Bayram weeks carry maximum base TPU (`35–52 TPU`), whereas November/March mid-season weeks carry `14–22 TPU`.
2. **Unit Size & Private Thermal Amenities:** A `3+1 Thermal Villa` carries higher TPU than a `1+0 Studio`.
3. **Resort Crown Rating:** RCI Gold Crown / Silver Crown status and guest comment-card housekeeping/hospitality scores.
4. **RCI Time-of-Deposit Sliding Scale (`Erken Yatırma Çarpanı`):**
   Panoptesh displays an interactive **TPU Retention Countdown Bar** in the Owner Portal so owners see exactly how much trading power they lose by waiting to deposit:

| Days Prior to Check-In Date | % of Maximum Deposit Trading Power Retained | Operational Status |
| :--- | :---: | :--- |
| **730 Days to 271 Days (24 Mo – 9 Mo Out)** | **100%** of Base TPU | Optimal Early Deposit Window (Automated reminder sent at T-300 days) |
| **270 Days to 181 Days (9 Mo – 6 Mo Out)** | **95%** of Base TPU | Minor Late Deduction |
| **180 Days to 91 Days (6 Mo – 3 Mo Out)** | **90%** of Base TPU | Moderate Late Deduction |
| **90 Days to 31 Days (3 Mo – 1 Mo Out)** | **80%** of Base TPU | Late Deposit Penalty |
| **30 Days to 15 Days** | **60%** of Base TPU | Distressed Short-Notice Deposit |
| **14 Days or Less** | **45%** of Base TPU (or Blocked by Resort) | Emergency Deposit Only |

- **TPU Back-Loading (Viewpoint-Style Integration):** When RCI returns the confirmed deposit webhook, Panoptesh stores `assigned_tpu`, `deposit_credit_remaining`, and `deposit_expiration_date` directly inside the Owner Profile so Front Desk and Owner Relations agents can advise the owner on combined deposits (`TPU Birleştirme`) and exchange power.

#### 3.2.2 Interval International (II) Travel Demand Index (TDI) & Request-First vs Deposit-First
Unlike RCI's pure Deposit-First model, Interval International supports two distinct workflows in Panoptesh:
- **Deposit-First (`Önce Yatır Sonra Ara`):** Inventory immediately transfers to II (`STATUS = SPACEBANK_DEPOSITED_II`), and the owner receives a 2-year replacement certificate.
- **Request-First (`Önce Talep Et Eşleşince Yatır`):**
  - The owner places an ongoing exchange search request with II *without* surrendering their Narven week yet.
  - Panoptesh places a **Soft Exchange Hold (`STATUS = II_REQUEST_FIRST_SOFT_HOLD`)** on the owner's Narven week.
  - If II finds a match 90+ days before check-in, II calls the Panoptesh API to convert the Soft Hold into a Hard Deposit (`SPACEBANK_DEPOSITED_II`). If no match is found by the cutoff date, the Soft Hold automatically releases and the owner retains their Narven stay.

#### 3.2.3 Bulk Spacebanking (`Toplu Envanter Depozitosu`)
For floating weeks or Developer/HOA-owned inventory, Resort Management can execute a **Bulk Spacebank Allocation** 12–18 months in advance:
- Management selects 50 floating intervals across specific week numbers and pushes them to RCI/II in bulk.
- When individual floating-week owners later request to deposit their week into RCI, Panoptesh automatically **assigns the owner to one of the pre-deposited Bulk Bank slots**, giving the owner 100% early-deposit TPU even if the owner requested the deposit at 6 months out!

---

### 3.3 Inbound Exchange Guest Manifest & On-Site Fee Collection

#### 3.3.1 Automated Inbound Exchange Manifest Import (`Gelen Değişim Misafiri Aktarımı`)
- Panoptesh polls and receives webhook feeds from RCI, II, and 7Across every 15 minutes (plus supports manual CSV/XML manifest upload for offline partner clubs).
- For every inbound confirmation, Panoptesh:
  1. Matches the inbound confirmation against the underlying `spacebank_deposit_id` (ensuring 1-to-1 inventory reconciliation so an RCI guest never overbooks owner inventory).
  2. Creates or updates a Guest Profile tagged as `GUEST_TYPE = INBOUND_EXCHANGE_RCI / II / 7ACROSS`.
  3. Sends an automated bilingual (TR/EN/DE/RU) **Pre-Arrival Welcome & Resort Rules Packet** with thermal pool dress-code/health rules and online check-in link.
  4. **VIP Sales Lead Flagging:** Flags qualified inbound exchange guests (who already own a timeshare at another resort and understand vacation ownership!) as high-converting **In-House Exchange Tour Leads** for the Sales Desk.

#### 3.3.2 Inbound Exchange Guest Utility, Energy & Thermal Resort Fee Collection
- While a Narven owner's annual *Yıldat* covers base HOA common expenses, inbound RCI/II exchange guests often have separate resort fee structures disclosed in the RCI Resort Directory (`Mandatory Fees Charged at Resort`):
  - **Mandatory Thermal Energy & Utility Surcharge (`Zorunlu Termal Enerji ve Kullanım Bedeli`):** Automatically posted to Folio Window 1 of the inbound exchange guest upon reservation creation (or linked to check-in/check-out sub-meter readings).
  - **Housekeeping / Split-Stay Fee:** Automatically posted if the inbound exchange is a RCI Points <7-night stay.
  - **Security Deposit Pre-Authorization (`Hasar ve Ekstra Provizyonu`):** Enforced at Front Desk check-in via POS credit card pre-authorization before room keys are encoded.

---

### 3.4 Internal Member-to-Member Direct Swap Engine (`Kulüp İçi Doğrudan Dönem Takas Pazarı`)

Why should two Narven owners pay RCI $299\text{ USD}$ in exchange fees each ($598\text{ USD}$ total) when Owner A (who owns Week 28 in July) simply wants to swap with Owner B (who owns Week 6 in February)? Panoptesh includes a native **Internal Direct Swap Bulletin Board & Matching Engine**:

1. **Swap Request Posting (`Takas İlanı Oluşturma`):**
   - Owner A selects their upcoming confirmed week (`2027 Week 28, 2+1 Suite, Red Season`) and posts a Swap Request specifying desired target criteria:
     - *Desired Weeks:* Weeks 3, 4, 5, or 6 (January–February)
     - *Acceptable Unit Types:* `2+1 Suite` or `3+1 Villa` (with optional points/cash top-up if upgrading unit size)
     - *Swap Mode:* **Instant Auto-Match (`Otomatik Eşleşme`)** or **Offer & Approval (`Teklif Usulü`)**.
2. **Double-Coincidence & Triangular Matching Algorithm (`İkili ve Üçlü Takas Eşleştirme Motoru`):**
   - **Direct 2-Way Match ($A \leftrightarrow B$):** Owner A wants Week 6 and offers Week 28; Owner B owns Week 6 and wants Week 28.
   - **Triangular 3-Way Match ($A \rightarrow B \rightarrow C \rightarrow A$):** When direct 2-way matches don't exist, Panoptesh runs a daily directed-graph cycle detection algorithm (depth $\le 3$):
     - Owner A gives Week 28 to Owner B;
     - Owner B gives Week 6 to Owner C;
     - Owner C gives Week 34 to Owner A!
3. **Escrow Execution & Internal Swap Fee (`Takas Kesinleştirme`):**
   - Both/all parties must have **100% paid *Yıldat*** for the swapped year.
   - Upon mutual digital confirmation (via OTP), Panoptesh atomically swaps the `occupant_owner_id` on the reservations (leaving the underlying title deeds untouched—only the *single-year usage right* is swapped) and charges a modest **Internal Club Swap Fee** (e.g., $1,200\text{ TRY}$ per party—85% cheaper than external exchange networks, while generating 100% high-margin fee revenue for Narven!).
   - If swapping across unequal Season Bands or Unit Sizes (e.g., White Season `1+1` swapping into Red Season `2+1`), the system calculates the **ClubPoints Delta** and requires the upgrading owner to transfer the exact point difference (or pay the official per-point cash equalization tariff) as part of the atomic transaction.

---

## Section 4: Secondary Resale Marketplace, Title Deed Transfer (*İkinci El Devir*), Inheritance (*Miras İntikali*) & Right of First Refusal (*Önalım / Şufa Hakkı*)

### 4.1 Architectural Rationale & Why Official Resale Control Is Critical

In both the US/European timeshare industry and the Turkish *devremülk* sector (Bolu, Yalova, Kızılcahamam, Afyon, Bodrum), an unmanaged secondary market causes three severe pathologies:
1. **External Resale Scams (`İkinci El Dolandırıcılığı`):** Unscrupulous third-party brokers call elderly timeshare owners claiming *"We found a foreign/Arab buyer who will buy your week for $25,000, just send us 35,000 TRY upfront appraisal/notary fee."* When the owner is defrauded, they blame the resort brand.
2. **Price Floor Collapse & Sales Floor Cannibalization:** Owners listing distressed weeks on unregulated classified sites (*Sahibinden.com*, Facebook groups) at 30% of developer retail price undercut the resort's active front-line sales gallery.
3. **Uncollected HOA Arrears on Title Transfers (`Borçlu Tapu Devri Riski`):** Under Turkish land registry (*Tapu Sicil Müdürlüğü*) practice, a deeded fractional share (`Müşterek Mülkiyet Payı + Devremülk İrtifakı`) can theoretically be transferred at the Tapu office between Seller and Buyer without the Land Registry officer checking the resort's internal HOA *Yıldat* ledger—leaving the resort chasing the former owner or litigating joint liability with the new owner.

Panoptesh solves all three problems via a **Resort-Controlled Secondary Resale Marketplace, Automated *Borcu Yoktur* Clearance Gate, Right of First Refusal (ROFR) Engine, and Statutory Inheritance (*Veraset*) Workflow**.

---

### 4.2 Official Resort-Managed Secondary Resale Marketplace (`Resmi İkinci El Devremülk Pazaryeri`)

```mermaid
flowchart LR
    A["Seller Owner<br/>(Portal Resale Request)"] --> B["Pre-Listing Gate<br/>1. 14-Day Rescission Passed<br/>2. Mortgage Paid or Assumable<br/>3. Min Price Floor Check"]
    B --> C["Verified Listing Board<br/>(Narven Resmi 2. El Pazarı)"]
    C --> D["Buyer Offer & Escrow Deposit<br/>(10% Earnest Money in Escrow)"]
    D --> E["ROFR Timer (15/30 Days)<br/>Resort Management Evaluates<br/>Önalım / Buyback Option"]
    E -->|Exercise ROFR| F["Resort Buys Back Inventory<br/>at Matched Contract Price"]
    E -->|Waive ROFR| G["Borcu Yoktur Clearance Gate<br/>+ Tapu Appointment & Transfer"]
    G --> H["New Owner Onboarding<br/>+ Old Owner Archive"]
```

#### 4.2.1 Listing Creation & Price Floor Rules (`İlan Oluşturma ve Taban Fiyat Koruması`)
- **Eligibility Check:**
  - Owner can list their deeded interval (`Sabit` or `Esnek Dönem`) inside the Official Narven Owner Portal.
  - **Minimum Price Floor (`Taban Fiyat Kuralı`):** While owners are legally free to set their asking price, listings published on the *Official Resort-Endorsed Marketplace* must respect the **Board-Approved Minimum Valuation Guidance** (e.g., $\ge 65\%$ of current Developer List Price for that Unit Type & Season Band) so the official board never displays fire-sale prices that damage collective property values.
  - **Verified Badge (`Resmi Doğrulanmış İlan`):** Every listing displays a cryptographic verification badge confirming:
    - Exact `Ada / Parsel / Blok / Bağımsız Bölüm / Dönem / Hisse Pay-Payda`
    - Current Year Usage Status (`2026 Usage Available` vs `2026 Already Used/Banked — First Usage in 2027`)
    - Annual *Yıldat* Amount & Current Zero-Debt Status
    - ClubPoints Eligibility (note on whether VIP tier status transfers or resets on secondary resale—following HGV/MVC/DVC practice where **deeded base points transfer, but Developer VIP Elite status resets unless transferred to a 1st-degree blood relative or re-qualified via Resort Certified Resale Fee**).

#### 4.2.2 Anti-Scam Owner Protection Alert System (`Dolandırıcılık Önleme Kalkanı`)
- Prominent banner in Owner Portal and automated annual SMS warning: *"Narven never requests upfront appraisal, insurance, or foreign-buyer tax fees to sell your devremülk. All official secondary sales occur exclusively through the Narven Devir Merkezi."*
- **Broker Authorization Registry:** Any external real estate agent requesting a *Borcu Yoktur* letter on behalf of an owner must upload a verifiable **e-Devlet Emlak Yetki Belgesi** and notarized/OTP-verified owner authorization.

---

### 4.3 Contract & Title Deed Transfer Workflow (`İkinci El Tapu ve Sözleşme Devir Süreci`)

#### Step 1: Automated *Borcu Yoktur* (No-Debt Clearance Certificate) Gate
Before a transfer file (`Devir Dosyası`) can advance to contract signing or Tapu transfer, the **Panoptesh Clearance Engine** executes a mandatory 7-ledger sweep on the Seller's account:
1. **HOA Operating Maintenance Fee Ledger (`Cari İşletme Aidatı / Yıldat`):** Balance must be $0.00\text{ TRY}$ (including any accrued KMK 5%/month late penalties).
2. **HOA Reserve / Capital Assessment Ledger (`Demirbaş ve Yatırım Avansı`):** All accrued capital installments must be paid.
3. **Sub-Metered Stay Utility Ledger (`Konaklama Elektrik/Su/Isınma Sayaç Borcu`):** Zero unpaid meter balances.
4. **In-House Folio / Resort Wallet Ledger (`Otel İçi Ekstra Harcama Foliosu`):** Zero unpaid spa/restaurant/minibar charges.
5. **Promissory Note / Mortgage Ledger (`Senet ve Vadeli Satış Bakiyesi`):**
   - Must be $0.00\text{ TRY}$, **OR** if the Buyer is executing a formal **Debt Assumption (`Borcun Üstlenilmesi / Devir Protokolü` per TBK m. 195)**, Credit Control must approve the Buyer's creditworthiness (KKB/Findeks score) and issue replacement *Senetler* signed by the Buyer + Guarantor before releasing the Seller's notes.
6. **Future Usage / Spacebank Encumbrance Check (`Gelecek Dönem Kullanım / RCI Blokaj Kontrolü`):**
   - If the Seller has already borrowed next year's points or deposited next year's week into RCI, the system flags `ENCUMBERED_FUTURE_USAGE` and forces an automatic **Usage Proration Adjustment** in the closing settlement statement.
7. **Legal / Execution Lien Check (`Haciz / İhtiyati Tedbir / İcra Dosyası Kontrolü`):** Must have no active legal freeze.

Once all 7 checks pass, Panoptesh generates a **Time-Stamped, QR-Verifiable *Borcu Yoktur ve Devir Uygunluk Belgesi*** valid for **15 calendar days**.

#### Step 2: Right of First Refusal (`Önalım / Şufa Hakkı`) Evaluation Timer
- **Legal Nuance in Turkish Devremülk Law (KMK Madde 63 & TMK Madde 732):**
  - Because Turkish *devremülk* is established as an easement (*devremülk irtifakı*) tied to a co-ownership share (*müşterek mülkiyet payı*) of an independent unit, statutory co-owner pre-emption (*yasal önalım / şufa hakkı* under TMK m. 732) among the 52 co-owners of the same unit would create chaos if any of the other 51 owners sued every time a week was sold.
  - Therefore, best-practice Turkish *Devremülk Sözleşmesi* (recorded in the Tapu *Beyanlar Hanesi* per KMK m. 60–61) **waives individual co-owner statutory şufa claims** among the 52 fractional co-owners, while establishing a **Contractual Right of First Refusal (`Sözleşmesel Önalım Hakkı - ROFR`)** in favor of the Resort Developer / Management Company for Club Membership and Inventory Integrity!
- **Panoptesh ROFR Workflow & Countdown Timer:**
  1. When Seller and Buyer submit a signed Resale Purchase Agreement (`İkinci El Satış Ön Protokolü`) with declared price $P_{\text{resale}}$, Panoptesh starts a **15-Business-Day ROFR Countdown Timer** on the Inventory Director's dashboard.
  2. **Automated ROFR Decision Matrix:**
     - System compares $P_{\text{resale}}$ against the **Current Net Inventory Buyback Threshold** $V_{\text{ROFR}}(u, s)$ (typically $35\%–45\%$ of current retail sales floor price for high-demand Red/Super-Red weeks, or $15\%–25\%$ for Blue weeks).
     - **If $P_{\text{resale}} \le V_{\text{ROFR}}(u, s)$:** System highlights **`RECOMMEND_EXERCISE_ROFR (BUY BACK)`** in green, showing the instant arbitrage margin if bought back at $P_{\text{resale}}$ and resold on the Sales Floor at retail!
     - **If $P_{\text{resale}} > V_{\text{ROFR}}(u, s)$:** System highlights **`RECOMMEND_WAIVE_ROFR`** and generates the **ROFR Waiver Certificate (`Önalım Hakkından Feragat Belgesi`)**.

#### Step 3: *Tapu Harcı*, Administrative Transfer Fee & Settlement Ledger (`Devir Masraf ve Harç Hesaplama`)
Panoptesh calculates and tracks the complete closing settlement sheet between Seller, Buyer, Resort, and Government:
- **Statutory Turkish Title Deed Fee (`Tapu Harcı`):**
  - Current statutory rate: **$4\%$ of declared transfer value** ($2\%$ Seller + $2\%$ Buyer, or $4\%$ Buyer by agreement), assured to be not less than the Municipal Property Tax Value (`Belediye Emlak Vergisi Rayiç Değeri` pro-rated by the `1/52` share).
  - Plus **Tapu Döner Sermaye Harcı** (revolving fund fee per transaction).
- **Resort Administrative Transfer & Club Onboarding Fee (`Sözleşme Devir ve Kulüp Kayıt Bedeli`):**
  - Billed by Resort Management to cover contract re-issuance, smart-card re-encoding, welcome kit, and legal archive registration (configurable, e.g., $7,500\text{ TRY} + \text{KDV}$, or waived if purchased through the Official Resort Resale Desk where the resort earns a $10\%–15\%$ brokerage commission).
- **WebTapu Integration Packet:**
  - Generates the exact step-by-step **WebTapu (`webtapu.tkgm.gov.tr`) Application Guide** for the Seller, pre-filling the exact `Taşınmaz Numarası (TAKBiS ID)`, `Hisse Pay/Payda` (e.g., `1/52` or `7/364`), declared price, and Buyer T.C. Kimlik Number.
  - Once the new *Tapu Senedi* (with QR verification) is uploaded, Panoptesh atomically:
    1. Terminates the Seller's active contract (`STATUS = TRANSFERRED_OUT_RESALE`),
    2. Creates the Buyer's new contract (`STATUS = ACTIVE_SECONDARY_OWNER`) linked to the historical unit/period chain,
    3. Re-assigns all future reservations/points from the effective transfer date.

---

### 4.4 Deceased Owner / Inheritance (*Miras İntikali*) & Co-Heir Representative (*Temsilci Atama*)

In a resort with 20,000+ owners, dozens of owners pass away each year. Under **KMK Madde 58 & 65** and the **Turkish Civil Code (TMK m. 599 & m. 640)**, ownership immediately passes to the legal heirs as **Joint Ownership in Estate (`Elbirliği Mülkiyeti / İştirak Halinde Mülkiyet`)** until partitioned.

```mermaid
flowchart TD
    A["Owner Death Notification<br/>(Vefat Bildirimi)"] --> B["Upload Veraset İlamı<br/>(Notary/Court Certificate of Inheritance)"]
    B --> C["Freeze Individual Points/Sales Modifications<br/>Create Estate Account (Tereke / Miras Ortaklığı)"]
    C --> D{"Heirs' Election Path"}
    D -->|Path 1: Joint Representative| E["Heirs Appoint 1 Common Representative<br/>(Ortak Temsilci Atama - KMK m.31/61)<br/>1 Person Manages Usage, Voting & Yıldat"]
    D -->|Path 2: Sole Heir Transfer| F["Miras Taksim Sözleşmesi / Feragat<br/>1 Heir Takes Full 1/52 Deed Share"]
    D -->|Path 3: Co-Ownership Rotation| G["Convert to Paylı Mülkiyet (e.g., 3 Heirs)<br/>System Rotates Annual Usage Cycle A->B->C<br/>& Splits Yıldat Invoices by Heir Share"]
```

#### 4.4.1 Step-by-Step Inheritance & Co-Heir Management Workflow
1. **Death Notification & Document Verification (`Vefat ve Veraset İlamı Kaydı`):**
   - Legal Department uploads the **Mirasçılık Belgesi / Veraset İlamı** (issued by Notary or *Sulh Hukuk Mahkemesi*).
   - System parses all legal heirs ($H_1, H_2, \dots, H_k$) and their statutory inheritance fractions (e.g., Surviving Spouse $1/4 = 2/8$, Child 1 $3/8$, Child 2 $3/8$).
2. **Joint Liability vs Practical Usage (`Müteselsil Sorumluluk ve Ortak Temsilci`):**
   - **Legal Rule (TMK m. 641 & KMK):** Under *Elbirliği Mülkiyeti*, heirs are **jointly and severally liable (`müteselsilen sorumlu`)** for HOA *Yıldat* debts, and cannot exercise individual rights without unanimous consent or an appointed representative.
   - **Mandatory Common Representative Appointment (`Ortak Temsilci Atama` — KMK Madde 31):**
     - Panoptesh sends an automated digital signature packet to all $k$ heirs requesting them to designate **one (1) Common Representative (`Miras Ortaklığı Temsilcisi`)** among themselves.
     - Once signed by the heirs, only the designated Common Representative can book the week, issue Guest Certificates, or vote the unit's share at the HOA General Assembly.
3. **Co-Heir Usage Rotation & Split Billing Option (`Mirasçılar Arası Yıllık Rotasyon ve Paylı Faturalama`):**
   - If the heirs convert to shared ownership (*Paylı Mülkiyet*) and wish to share the devremülk across years (e.g., 3 siblings inheriting a 1-week Red Season `2+1`), Panoptesh supports a **Co-Heir Multi-Year Rotation Schedule**:
     - Year 2026 assigned to Sibling 1; Year 2027 assigned to Sibling 2; Year 2028 assigned to Sibling 3.
     - Billing can be configured either as **100% Billed to Active Year Occupant Heir** or **Split Pro-Rata ($1/3$ each annually)** while retaining joint legal liability notification on overdue balances.

---

### 4.5 Deedback / Graceful Exit (`İade / Tasfiye`) & Contract Upgrade / Reload (`Üst Tipe Geçiş`)

#### 4.5.1 Contract Upgrade / Trade-In Equity Calculator (`Üst Tipe / Üst Döneme Geçiş Hesaplama Motoru`)
When an existing owner upgrades (e.g., trading in a `1+1 White Season` week purchased 4 years ago to buy a `3+1 Red Season Thermal Villa`), Panoptesh provides an auditable **Upgrade Equity Migration Calculator**:

$$\text{Net Upgrade Payable} = P_{\text{NewRetail}} - \text{ UpgradePromotionalDiscount} - E_{\text{TradeInCredit}} + B_{\text{RemainingOldLoan}} + D_{\text{UnpaidYıldat}}$$

Where the **Trade-In Equity Credit ($E_{\text{TradeInCredit}}$)** is configurable by Sales Management under one of three valuation policies:
1. **Nominal TRY Paid-In Equity Policy (`Ödenen TL Ana Para Mahsubu`):** Credits $100\%$ of principal paid on the original contract.
2. **Inflation / Gold / USD-Indexed Equity Policy (`TÜFE veya Döviz Endeksli Değer Koruma`):** Critical in high-inflation Turkish macroeconomic environments! Because a contract bought in 2020 for $80,000\text{ TRY}$ has appreciated significantly in nominal TRY terms, Panoptesh indexes the original principal paid by a configurable **Loyalty Appreciation Multiplier** (e.g., $75\%$ of the current Developer List Price of the traded-in `1+1 White Season` unit), making the owner feel rewarded for their early investment while requiring a minimum **Net New Cash Injection (`Minimum Ek Nakit Katkı Oranı`, e.g., $\ge 35\%$ of new contract price)** to qualify for the upgrade!
3. **Simultaneous Title Swap (`Eşzamanlı Tapu Takas / İade ve Yeni Tescil`):** The old contract is placed in `UPGRADE_PENDING_SURRENDER` status and returns to Developer Sellable Inventory the moment the deed swap is completed.

#### 4.5.2 Hardship Deedback / Graceful Exit Program (`Zorunlu Hallerde Sözleşme İade / Tasfiye Programı`)
To prevent aging or financially distressed owners from falling into perpetual *İcra* (legal execution) loops that bloat HOA bad-debt provisions:
- **Qualification Criteria:** Owner must have zero mortgage balance ($100\%$ paid deed), $0.00\text{ TRY}$ current *Yıldat* arrears, and documented hardship (e.g., age $>75$ with medical travel inability, severe disability, or estate liquidation).
- **Exit Terms:** Owner signs a Voluntary Deed Surrender Protocol (`Gönüllü Tapu İade / Devir Protokolü`), pays a nominal title transfer & 1-year maintenance buffer fee (or receives a negotiated modest buyback if the week is high-demand Red Season), and transfers the deed cleanly back to the Resort/HOA inventory pool.

---

## Section 5: HOA / Kat Malikleri Genel Kurulu (General Assembly), Voting & Sub-Metered Stay Utilities

### 5.1 Statutory Architecture Under *634 Sayılı Kat Mülkiyeti Kanunu (KMK)*

A mega-scale Turkish devremülk and thermal resort community like Narven operates legally under **634 Sayılı Kat Mülkiyeti Kanunu (KMK)**:
- **Eighth Section (Madde 57–65):** *Devre Mülk Hakkı* (Timeshare Easement & Co-Ownership Rules)
- **Ninth Section (Madde 66–74):** *Toplu Yapılara İlişkin Özel Hükümler* (Multi-Block / Master Community Governance)
- **General Provisions (Madde 20, 27–45):** Maintenance Expense Participation, General Assembly Quorum, Voting Caps, Proxy Limits, and *İşletme Projesi* Enforcement.

#### 5.1.1 Why Standard Apartment HOA Software Fails in Devremülk General Assemblies
In a normal 100-unit residential apartment building, there are 100 owners (`Kat Maliki`). In a 500-unit devremülk resort divided into 52 weekly shares, there are up to **$500 \times 52 = 26,000$ individual fractional title deed owners**!
- Under KMK Madde 31, **each independent unit (`Bağımsız Bölüm`) has one (1) full vote** in the General Assembly (or weight proportional to *Arsa Payı* where applicable), and the 52 co-owners of a single unit (`Paydaşlar`) must either:
  1. Vote via a **Unit/Period Representative (`Bağımsız Bölüm / Dönem Temsilcisi`)**, OR
  2. Cast fractional votes ($1/52$ vote per weekly share) that aggregate at the `Bağımsız Bölüm` and `Blok` level into the **Toplu Yapı Temsilciler Kurulu (Master Assembly of Representatives)** per KMK Madde 69!
- Panoptesh natively models **both** direct fractional *Arsa Payı* voting AND two-tier **Blok / Ünite Temsilcisi $\rightarrow$ Toplu Yapı Temsilciler Kurulu** governance.

---

### 5.2 Statutory KMK General Assembly (*Kat Malikleri / Temsilciler Kurulu*) Management

```mermaid
flowchart TD
    A["T-30 Days: Create General Assembly Session<br/>(Olağan / Olağanüstü Genel Kurul)"] --> B["T-15+ Days: Statutory Call Dispatch (Çağrı Mektubu)<br/>1st Meeting Date + 2nd Meeting Date (≥7 Days Later)<br/>via KEP / PTT İadeli Taahhütlü / İmza Karşılığı"]
    B --> C["Proxy (Vekaletname) Registration & Validation<br/>Enforces KMK Madde 31:<br/>• Max 5% Proxy Cap (>40 Units) or Max 2 (≤40 Units)<br/>• Max 1/3 Self-Ownership Vote Cap"]
    C --> D["1st Meeting Quorum Check (Toplantı Yeter Sayısı)<br/>Requires >50% of Owner Count AND >50% of Arsa Payı"]
    D -->|Quorum Not Met| E["Auto-Generate Erteleme Tutanağı<br/>Convene 2nd Meeting (7–15 Days Later)<br/>Absolute Majority of Attendees Suffices"]
    D -->|Quorum Met| F["Live Digital & Physical Hazirun Cetveli<br/>+ Resolution Voting Engine"]
    E --> F
    F --> G["Digital Karar Defteri + Muhalefet Şerhi Recording<br/>+ İşletme Projesi Notification to Absent Owners"]
```

#### 5.2.1 Notice Dispatch (`Çağrı Mektubu ve Gündem Tebligatı`)
- **Statutory Deadlines (KMK Madde 29):**
  - Must be dispatched at least **15 days prior** to the meeting date, stating the exact Agenda (`Gündem`), Date, Hour, and Location of the **First Meeting (`Birinci Toplantı`)**, AND—in case quorum is not reached—the exact Date, Hour, and Location of the **Second Meeting (`İkinci Toplantı`)**.
  - **Statutory Interval Rule:** The time between the First Meeting and the Second Meeting **cannot be less than 7 days** and cannot exceed 15 days. Panoptesh validates `second_meeting_date - first_meeting_date BETWEEN 7 AND 15 DAYS` at creation.
- **Multi-Channel Proof-of-Delivery Tracking (`Tebligat İspat Takibi`):**
  - Generates merged PDFs with PTT Barcode integration (`PTT İadeli Taahhütlü Posta Listesi`), Registered Electronic Mail (`KEP`), wet-signature hand-delivery manifest (`İmza Karşılığı Elden Tebliğ Listesi`), and informational SMS/Email/App push notifications.

#### 5.2.2 Digital & Physical Proxy (`Vekaletname`) Registration & Statutory KMK Madde 31 Cap Engine
When an owner cannot attend in person and appoints a proxy (`Vekil`), Panoptesh enforces every clause of **634 Sayılı KMK Madde 31** in real time:

1. **Statutory Proxy Cap Calculation (`KMK m.31 Vekalet Sınırı Motoru`):**
   - Let $N_{\text{total}}$ be the total number of voting units/shares in the assembly:
   - **Case 1 ($N_{\text{total}} \le 40$):** One person may act as proxy for **at most 2 owners** (`MAX_PROXY_VOTES = 2`).
   - **Case 2 ($N_{\text{total}} > 40$):** One person may not represent more than **$5\%$ ($1/20$) of the total votes** via proxy:
     $$\text{Max Proxy Votes per Person} = \left\lfloor 0.05 \times N_{\text{total}} \right\rfloor$$
   - **Real-Time Hard Block (`Aşım Engelleme`):** As proxies are scanned at the registration desk or uploaded via the Owner Portal (with e-Devlet/OTP verification or wet-signature scan), Panoptesh maintains a live counter `proxy_votes_held[person_tc_id]`. The moment assigning one more proxy to `person_tc_id` would exceed $\lfloor 0.05 \times N_{\text{total}} \rfloor$, the system throws **`KMK_MADDE_31_PROXY_CAP_EXCEEDED`** and requires designating an alternate proxy holder!

2. **Statutory Self-Ownership Vote Cap (`KMK m.31 1/3 Öz Mülkiyet Oy Sınırı`):**
   - When the Developer or an institutional investor still owns a large block of unsold intervals (e.g., $45\%$ of the resort), KMK Madde 31 dictates that regardless of how many units a single owner owns, **no single owner may cast more than one-third ($1/3 \approx 33.33\%$) of all votes** based on their own ownership (`Kesirler göz önüne alınmaz` — fractions disregarded):
     $$\text{Effective Self Votes}(o) = \min\left(\text{Owned Votes}(o),\; \left\lfloor \frac{N_{\text{total}}}{3} \right\rfloor\right)$$

3. **Conflict-of-Interest Vote Disqualification (`KMK m.31 Oydan Yoksunluk Kuralı`):**
   - On agenda items concerning the **Release of Management (`Yönetim Kurulunun İbrası`)**, Audit Report approval, or filing a lawsuit against a specific Board Member/Owner, KMK Madde 31 strictly prohibits the Manager/Board Members (and their proxies) from voting on their own discharge.
   - When the Assembly Chair switches the active ballot to an `IBRA_VOTE` agenda item, Panoptesh **automatically zeroes out the voting weight of the Board Members' self-owned shares** for that specific resolution!

#### 5.2.3 Quorum & Resolution Majority Rules (`Toplantı ve Karar Yeter Sayıları`)
Panoptesh automatically selects the required statutory threshold based on the Resolution Type (`Karar Türü`):

| Resolution Category (`Karar Konusu`) | Statutory KMK Basis | Required Quorum / Majority Formula |
| :--- | :--- | :--- |
| **1st Meeting Opening Quorum (`1. Toplantı Yeter Sayısı`)** | KMK Madde 30/1 | **Dual Majority (`Çifte Çoğunluk`):** $>50\%$ of Owner Number (`Sayı Çoğunluğu`) **AND** $>50\%$ of Land Share (`Arsa Payı Çoğunluğu`) |
| **2nd Meeting Opening Quorum (`2. Toplantı Yeter Sayısı`)** | KMK Madde 30/2 | Convened with attendees present (no minimum floor) |
| **Ordinary Resolutions (`Olağan Kararlar` — Budget, Rules)** | KMK Madde 30/3 | $>50\%$ of Votes of **Attendees (`Toplantıya Katılanların Oy Çoğunluğu`)** |
| **Election of Manager (`Yönetici Seçimi`) & Auditor (`Denetçi Seçimi`)** | KMK Madde 34 & 41 | **Dual Majority of ALL Owners (`Tüm Maliklerin Sayı ve Arsa Payı Çoğunluğu`)** — $>50\%$ of total count AND $>50\%$ of total *Arsa Payı* (if deadlocked, referred to *Sulh Hukuk Mahkemesi*) |
| **Useful Innovations & Luxury Additions (`Faydalı Yenilik ve İlaveler`)** | KMK Madde 42 & 43 | Dual Majority of all owners (m.42); Luxury expenses borne by consenting owners (m.43) |
| **Amendment of Management Plan (`Yönetim Planı Değişikliği`)** | KMK Madde 28 | **$4/5$ ($80\%$) Supermajority** of all owners' votes |
| **Change of Building Purpose / Addition of New Floors** | KMK Madde 24 & 44 | **$100\%$ Unanimity (`Oybirliği`)** of all owners |

#### 5.2.4 Digital *Karar Defteri* (Resolution Book), Dissenting Opinions & *Denetim Kurulu* Portal
- **Live Dissenting Vote Capture (`Muhalefet Şerhi Kaydı`):** Under KMK Madde 33, only an owner who attended the meeting and voted **Against (`Red / Muhalif`)** a resolution within 1 month (or an absent owner within 1 month of notification / 6 months max) has standing to file an annulment suit (`Kararın İptali Davası`). Panoptesh records the exact timestamp, voter identity, and written *Muhalefet Şerhi* text for every `NO` vote onto the *Hazirun ve Oylama Cetveli*.
- **Notarized *Karar Defteri* Print & e-Signature Integration:** Generates the formal General Assembly Minutes (`Genel Kurul Toplantı Tutanağı`) formatted for pasting/printing into the notarized physical *Karar Defteri* or signing via Turkish Qualified Electronic Signature (`Nitelikli Elektronik İmza - NES`).
- ***Denetim Kurulu* (Audit Board) Read-Only Portal:** Elected HOA Auditors (`Denetçiler`) receive a dedicated read-only audit dashboard with drill-down access to every bank transaction, vendor invoice PDF, procurement tender comparison, and *Yıldat* collection aging report to prepare their quarterly/annual *Denetim Raporu* (KMK m. 41).

---

### 5.3 Operating Budget (*İşletme Projesi*) vs Reserve Fund (*Demirbaş / Yenileme Fonu*) Accounting

Under **KMK Madde 20 & 37** and Turkish Uniform Chart of Accounts (*Tek Düzen Hesap Planı*), Panoptesh enforces strict dual-fund accounting between operational expenses and capital reserve funds:

| Accounting Dimension | Operating Budget (`İşletme Projesi / Cari Yıldat`) | Capital Reserve & Renovation Fund (`Demirbaş / Yenileme Fonu`) |
| :--- | :--- | :--- |
| **Statutory Basis** | KMK Madde 20/a & Madde 37 (*İşletme Projesi*) | KMK Madde 20/b, Madde 42 & Madde 61 (*Büyük Onarım Fonu*) |
| **Purpose & Scope** | Housekeeping, reception, security, landscaping, pool chemicals, common area electricity/heating, management fee, routine maintenance | Boiler/geothermal heat-exchanger replacement, roof/facade insulation, villa furniture & appliance lifecycle replacement (every 5–7 years), elevator overhaul |
| **Allocation Formula** | Per Unit Size & Season/Usage Weight (`Dönem ve Daire Tipi Katsayısı`) | Strictly by **Land Share (`Arsa Payı Oranında`)** unless otherwise stipulated in the *Devremülk Sözleşmesi* |
| **Bank Account Segregation** | Dedicated HOA Operating IBAN (`İşletme Hesabı`) | Dedicated HOA Capital Reserve Escrow/Time-Deposit IBAN (`Demirbaş Fonu Hesabı` — protected against operating overdrafts) |
| **Statutory Finality (`Kesinleşme`)** | Served to owners; if no objection within **7 days**, *İşletme Projesi* becomes a **Finalized Executive Document (`İİK m. 68/1 Kesinleşmiş Belge`)** enabling direct execution (*İcra Takibi*)! | Approved by General Assembly resolution or finalized *İşletme Projesi* capital schedule |
| **Late Payment Penalty (`Gecikme Tazminatı`)** | **KMK Madde 20 Statutory Penalty:** **$5\%$ per month** (simple interest calculated daily pro-rata, capped so penalty never compounds on penalty) | Same KMK Madde 20 statutory penalty ($5\%$ per month on unpaid capital assessments) |

---

### 5.4 Stay-Based Utility Sub-Metering (`Konaklama Bazlı Elektrik, Su ve Termal Isınma Sayaç Okuma`)

#### 5.4.1 Operational Rationale & The Thermal Resort Energy Problem
In a thermal resort town like **Narven Termal Kasaba** (located in Bolu, where winter temperatures drop to $-15^\circ\text{C}$ and every apartment has high-flow thermal water tubs plus radiant floor/radiator heating), utility consumption varies wildly between occupants:
- *Owner A* uses utilities responsibly ($850\text{ TRY}$ of electricity and thermal water during a 7-night stay).
- *Owner B* leaves all windows open in January with heating at $30^\circ\text{C}$, runs the thermal jacuzzi tap continuously 12 hours a day, and runs electric heaters/EV chargers ($6,500\text{ TRY}$ of utility consumption in 7 nights!).
- If all stay utilities are socialized 100% into the fixed annual *Yıldat*, responsible owners subsidize wasteful owners, and total resort energy costs skyrocket by 35%–50%.
- Conversely, in Türkiye's devremülk sector, many contracts specify that **Common Area Utilities (`Ortak Alan Giderleri`) are covered by *Yıldat***, while **In-Unit Stay Consumption (`Daire İçi Elektrik, Soğuk Su, Termal Sıcak Su ve Kalorimetre Isınma Tüketimi`)** is billed based on **actual meter readings between Check-In and Check-Out** (or billed for usage exceeding a complimentary baseline quota)!

#### 5.4.2 Panoptesh Stay-Based Sub-Metering Architecture (Smart M-Bus/AMR + Mobile OCR Manual Fallback)

```mermaid
sequenceDiagram
    participant FrontDesk as Front Desk / Self Check-In
    participant PMS as Panoptesh Reservation & Folio Engine
    participant MeterHub as Smart Meter Gateway (M-Bus / LoRaWAN / Modbus)
    participant HKApp as Housekeeping / Technical Mobile App (OCR)
    participant Folio as Guest/Owner Stay Folio (Window 2)

    FrontDesk->>PMS: Execute Check-In (Unit C2-14, Owner #4812, 7 Nights)
    PMS->>MeterHub: Request Instant Meter Snapshot for Unit C2-14
    alt Smart Meter Online (M-Bus / AMR)
        MeterHub-->>PMS: Return Endeks_Giriş:<br/>• Electricity: 14,280.4 kWh<br/>• Cold Water: 312.50 m³<br/>• Thermal Hot Water: 184.20 m³<br/>• Calorimeter (Heat): 8,410.0 kWh
    else Manual / Offline Meter Fallback
        PMS->>HKApp: Dispatch High-Priority Check-In Meter Task
        HKApp-->>PMS: Staff Captures Photo with AI OCR Meter Reader + Timestamp
    end
    PMS->>Owner: Send SMS/App Notification: "Check-In Meter Indexes Recorded (View Photos)"
    Note over PMS,MeterHub: During 7-Night Stay: Daily Telemetry & Anomaly Detection
    MeterHub->>PMS: Alert if Continuous Thermal Water Flow > 4 Hours (Leak / Open Tap Alert!)
    FrontDesk->>PMS: Initiate Check-Out for Unit C2-14
    PMS->>MeterHub: Request Instant Check-Out Meter Snapshot (Endeks_Çıkış)
    MeterHub-->>PMS: Return Endeks_Çıkış:<br/>• Electricity: 14,392.4 kWh (Δ = 112.0 kWh)<br/>• Cold Water: 316.10 m³ (Δ = 3.60 m³)<br/>• Thermal Water: 189.70 m³ (Δ = 5.50 m³)<br/>• Calorimeter: 8,690.0 kWh (Δ = 280.0 kWh)
    PMS->>Folio: Apply Contract Tariff & Free Quota Rules -> Post Itemized Utility Charge + Generate e-Arşiv Invoice
```

#### 5.4.3 Four-Utility Calculation Formulas & Contract Tariff Modes
For any stay $s$ in unit $u$ from check-in timestamp $t_{\text{in}}$ to check-out timestamp $t_{\text{out}}$, involving 4 physical sub-meters $m \in \{\text{ELEC}, \text{COLD\_WATER}, \text{THERMAL\_HOT\_WATER}, \text{CALORIMETER\_HEAT}\}$:

$$\Delta Q_m = \text{Index}_{m}(t_{\text{out}}) - \text{Index}_{m}(t_{\text{in}})$$

Panoptesh supports **4 Configurable Contract Utility Billing Modes (`Sözleşme Enerji Faturalama Modelleri`)** selectable per contract series/vintage:

1. **Mode 1 — Pure Pass-Through Consumption (`Tam Sayaç Tüketim Modeli`):**
   - Occupant pays exact consumption $\Delta Q_m \times \text{UnitTariff}_m$ for all 4 meters at check-out.
2. **Mode 2 — Included Baseline Quota + Overage Billing (`Ücretsiz Kota + Aşım Modeli`):**
   - Each night of stay grants a complimentary daily utility allowance $A_m$ (e.g., $10\text{ kWh/day}$ electricity, $0.5\text{ m}^3/\text{day}$ thermal water).
   - Occupant only pays if total stay consumption exceeds $N_{\text{nights}} \times A_m$:
     $$\text{BilledCharge}_m = \max\left(0,\; \Delta Q_m - (N_{\text{nights}} \times A_m)\right) \times \text{UnitTariff}_m$$
3. **Mode 3 — Fixed Daily Energy Contribution (`Sabit Günlük Enerji Katkı Payı`):**
   - Occupant pays a flat daily thermal/utility fee per night occupied (while meters are still recorded in the background for HOA cost accounting and leak detection).
4. **Mode 4 — All-Inclusive VIP Contract (`Tamamı Yıldata Dahil VIP Sözleşme`):**
   - $0.00\text{ TRY}$ billed to occupant for normal usage.

#### 5.4.4 Vacant-Period / Turnover Consumption Attribution (`Boş Dönem ve Temizlik Tüketimi Ayrıştırması`)
- **Critical Edge Case:** What happens to the electricity and heating consumed *between* Owner A checking out on Saturday at 11:00 and Owner B checking in on Saturday at 15:00 (while Housekeeping vacuums, tests the jacuzzi, and keeps frost-protection heating at $16^\circ\text{C}$), or when a unit sits vacant for 4 days?
- **Panoptesh Solution:**
  - Owner B's starting index $\text{Index}_m(t_{\text{in}, B})$ is **never** assumed to equal Owner A's ending index $\text{Index}_m(t_{\text{out}, A})$!
  - Instead, a fresh reading is taken at $t_{\text{in}, B}$, and the gap consumption $\Delta Q_{\text{gap}} = \text{Index}_m(t_{\text{in}, B}) - \text{Index}_m(t_{\text{out}, A})$ is automatically posted to the **HOA Common Turnover / Frost-Protection Energy Cost Center (`Boş Oda & Temizlik Enerji Gider Merkezi`)**, ensuring no owner ever pays a single kilowatt-hour consumed before they received their room key!

---

### 5.5 Statutory Holdover Eviction Workflow (`KMK Madde 64 Mülki Amir / Zabıta Tahliye Süreci`)

- **Legal Problem:** Because a fixed-week unit has 52 distinct owners arriving back-to-back, if Owner #14 refuses to vacate Unit C2-14 at 11:00 AM on Saturday when Owner #15's deeded period begins at 15:00 PM, standard court eviction lawsuits take months—destroying Owner #15's vacation.
- **Statutory Solution (634 Sayılı KMK Madde 64):**
  - *"Süresinin bitiminde meskeni boşaltmayan devre mülk hak sahibi, yöneticinin veya yeni dönem hak sahibinin tapu senedi ve sözleşmeyle başvurusu üzerine, **mahallin en büyük mülki amirinin (Vali / Kaymakam) emri ile, başkaca bir işlem ve tebligata gerek kalmaksızın, zabıta (Polis / Jandarma) kuvvetiyle derhal boşalttırılır.** İdare veya yargı organlarına yapılacak başvuru bu boşaltma işlemini durdurmaz."*
- **Panoptesh 1-Click KMK Madde 64 Eviction Packet Generator:**
  - If a room remains occupied past `CheckOutTime + GracePeriod` and Front Office flags `REFUSED_TO_VACATE_HOLDOVER`:
  - Panoptesh immediately deactivates the holdover occupant's electronic door keycards and vehicle gate pass, places the replacement arriving owner in a temporary courtesy lounge/bridge room, and **1-click generates the Official KMK Madde 64 *Kaymakamlık Zabıta Tahliye Başvuru Dosyası*** containing:
    1. Formal Petition to Bolu Valiliği / İlçe Kaymakamlığı citing KMK Madde 64,
    2. Certified copy of the recorded *Devremülk Sözleşmesi* and Period Table showing Period #14 ended at 11:00,
    3. Outgoing Owner #14 and Incoming Owner #15 *Tapu Kayıt Örneği*,
    4. Authorized Resort Manager Representation Certificate (`Yönetici Atama Kararı`).

---

## Section 6: End-to-End Timeshare Sales Floor, Telemarketing, OPC, Tour Gifting & Mortgage/*Senet* Servicing

### 6.1 Architectural Rationale & Why Generic CRMs Fail on a Timeshare Sales Floor

Standard B2B/B2C CRMs (Salesforce, HubSpot, Pipedrive) are designed for asynchronous multi-week email/phone sales pipelines. A timeshare sales operation (like SPI Orange Marketing & Sales or Turkish devremülk sales galleries at thermal resorts) is a **high-velocity, single-day theatrical floor operation** governed by strict consumer protection laws (*6502 Sayılı Kanun*):
1. **Strict Qualification Rules:** Unqualified tours (single travelers when rules require cohabiting couples, below-threshold household income, or improper age band) waste expensive promotional gifts and 3 hours of Sales Rep capacity.
2. **Wave Capacity & Multi-Hand-Off Floor Choreography:** 80 families arrive simultaneously for the `10:00 AM Morning Wave`. Every table transitions dynamically from **Reception Check-In $\rightarrow$ Warm-Up / Breakfast $\rightarrow$ Podium Speaker (`Sunum`) $\rightarrow$ Liner (`Satış Temsilcisi`) $\rightarrow$ Property Walkthrough (`Örnek Daire Gezisi`) $\rightarrow$ TO / Closer (`Masa Yöneticisi`) $\rightarrow$ VLO (`Verification Loan Officer / Kalite Kontrol`) $\rightarrow$ Gifting Desk (`Hediye Teslim`)**.
3. **Statutory 14-Day Rescission & Payment Ban (*6502 Sayılı Kanun Madde 50*):** Turkish law strictly prohibits collecting any cash, credit card charge, or promissory note (*senet*) during the 14-day cooling-off period (`Cayma Süresi`), and extends the buyer's right to cancel from **14 days to 1 full year** if the mandatory **Pre-Information Form (`Ön Bilgilendirme Formu`)** was not properly signed and delivered at least 1 day prior or in statutory sequence!

---

### 6.2 Multi-Channel Lead Generation (OPC, Telemarketing, In-House & Owner Referral)

```mermaid
flowchart LR
    subgraph Lead_Sources ["1. Multi-Channel Lead Capture"]
        A1["OPC Booths<br/>(Shopping Malls, Highway Rest Stops, Events)"]
        A2["Telemarketing & Digital<br/>(Meta/Google Lead Ads -> Call Center)"]
        A3["In-House Conversion<br/>(Transient Hotel Guests, RCI Inbound, Spa Visitors)"]
        A4["Owner Referrals<br/>(Arkadaşını Getir Yıldat/Puan Kazan)"]
    end
    subgraph Tour_Scheduling ["2. Qualification & Wave Booking"]
        B1["Qualification Engine<br/>(Age 28–68, Married/Couple, Income/Occupation)"]
        B2["Wave Capacity Matrix<br/>(09:30 / 11:30 / 14:30 Tour Waves)"]
        B3["Bus / Shuttle Manifest<br/>(Günübirlik Servis / Konaklamalı Tur)"]
    end
    subgraph Sales_Floor ["3. Live Sales Gallery Execution"]
        C1["Tour Desk Check-In<br/>(ID Scan, Couple Verification, Liner Pairing)"]
        C2["Liner Pitch & Villa Tour<br/>+ Live Inventory Hold (15-Min Timer)"]
        C3["TO / Manager Drop-In<br/>(First-Day Incentives & Equity Trade-In)"]
        C4["VLO Compliance Interview<br/>(Ön Bilgilendirme Formu + 6502 Audio/Video Checklist)"]
    end
    Lead_Sources --> Tour_Scheduling --> Sales_Floor
```

#### 6.2.1 Off-Premises Contact (OPC) Field Booth Tablet App (`Saha / AVM Stand Uygulaması`)
- **Offline-First Field Operation:** OPC agents stationed at shopping malls (Istanbul, Ankara, Sakarya, Kocaeli, Bolu highway rest areas) capture prospect details on tablets:
  - Full Names (Spouse 1 & Spouse 2), Phone (verified instantly via SMS OTP so fake numbers cannot be entered to farm OPC lead bonuses!), District/City, Vehicle Ownership, Occupation, Age Band.
- **Automated Tour Qualification Scorer (`Tur Uygunluk Motoru`):**
  - Classifies prospects into:
    - **`Q-TOUR (Qualified Couple)`:** Married/cohabiting couple both attending together, age 28–65, gainfully employed/retired with credit capacity $\rightarrow$ Eligible for full promotional gift + OPC qualified tour commission.
    - **`NQ-SINGLE / NQ-AGE (Non-Qualified)`:** Blocked from receiving high-cost gifts unless overridden by Marketing Supervisor.
- **Refundable Attendance Deposit (`Katılım Güvence Kapora / Mini-Vac Tahsilatı`):**
  - Collects a small refundable booking deposit or discounted 1-night "Mini-Vac Thermal Preview Stay" fee, linked to the prospect's digital Tour Boarding Pass QR code.

#### 6.2.2 In-House Guest & Owner Referral Conversion (`Otel İçi Misafir & Malik Referans Motoru`)
- **In-House PMS Scanner:** Every morning at 07:00, Panoptesh scans all checked-in transient hotel guests (OTA/Direct bookings) and inbound RCI/II exchange guests, filtering out existing Narven owners and flagging high-spend families (`Folio Spend > Threshold` or `2+1 Family Room`) for the **In-House Concierge Desk** to invite to a VIP Breakfast & Thermal Town Tour in exchange for an immediate **Thermal Spa Massage Voucher or $2,000\text{ TRY}$ Resort Credit**.
- **Owner Referral Program (`Dostunu davet Et — Yıldat İndirimi Kazan`):**
  - Existing owners submit friend referrals via the Owner Portal/App.
  - **Tier 1 Reward (When Friend Completes Qualified Tour):** Referring Owner receives **$1,500\text{ TRY}$ Resort Wallet Credit** or **1,500 Bonus ClubPoints**.
  - **Tier 2 Reward (When Friend Purchases a Contract & Passes 14-Day Rescission):** Referring Owner receives **$10,000\text{ TRY}$ Direct Credit against their next annual *Yıldat* invoice**!

---

### 6.3 Tour Wave Scheduling, Reception Tour Desk & Live Sales Floor Rotation

#### 6.3.1 Tour Wave Capacity & Bus Shuttle Manifest (`Tur Dalga Kapasitesi ve Servis Planlama`)
- Sales days are organized into capacity-controlled **Tour Waves (`Tur Seansları`)**:
  - **Wave 1 (09:30 AM):** Regional Shuttle Buses (Ankara / Istanbul / Kocaeli / Sakarya day-tour buses) + In-House Overnight Preview Guests.
  - **Wave 2 (12:00 PM):** Self-Drive Families (`Kendi Aracıyla Gelen Aileler`).
  - **Wave 3 (14:30 PM):** Afternoon In-House & Reload/Upgrade Owner Appointments (`Mevcut Malik Üst Tipe Geçiş Randevuları`).
- **Dynamic Rep-to-Wave Balancing:** The Wave Scheduler automatically caps bookings for a given wave based on the number of clocked-in **Liners (`Aktif Satış Temsilcisi Sayısı`)** so no wave ever exceeds $1.0 \times \text{Available Liners}$ (preventing prospects from sitting angry in the lobby waiting for a salesperson).

#### 6.3.2 Reception Tour Desk Check-In & Algorithmic Liner Pairing (`Tur Resepsiyonu ve Temsilci Eşleştirme`)
1. **Check-In & Qualification Verification:**
   - Receptionist scans the prospect's QR Invitation or T.C. Kimlik card.
   - Verifies that **both spouses/partners** have arrived in person (`BOTH_SPOUSES_PRESENT = TRUE`) and starts the **90-Minute Mandatory Tour Timer (`Zorunlu Sunum Süresi Sayacı`)**.
2. **Smart Liner Rotation & Demographic Matching (`Akıllı Sıra ve Profil Eşleştirme`):**
   - Standard Rule: Strict FIFO rotation among clocked-in Liners (`Sıradaki Temsilci`).
   - **Demographic / Language Affinity Override:** If the prospect is from Germany/Netherlands (Gurbetçi), Arabic-speaking, or an existing owner coming for an **In-House Reload/Upgrade**, the system routes them to the specialized **Foreign Desk / In-House Reload Liner Queue**.

#### 6.3.3 Live Sales Floor Digital Pit Board (`Canlı Satış Salonu Komuta Ekranı`)
The Sales Director views a real-time visual floor map of all 40 sales tables showing:
- **Table Status Color & Timer:**
  - 🟢 `WARM_UP_BREAKFAST` (0–25 mins)
  - 🔵 `PODIUM_PRESENTATION` (25–45 mins)
  - 🟡 `MODEL_VILLA_TOUR` (45–70 mins)
  - 🟠 `LINER_PRICE_DROP` (70–95 mins — Liner presenting first retail price sheet)
  - 🔴 `TO_REQUESTED` (Liner pressed digital "Call TO / Closer" button on tablet!)
  - 🟣 `IN_CLOSING / CONTRACT_PREP` (Deal agreed, generating legal forms)
  - ⚫ `NOPS / GIFT_OUT` (No Purchase — routed to Exit Survey & Gifting Desk)
- **Real-Time Unit/Period Inventory Lock (`15 Dakikalık Canlı Envanter Blokajı`):**
  - When two Liners at Table 4 and Table 19 both pitch `Block D1, Unit 8, Week 29 (Red Season)`, the first Liner to tap **"Hold for Table (`Masaya Rezerve Et`)"** gets an exclusive **15-minute countdown lock** on that specific `Unit + Week` across the entire sales floor so a unit can never be double-sold!

#### 6.3.4 Podium $\rightarrow$ Liner $\rightarrow$ TO (Take-Over Closer) $\rightarrow$ VLO Rotation & Split Commissions
- **Liner (`Birincil Satış Temsilcisi`):** Builds rapport, uncovers vacation habits, calculates the prospect's "10-Year Hotel Inflation Cost" vs owning at Narven, and presents the initial retail price.
- **TO / Closer (`Take-Over Manager / Kapatıcı Yönetici`):**
  - No prospect is allowed to leave the sales floor (`Gift-Out`) without a **Mandatory TO Table Visit (`Zorunlu Yönetici Masa Ziyareti`)**.
  - The TO can unlock **Manager-Authorized Incentives (`Yönetici Yetkisi İndirim / Ek Puan / İlk Yıl Ücretsiz Yıldat`)** or pivot a prospect who cannot afford a Full Red Week ($1/52$) into a **Biennial Odd/Even Year ($1/104$) Trial Ownership** or **Blue Season Entry Package** (`Drop-Down Product`).
- **Verification Loan Officer (VLO / Quality Assurance Officer — `Kalite Kontrol ve Doğrulama Uzmanı`):**
  - Once the buyer agrees to purchase, they are escorted to a private **VLO / Compliance Room** where the Liner and TO are **not permitted inside**.
  - The VLO walks through a standardized **18-Point Statutory Compliance Checklist** (recorded on digital tablet with timestamped initials):
    1. Confirms the buyer received and signed the **Statutory Pre-Information Form (`Ön Bilgilendirme Formu`)** *prior* to contract execution.
    2. Explains the **14-Day Unconditional Right of Withdrawal (`14 Günlük Koşulsuz Cayma Hakkı`)** under *6502 Sayılı Kanun*.
    3. Confirms the buyer understands the **Annual Maintenance Fee (`Yıldat`)** obligation and its annual TÜFE escalation rule.
    4. Verifies that no verbal promises outside the written contract (such as *"We guarantee we will rent your week for 50,000 TRY profit every year"*) were made by the Liner or TO!

---

### 6.4 Tour Gift Voucher Issuance, Inventory & Cost Attribution (`Promosyon Hediye Yönetimi`)

- **Gift Eligibility Gate:**
  - A Tour Gift Voucher (`Hediye Çeki`: Thermal Day-Pass for 4, Free Buffet Lunch, Small Kitchen Appliance, Fuel Card, or 2-Night Accommodation Certificate) can only be printed/activated once:
    1. Tour duration timer $\ge 90\text{ minutes}$ (or early release signed off by a TO Manager), AND
    2. TO Manager has entered the **Exit Disposition Code (`Çıkış Sebep Kodu`)**.
- **Gift Inventory & Department Chargeback Accounting (`Hediye Maliyet Yansıtma`):**
  - Every gift item has a tracked unit cost (e.g., Thermal Family Day Pass = $600\text{ TRY}$ internal cost; Fuel Voucher = $500\text{ TRY}$).
  - Cost is automatically charged back to the originating **Lead Source Campaign (`OPC Stand #3 - Bolu Highway` or `Telemarketing Team B`)**, enabling real-time calculation of **Net Marketing Cost per Tour (`Tur Başı Maliyet`)** and **Net Marketing Cost per Sale (`Net Satış Maliyeti %`)**.

---

### 6.5 Statutory *6502 Sayılı Kanun* Compliance & Multi-Tier Commission Engine

#### 6.5.1 Strict *6502 Sayılı Kanun* & *Devre Tatil ve Uzun Süreli Tatil Hizmeti Sözleşmeleri Yönetmeliği* Controls
1. **Mandatory *Ön Bilgilendirme Formu* Sequence Lock:**
   - The system physically prevents generating or printing the main **Devremülk Satış Vaadi / Devre Tatil Sözleşmesi** unless the **Ön Bilgilendirme Formu** has been generated, signed by the buyer (with handwritten *"Ön bilgilendirme formunu okudum, bir nüshasını elden teslim aldım"* verification), and scanned into the file.
   - *Why this is mission-critical:* Under *6502 Sayılı Kanun Madde 50*, if the seller fails to prove delivery of the *Ön Bilgilendirme Formu*, the consumer's 14-day rescission period **automatically extends to 1 full year (365 days)** without penalty!
2. **Hard 14-Day Rescission Payment & *Senet* Lockout (`14 Günlük Cayma Süresi Tahsilat ve Senet Yasağı Kalkanı`):**
   - Under *6502 Sayılı Kanun Madde 50/6* and *Yönetmelik Madde 10*, the developer is **strictly forbidden by law from accepting any down payment (`peşinat / kapora`), credit card charge, or promissory note (`bono / senet / çek`) from the consumer before the 14-day withdrawal period expires!**
   - **Panoptesh Compliance Enforcement:**
     - Contracts signed on Day $T_0$ enter **`STATUS = COOLING_OFF_14_DAY_LOCK`** until Day $T_0 + 15\text{ days}$ (accounting for official holidays).
     - During this 14-day window, the Cashier/POS/Senet module **blocks posting any payment or printing any executable *Senet* dated or received inside the cooling-off period**.
     - On Day $T_0 + 15$, if no cancellation notice (*Cayma Bildirimi* — written/email for personal right *devre tatil*, or via Notary for title-deed *devremülk*) has been logged, the contract automatically transitions to **`STATUS = ACTIVE_EXECUTABLE`**, triggering the Down Payment collection link and *Senet* issuance workflow!

#### 6.5.2 Multi-Tier Sales Commission & Clawback Engine (`Kademeli Prim ve Cayma Kesinti Motoru`)
A single sale involves up to 6 commissionable roles:
- **OPC / Telemarketer (`Lead Generator`):** Fixed tour bonus + $1.0\%–1.5\%$ of Net Contract Value upon closing.
- **Liner (`Satış Temsilcisi`):** $3.0\%–5.0\%$ tiered by monthly volume band (`0–2M TRY`, `2M–5M TRY`, `5M+ TRY`).
- **TO / Closer (`Masa Yöneticisi`):** $1.5\%–2.5\%$ (split $50/50$ if a second TO assisted, or $100\%$ to Liner if `Self-TO` certified).
- **VLO (`Kalite Kontrol`):** $0.25\%$ + bonus for $<8\%$ 90-day default/cancellation rate.
- **Sales Director / Floor Manager Override:** $0.75\%–1.0\%$ of total floor net volume.
- **Commission Holdback & Chargeback Reserve (`Prim Hakediş ve Cayma/İptal Karşılığı`):**
  - **0% Commission Paid during the 14-day statutory cooling-off period.**
  - **50% of Commission released** upon collection of the full Down Payment (`Peşinat Tahsilatı` $\ge 20\%$) after Day 15.
  - **Remaining 50% released** after the buyer pays the **first 3 monthly installments (`İlk 3 Taksit / Senet Tahsilatı`)** on time.
  - ** Holdback Reserve (`İptal Karşılık Havuzu`):** $10\%$ of every rep's gross commission is retained in an escrow reserve account for 6 months to automatically offset clawbacks if a contract defaults before paying 25% of principal.

---

### 6.6 Mortgage & Turkish Promissory Note (*Senet / Bono*) Servicing Engine

Because Turkish banks rarely issue 36-to-60 month consumer mortgages for fractional *devremülk* purchases, 80%+ of Turkish timeshare sales are financed in-house by the Developer via **Installment Sales Contracts (`Taksitli Satış Sözleşmesi`)** backed by **Physical Promissory Notes (`Emre Muharrer Senet / Bono` under *6102 Sayılı TTK* & *6502 Sayılı TKHK Madde 4 — Nama Yazılı Senet Zorunluluğu*)**.

#### 6.6.1 Statutory *Nama Yazılı Senet* Rule (*6502 Sayılı Kanun Madde 4/5*)
- **Critical Turkish Legal Requirement:** Under *6502 Sayılı Tüketicinin Korunması Hakkında Kanun Madde 4/5*, promissory notes (*senetler*) taken from a consumer in an installment sale **must be issued separately for each individual installment** and **must strictly be registered to the named party (`Nama Yazılı Senet`), NOT negotiable to order (`Emre Yazılı Değil`)**! If a developer prints standard *Emre Muharrer Senet* forms for a consumer timeshare sale, the notes are **legally invalid against the consumer (`tüketici yönünden geçersizdir`)**!
- **Panoptesh Compliant *Senet* Generator:**
  - Automatically prints **6502-Compliant *Nama Yazılı Tüketici Senetleri*** with:
    1. Explicit `"NAMA YAZILIDIR — CİRO EDİLEMEZ (6502 S.K. m. 4/5)"` watermark and legal clause,
    2. Unique 2D DataMatrix / QR Barcode encoding `ContractID + InstallmentNo (e.g., 14/36) + MaturityDate + Amount + Currency`,
    3. Exact Turkish spelled-out text amount (`Yalnız: OnBeşBin Türk Lirasıdır`),
    4. Principal (`Anapara`) vs Contractual Financing Rate (`Vade Farkı`) breakdown per installment.

#### 6.6.2 Physical *Senet* Vault & Bank Collection Lifecycle (`Senet Portföy ve Banka Tahsil/Teminat Döngüsü`)
Each promissory note in Panoptesh transitions through a strict state machine:
- `PRINTED_PENDING_SIGNATURE` $\rightarrow$ `IN_PORTFOLIO_VAULT` (`Portföyde / Kasada`) $\rightarrow$ `AT_BANK_FOR_COLLECTION` (`Bankada Tahsilde`) or `AT_BANK_AS_COLLATERAL` (`Bankada Teminatta`) $\rightarrow$ `PAID_RETURNED_TO_BUYER` (`Ödendi / Müşteriye Teslim`) OR `OVERDUE_IN_GRACE` (`Vadesi Geçti`) $\rightarrow$ `PROTESTED` (`Protestolu`) $\rightarrow$ `IN_LEGAL_EXECUTION` (`Avukatta / İcrada`).

#### 6.6.3 Early Payoff Discount Calculator (`6502 S.K. Erken Kapama İndirimi Hesaplama Motoru`)
Under **6502 Sayılı Kanun Madde 17/2 & Taksitle Satış Yönetmeliği**, a consumer has the statutory right to pay off one or more future installments (or the entire remaining balance) early at any time, and the seller **must grant an Early Payoff Interest/Financing Discount (`Erken Ödeme İndirimi`)** for all unearned financing charges (`vade farkı`):

$$\text{Early Payoff Amount}(t_{\text{payoff}}) = \sum_{k=m}^{N} \frac{\text{InstallmentAmount}_k}{(1 + r_{\text{monthly}})^{\Delta d_k / 30}} = \sum_{k=m}^{N} \text{RemainingPrincipal}_k + \text{AccruedCurrentMonthInterest}$$

- **Screen Workflow:**
  1. Owner or Cashier selects future installments $k = m \dots N$ to pay off early as of date $t_{\text{payoff}}$.
  2. Panoptesh calculates the exact **Unearned Financing Charge Rebate (`İndirilecek Vade Farkı Tutarı`)** using the contract's implied monthly internal rate of return $r_{\text{monthly}}$ (or statutory Central Bank rate if contract was packaged with embedded financing).
  3. Generates the **Early Payoff Settlement Protocol (`Erken Kapama ve İbra Tutanağı`)** and marks the corresponding physical *Senetler* for immediate physical retrieval from the vault/bank and handover to the buyer.

#### 6.6.4 Default Cure, *Muacceliyet İhbarnamesi* & Deed-in-Lieu (`Temerrüt, İhtarname ve İade`)
- **Statutory Acceleration Rule (*6502 S.K. Madde 19 — Muacceliyet Şartı*):**
  - Even if a contract contains an acceleration clause (`muacceliyet kaydı`), the developer **cannot** accelerate all future installments unless:
    1. The buyer is in default on **at least two (2) consecutive installments (`en az iki ardışık taksit`)** whose combined sum equals at least **$1/10$ ($10\%$) of the total contract price** (or one installment equaling $\ge 1/4$ of total price), AND
    2. The developer serves a formal **30-Day Cure Notice (`En Az 30 Gün Süreli Muacceliyet İhbarnamesi`)** giving the buyer 30 days to cure the overdue installments!
- **Panoptesh Automated Default Engine:**
  - Tracks consecutive missed installments and calculates the $10\%$ contract price ratio in real time.
  - Only when both statutory conditions are met does Panoptesh unlock the **"Generate 30-Day Notary Acceleration Notice (`Noter Muacceliyet İhtarname Paketi Oluştur`)"** action.
  - **Deed-in-Lieu / Friendly Cancellation (`İkale ve İade Protokolü`):** Before escalating to costly court execution (*İcra*), the Collections module offers a structured **Restructuring (`Yeniden Yapılandırma`)** or **Deed-in-Lieu Surrender (`Karşılıklı Fesih / İkale`)** workflow that recovers the sellable inventory week immediately without multi-year litigation.

---

## Section 7: Core Data Models, Screen-by-Screen UI Specifications & Reporting Catalog

### 7.1 Canonical Relational Data Schema (PostgreSQL / Prisma Reference)

```sql
-- 1. Deeded Fractional Share & Contract Master
CREATE TABLE timeshare_contracts (
    contract_id UUID PRIMARY KEY,
    contract_number VARCHAR(32) UNIQUE NOT NULL,         -- e.g., 'NRV-2026-04819'
    contract_type VARCHAR(24) NOT NULL,                  -- 'DEEDED_DEVREMULK' | 'PERSONAL_DEVRE_TATIL' | 'CLUB_POINTS_ONLY'
    ownership_cadence VARCHAR(16) NOT NULL,              -- 'ANNUAL' | 'BIENNIAL_ODD' | 'BIENNIAL_EVEN' | 'TRIENNIAL_A'
    physical_unit_id UUID REFERENCES physical_units(id), -- Nullable only if pure Floating/Points Trust
    tapu_ada VARCHAR(16) NOT NULL,
    tapu_parsel VARCHAR(16) NOT NULL,
    tapu_bagimsiz_bolum VARCHAR(16) NOT NULL,
    tapu_hisse_pay INT NOT NULL,                         -- e.g., 1 (or 7)
    tapu_hisse_payda INT NOT NULL,                       -- e.g., 52 (or 364)
    deeded_week_number SMALLINT CHECK (deeded_week_number BETWEEN 1 AND 53),
    season_band VARCHAR(24) NOT NULL,                    -- 'SUPER_RED' | 'RED' | 'WHITE' | 'BLUE'
    annual_club_points_allotment INT NOT NULL,           -- e.g., 15000
    utility_billing_mode VARCHAR(24) NOT NULL,           -- 'METER_PASS_THROUGH' | 'QUOTA_PLUS_OVERAGE' | 'DAILY_FLAT' | 'INCLUSIVE'
    signed_at TIMESTAMPTZ NOT NULL,
    on_bilgilendirme_signed_at TIMESTAMPTZ NOT NULL,     -- Mandatory < signed_at per 6502 S.K.
    cooling_off_expires_at TIMESTAMPTZ NOT NULL,         -- T0 + 14 days (blocks payments/senets before this timestamp)
    contract_status VARCHAR(32) NOT NULL                 -- 'COOLING_OFF_LOCK' | 'ACTIVE' | 'RESCINDED_14D' | 'TRANSFERRED_RESALE' | 'DECEASED_ESTATE'
);

-- 2. Stay-Based Utility Sub-Meter Reading Ledger
CREATE TABLE stay_utility_meter_readings (
    reading_id UUID PRIMARY KEY,
    reservation_id UUID REFERENCES reservations(id),
    physical_unit_id UUID NOT NULL REFERENCES physical_units(id),
    reading_event VARCHAR(24) NOT NULL,                  -- 'CHECK_IN' | 'CHECK_OUT' | 'VACANT_TURNOVER_START' | 'VACANT_TURNOVER_END'
    captured_at TIMESTAMPTZ NOT NULL,
    capture_method VARCHAR(24) NOT NULL,                 -- 'SMART_MBUS_AMR' | 'MOBILE_OCR_PHOTO' | 'MANUAL_VERIFIED'
    elec_kwh_index NUMERIC(12, 3) NOT NULL,
    cold_water_m3_index NUMERIC(12, 3) NOT NULL,
    thermal_hot_water_m3_index NUMERIC(12, 3) NOT NULL,
    calorimeter_heat_kwh_index NUMERIC(12, 3) NOT NULL,
    meter_photo_urls JSONB,
    billed_to_folio_amount_try NUMERIC(12, 2) DEFAULT 0.00
);

-- 3. KMK General Assembly Proxy & Voting Ledger
CREATE TABLE hoa_assembly_proxies (
    proxy_id UUID PRIMARY KEY,
    assembly_session_id UUID NOT NULL REFERENCES hoa_assembly_sessions(id),
    grantor_owner_id UUID NOT NULL REFERENCES owners(id),
    proxy_holder_tc_id VARCHAR(11) NOT NULL,
    proxy_holder_name VARCHAR(120) NOT NULL,
    represented_vote_weight NUMERIC(10, 4) NOT NULL,
    represented_arsa_payi NUMERIC(12, 6) NOT NULL,
    document_verification_type VARCHAR(24) NOT NULL,     -- 'WET_SIGNATURE_SCAN' | 'NOTARIZED' | 'EDEVLET_OTP'
    kmk_m31_cap_validated BOOLEAN NOT NULL DEFAULT TRUE  -- Enforces <= 5% (or <= 2 if total units <= 40)
);
```

---

### 7.2 Screen-by-Screen Enterprise UI Inventory (24 Dedicated Screens)

| Screen Code | Screen Name (`TR / EN`) | Target User Role | Key Interactive Components & Real-Time Actions |
| :--- | :--- | :--- | :--- |
| **TS-01** | **Master Unit-Week-Share Matrix (`52 Haftalık Tapu ve Envanter Matrisi`)** | Inventory Director, Legal | 52-column $\times$ 500-unit heatmap showing Deeded Owner, Season Band, RCI Deposit status, Lock-Off split state, and Maintenance Hold weeks. |
| **TS-02** | **Vacation Club Points Command Center (`Kulüp Puan ve Dönem Yönetim Ekranı`)** | Owner Relations, Owner Portal | Live point buckets (`Rescued`, `Banked`, `Borrowed`, `Current`), 1-click "Convert Fixed Week to Points", Banking deadline countdown, and Borrowing *Yıldat* prepayment calculator. |
| **TS-03** | **Split-Week & Lock-Off Reservation Builder (`Bölünmüş Hafta ve Bağlantılı Oda Rezervasyonu`)** | Reservations, Owner Portal | Interactive calendar enforcing Midweek (4N) vs Weekend (3N) rules, Orphan-Night blocker, Housekeeping Token counter, and automatic turnover fee poster. |
| **TS-04** | **Open Season / Bonus Time Flash Board (`Son Dakika İndirimli Malik Konaklama Ekranı`)** | Owner Portal, Reservations | 30-day short-notice discounted cash inventory grid with automatic non-refundable prepayment and Guest Certificate lockout. |
| **TS-05** | **Guest Certificate Issuance Desk (`Misafir Sertifikası ve KBS Ön Kayıt Ekranı`)** | Owner Portal, Front Desk | Annual free quota tracker, certificate fee collection, guest QR boarding pass generator, and vehicle license plate (PTS) pre-registration. |
| **TS-06** | **External Exchange Gate & RCI/II Console (`RCI / II / 7Across Depozito ve Takas Gücü Ekranı`)** | Exchange Desk, Owner Portal | 5-point *Yıldat*/Loan clearance gate, RCI TPU sliding-scale visualizer, II Request-First soft-hold manager, and Bulk Spacebank allocator. |
| **TS-07** | **Inbound Exchange Manifest & Resort Fee Desk (`Gelen Değişim Misafiri ve Enerji Fonu Ekranı`)** | Front Office, Reservations | Automated RCI/II manifest importer, spacebank slot matcher, and mandatory thermal energy surcharge folio rule attachment. |
| **TS-08** | **Internal Member-to-Member Swap Board (`Malikler Arası Doğrudan Dönem Takas Pazarı`)** | Owner Portal, Club Desk | Bulletin board of offered vs desired weeks, 2-way and 3-way triangular cycle matcher, OTP swap escrow, and point-delta equalizer. |
| **TS-09** | **Official Secondary Resale Marketplace (`Resmi İkinci El Devremülk İlan ve Teklif Pazarı`)** | Owner Portal, Resale Desk | Verified resale listings with minimum price floor validation, anti-scam alerts, buyer escrow deposit capture, and contract history badge. |
| **TS-10** | **Title Transfer & *Borcu Yoktur* Clearance Workbench (`Tapu Devir, Borcu Yoktur ve ROFR Ekranı`)** | Legal, Resale Desk, Finance | 7-ledger automated debt sweep, QR-verifiable *Borcu Yoktur* generator, 15-day ROFR (*Önalım*) buyback timer, *Tapu Harcı* calculator, and WebTapu guide. |
| **TS-11** | **Inheritance (*Veraset*) & Co-Heir Representative Desk (`Miras İntikali ve Ortak Temsilci Ekranı`)** | Legal, Owner Relations | *Veraset İlamı* heir share splitter, digital *Ortak Temsilci Atama* (KMK m.31) signature tracker, and multi-heir annual usage rotation scheduler. |
| **TS-12** | **Upgrade / Reload & Deedback Calculator (`Üst Tipe Geçiş ve Sözleşme Tasfiye Hesaplayıcı`)** | Sales Closer, Finance | TÜFE/FX-indexed equity trade-in calculator, minimum new-cash gate, simultaneous title swap tracker, and Hardship Deedback exit workflow. |
| **TS-13** | **KMK General Assembly & Proxy Control Center (`Genel Kurul, Çağrı ve Vekaletname Denetim Ekranı`)** | HOA Management, Legal | *Çağrı Mektubu* PTT/KEP tracker, live Proxy scanner with KMK Madde 31 ($5\%$ / 40-unit and $1/3$ self-vote) hard blocks, and *Hazirun Cetveli* generator. |
| **TS-14** | **Live General Assembly Ballot & *Karar Defteri* Studio (`Canlı Genel Kurul Oylama ve Karar Defteri`)** | Assembly Chair, HOA Board | Dual-majority (*Sayı ve Arsa Payı*) live quorum meter, Board *İbra* vote disqualification toggle, *Muhalefet Şerhi* recorder, and *Denetim Kurulu* portal. |
| **TS-15** | **HOA *İşletme Projesi* vs *Demirbaş* Budget & *Yıldat* Billing (`Yıldat Tahakkuk ve 5% Gecikme Tazminatı`)** | HOA Accounting | Dual-fund budget builder, TÜFE escalation preview, 7-day *İşletme Projesi* finality tracker, and KMK Madde 20 ($5\%/\text{mo}$) penalty engine. |
| **TS-16** | **Stay-Based Smart & OCR Utility Sub-Meter Console (`Konaklama Giriş/Çıkış Sayaç Okuma ve Faturalama`)** | Front Desk, Technical, HK | Real-time M-Bus/AMR smart meter snapshot + Mobile OCR photo fallback for Electricity, Cold Water, Thermal Hot Water, and Calorimeter Heat, plus leak alerts. |
| **TS-17** | **KMK Madde 64 Holdover Eviction Generator (`KMK m.64 Mülki Amir Zabıta Tahliye Dosyası`)** | Front Office Manager, Legal | 1-click generator for Kaymakamlık administrative eviction petition + Tapu/Contract attachment packet when a holdover occupant refuses to vacate. |
| **TS-18** | **OPC Field Tablet & Telemarketing Wave Scheduler (`Saha OPC Stand, Telemarketing ve Tur Dalga Planlama`)** | OPC Agents, Call Center | SMS-OTP verified lead capture, Q-Tour/NQ-Tour qualification scorer, shuttle bus seat manifest, and wave capacity limiter. |
| **TS-19** | **Reception Tour Desk & Liner Pairing Queue (`Tur Resepsiyonu, Çift Kontrolü ve Temsilci Sırası`)** | Tour Receptionist | ID scan, couple presence verification, 90-minute tour timer start, and FIFO / demographic Liner assignment queue. |
| **TS-20** | **Live Sales Gallery Pit Board & Inventory Lock (`Canlı Satış Salonu Masaları ve 15-Dk Blokaj Ekranı`)** | Sales Director, TOs, Liners | 40-table visual status map, stage timers, digital "Call TO" alert queue, and 15-minute exclusive unit-week hold timer. |
| **TS-21** | **VLO Compliance & *6502 Sayılı Kanun* Gatekeeper (`VLO Kalite Kontrol ve 14 Gün Cayma Kalkanı`)** | VLO Officer, Legal | 18-point buyer interview checklist, mandatory *Ön Bilgilendirme Formu* sequence lock, and 14-day cooling-off payment/senet block timer. |
| **TS-22** | **Tour Gifting Inventory & Campaign ROI Tracker (`Promosyon Hediye Stoku ve Maliyet Dağıtım Ekranı`)** | Gifting Desk, Marketing | Barcoded gift voucher issuer (locked until TO disposition + 90-min timer), physical gift stock ledger, and campaign cost-per-tour attribution. |
| **TS-23** | **6502-Compliant *Nama Yazılı Senet* & Vault Servicing (`Tüketici Senet Basım, Kasa, Tahsil ve Erken Kapama`)** | Credit & Collections, Cashier | Barcoded *Nama Yazılı Senet* printer, vault/bank state tracker, statutory 6502 *Erken Kapama İndirimi* calculator, and 30-day *Muacceliyet İhbarnamesi* generator. |
| **TS-24** | **Multi-Tier Sales Commission & Clawback Payroll (`Satış Prim Hakediş, Kademe ve Cayma Karşılık Ekranı`)** | Sales Ops, Payroll, Finance | OPC + Liner + TO + VLO split commission calculator, down-payment/3-installment release gates, and 10% holdback reserve ledger. |

---

### 7.3 Enterprise Reporting & Analytics Catalog (20 Core Reports)

1. **52-Week Unit Utilization & Dead-Inventory Report (`52 Haftalık Ünite Doluluk ve Atıl Envanter Raporu`):** Breakdown of every unit-week across Owner Occupied, Guest Certificate, Club Points Stay, RCI/II Inbound Exchange, Rental Pool, Maintenance Hold, and Vacant Unsold Developer Inventory.
2. **Vacation Club Points Liability & Breakage Actuarial Report (`Puan Yükümlülük, Erteleme ve Yanma/Breakage Raporu`):** Tracks total minted points vs redeemed, banked into $Y+1$, borrowed from $Y+1$, rescued, and expired unredeemed (`breakage`), ensuring 100% physical room capacity coverage.
3. **Split-Week Turnover & Housekeeping Cost Recovery Audit (`Bölünmüş Hafta Ek Temizlik Gelir/Maliyet Raporu`):** Compares extra midweek Housekeeping labor/laundry expenses against Split-Stay Turnover Fees collected.
4. **RCI / II / 7Across Spacebank Reconciliation & Trading Power Audit (`Dış Değişim Ağı Envanter Mutabakat Raporu`):** Reconciles every outbound deposited week against inbound exchange arrivals and tracks average TPU earned by season.
5. **Secondary Resale Volume, Price Floor & ROFR Arbitrage Report (`İkinci El Piyasa Fiyat Endeksi ve Önalım/ROFR Kazanç Raporu`):** Tracks average secondary resale prices by unit/season, ROFR buyback exercises, and net margin realized when resold on the sales floor.
6. **Pending Title Deed Transfers & Deceased Owner Estate Aging (`Bekleyen Tapu Devirleri ve Veraset/Miras Ortaklığı Raporu`):** Lists all contracts in `DECEASED_ESTATE` or `TRANSFER_IN_PROGRESS` status and identifies estates missing a designated KMK Common Representative.
7. **KMK General Assembly Quorum, Proxy Concentration & Resolution Audit (`Genel Kurul Hazirun, Vekalet Dağılımı ve 5% Sınır Denetim Raporu`):** Complete legal audit trail proving strict compliance with KMK Madde 30 & 31 for court defense against annulment lawsuits.
8. **HOA Dual-Fund Trial Balance: *İşletme Projesi* vs *Demirbaş Fonu* (`İşletme ve Demirbaş Fonu Ayrımlı Mizan ve Bütçe Sapma Raporu`):** Statutory KMK financial report for the *Denetim Kurulu*.
9. ***Yıldat* Collection Efficiency, Aging & KMK 5%/Month Penalty Ledger (`Yıldat Tahsilat Oranı, Yaşlandırma ve Yasal Gecikme Tazminatı Raporu`):** Segments receivables by 30/60/90/180/365+ days past due and flags finalized *İşletme Projesi* accounts ready for *İcra Takibi*.
10. **Stay-Based Sub-Meter Utility Recovery & Vacant Gap Leakage Report (`Konaklama Sayaç Tahsilat ve Boş Dönem Enerji Kaçak Raporu`):** Compares master BEDAŞ/Belediye/Boiler utility bills against sum of check-in/check-out guest meter billings + vacant turnover energy consumption, pinpointing thermal pipe leaks or faulty room meters!
11. **OPC Booth & Telemarketing Lead-to-Tour Conversion Funnel (`Saha OPC ve Çağrı Merkezi Tur Dönüşüm ve Maliyet Raporu`):** Tracks Leads Captured $\rightarrow$ Confirmed Appointments $\rightarrow$ Show Rate % $\rightarrow$ Q-Tour Qualification Rate % $\rightarrow$ Net Cost per Qualified Tour.
12. **Sales Floor VPG (Volume Per Guest) & Closing Efficiency Matrix (`Satış Salonu VPG, Kapanış Oranı ve Liner/TO Performans Matrisi`):** Industry-standard timeshare KPI report tracking `Closing %`, `Average Deal Size`, and `VPG = Total Net Sales Volume / Total Qualified Tours` by Wave, Liner, TO, and Lead Source.
13. **Tour Gift Inventory Consumption & Cost-Per-Tour Chargeback Report (`Promosyon Hediye Sarfiyat ve Kampanya Maliyet Yansıtma Raporu`).**
14. **6502 Statutory 14-Day Rescission (`Cayma Oranı`) & Root-Cause Analysis (`14 Günlük Cayma Oranı ve İptal Nedenleri Raporu`):** Tracks rescission % by Liner, TO, VLO, and product tier, immediately flagging any salesperson with abnormal rescission rates (indicative of high-pressure misrepresentation).
15. ***Ön Bilgilendirme Formu* & VLO Compliance Exception Audit (`6502 Yasal Evrak Tamlık ve 1 Yıl Uzama Riski Denetim Raporu`):** Zero-tolerance legal audit ensuring 100% of active contracts have verified pre-contract disclosures and no payment taken inside the 14-day window.
16. **Promissory Note (*Senet*) Portfolio Aging, Vault Inventory & Bank Collateral Report (`Senet Portföy Yaşlandırma, Kasa ve Banka Tahsil/Teminat Raporu`).**
17. **Early Payoff (*Erken Kapama*) Rebate & Cash Acceleration Report (`6502 Erken Kapama İndirimi ve Nakit Akış Hızlandırma Raporu`).**
18. **Default Cure, *Muacceliyet İhbarnamesi* Eligibility & Protesto Pipeline (`Temerrüt, Ardışık 2 Taksit / %10 Muacceliyet ve İcra Takip Raporu`).**
19. **Upgrade / Reload Equity Migration & Net New Cash Yield (`Üst Tipe Geçiş Özsermaye Mahsubu ve Net Ek Nakit Raporu`).**
20. **Owner Rental Pool (*Kiralama Havuzu*) Revenue Split & *Stopaj/KDV* Tax Statement (`Kiralama Havuzu Malik Hakediş ve Vergi Kesinti Raporu`).**

---

## Section 8: Edge-Case Resolution Matrix & Retrospective Architectural Rationale

### 8.1 Critical Edge Cases & Deterministic System Behaviors

| # | Edge Case Scenario | Naive System Failure Mode | Panoptesh Deterministic Resolution |
| :--- | :--- | :--- | :--- |
| **EC-01** | **Hijri Holiday Shift Across Fixed Weeks:** An owner owns Fixed Week 24, which coincided with *Kurban Bayramı* in 2024, and expects *Kurban Bayramı* every year, OR a Floating Super-Red owner wants to book *Ramazan Bayramı* when it shifts from May to March. | Fixed calendar tables hardcode Summer = Red and March = Blue, underpricing March religious holidays and breaking Floating Holiday entitlements. | **Dynamic Hijri-Gregorian Holiday Overlay:** Each Use Year's calendar generation pass overlays official *Diyanet* religious holiday dates and *MEB* school semester break dates *before* assigning Floating Season Bands and ClubPoints daily weights, while preserving Fixed Deeded owners' exact ISO week numbers per their Tapu. |
| **EC-02** | **Owner Deposits Week to RCI, Then Defaults on Installment *Senet* 60 Days Later:** An owner pays their annual *Yıldat*, deposits their week into RCI, and then stops paying their Developer mortgage *Senetler*. | Resort loses the physical room to an inbound RCI guest while the owner lives rent-free on an unpaid contract. | **Dual-Ledger Spacebank Policy:** For contracts still under active Developer financing (`ACTIVE_FINANCED`), the Spacebank Gate requires **both** 100% current *Yıldat* paid **and** at least 35% of contract principal paid with zero overdue *Senetler* (or requires a Spacebank Collateral Deposit). |
| **EC-03** | **Smart Meter Offline at Check-In or Check-Out:** An M-Bus/LoRaWAN gateway in Block C2 loses network connectivity right as a guest checks out at Reception at 10:45 AM. | Front Desk cannot close the folio or lets the guest leave without billing $3,000\text{ TRY}$ of winter thermal heating and electricity. | **3-Tier Fallback Protocol:** (1) Automatic retry to local block concentrator cache; (2) Instant push task to Bellboy/Housekeeping mobile app with AI OCR camera meter reading (`< 90 sec` SLA); (3) Weather-adjusted historical unit-type daily average estimate with owner reconciliation option. |
| **EC-04** | **Co-Heirs in Dispute (*Mirasçı Uyuşmazlığı*):** Deceased owner leaves 4 children; Sibling A calls to book the week, while Sibling B calls to demand the week be deposited to RCI. | Reservations staff gets caught in family legal disputes and risks liability for unauthorized usage. | **Strict KMK Madde 31 / TMK m. 640 Estate Lock:** Account remains in `DECEASED_ESTATE_PENDING_REP` status. Individual heirs can pay overdue *Yıldat* to prevent *İcra*, but **no reservation, banking, swap, or resale** can be executed until a majority/unanimous *Ortak Temsilci Atama Belgesi* or court appointment is uploaded. |
| **EC-05** | **Proxy Hoarding at General Assembly:** A rogue broker or dissident group collects 450 paper proxies at a 5,000-share assembly and demands to vote all 450 shares under one person's name. | Manual Excel tables miss the KMK Madde 31 cap, causing the entire General Assembly resolution book (*Karar Defteri*) to be annulled in *Sulh Hukuk Mahkemesi*! | **Hard Mathematical Gate at Registration:** System caps any single proxy holder (`T.C. Kimlik No`) at $\lfloor 0.05 \times N_{\text{total}} \rfloor$ votes (or max 2 if $\le 40$ units) and caps any single owner's self-votes at $\lfloor N_{\text{total}} / 3 \rfloor$. Excess proxies are flagged `REJECTED_OVER_STATUTORY_CAP` before the *Hazirun Cetveli* is locked. |
| **EC-06** | **Sales Rep Takes "Informal Cash Deposit" on Day 1:** An aggressive Closer tries to take $20,000\text{ TRY}$ cash or swipe a credit card on tour day by logging it as a "Spa Voucher" or "Hotel Deposit" to bypass the 14-day cooling-off ban. | Violates *6502 Sayılı Kanun Madde 50/6*, exposing the resort to Ministry of Trade (*Ticaret Bakanlığı*) administrative fines and automatic 1-year contract rescission. | **Cross-Module Buyer Identity Lock:** Once a T.C. Kimlik No signs a timeshare contract in `COOLING_OFF_14_DAY_LOCK`, Panoptesh places a **Global Cashier Warning & Block** across Sales, Front Desk, and Accounting preventing any high-value advance deposit or *Senet* entry tied to that buyer or spouse until Day 15! |
| **EC-07** | **Split-Week Double Weekend Abuse:** A Floating Red Week owner splits their 7-night week and tries to book **two separate Friday–Sunday weekends** (6 weekend nights total) instead of 1 weekend (3 nights) + 1 midweek (4 nights). | Depletes all Friday/Saturday inventory, leaving 400 units empty Monday–Thursday so other Red Week owners cannot book their entitled weeks! | **Strict Split-Composition & Points Parity Rule:** A 7-night week split strictly decomposes into `1 Weekend Segment (Fri–Sun, 3N)` + `1 Midweek Segment (Mon–Thu, 4N)`. If booking via ClubPoints, Fri/Sat nights cost $2.0\times$ the daily points of Mon–Thu nights ($20\%$ per night vs $10\%$ per night), automatically pricing a 2-weekend stay at $120\%$ of a weekly allotment. |

---

### 8.2 Retrospective Summary of Architectural Decisions

1. **Why Dual-Ledger Deeded + Points (`Tapu Hissesi + Kulüp Puanı`) Beats Pure Points Trusts in Türkiye:**
   - Turkish buyers strongly demand a tangible, inheritable **Title Deed (`Kat Mülkiyeti / Devremülk Tapusu`)** backed by *634 Sayılı KMK Madde 59–65*. Pure right-to-use (*şahsi hakka dayalı devre tatil*) contracts suffer much higher buyer skepticism and lower price realization. By anchoring every membership on a real `Ada/Parsel/Bağımsız Bölüm/Dönem` title deed while providing a seamless **HGV/MVC/DVC-grade Vacation Club Points overlay**, Panoptesh gives Turkish families the security of a title deed *and* the flexibility of split-weeks, unit upgrades, banking, borrowing, and global RCI/II exchange.
2. **Why Stay-Based Sub-Metering (`Konaklama Bazlı Sayaç Okuma`) Must Live Inside the PMS Core:**
   - External site-management tools (Apsiyon/Senyonet) read meters once a month on the 1st of the month. Timeshare guests check in and out every Friday, Saturday, Sunday, and Monday (or midweek on split stays). Embedding M-Bus/AMR smart meter polling and mobile OCR directly into the **Front Desk Check-In / Check-Out Folio Pipeline** eliminates monthly billing disputes and collects utility consumption before the guest departs the property.
3. **Why Statutory *634 Sayılı KMK* & *6502 Sayılı TKHK* Guardrails Are Hardcoded as State-Machine Invariants:**
   - Rather than relying on staff training to remember the 14-day payment/senet ban, the *Ön Bilgilendirme Formu* sequence, the *Nama Yazılı Senet* requirement, the 2-consecutive-installment / 10% *Muacceliyet* rule, or the KMK Madde 31 5% proxy cap, Panoptesh enforces every Turkish statutory mandate at the database transaction layer—making non-compliance mathematically impossible.
