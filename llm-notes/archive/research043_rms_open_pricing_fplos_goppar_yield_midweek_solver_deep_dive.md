# Research 043: AI Total Revenue Management System (`Total-RMS`), Open Pricing, FPLOS Bid-Price Hurdles & Hybrid Timeshare-Hotel Midweek Yield Architecture

**Document ID**: `research043`  
**Subsystem**: Panoptesh Total Revenue Management System (`Total-RMS`), Dynamic Open Pricing Engine, 14-Bit `FPLOS` Bid-Price Hurdle Generator, Midweek Thermal Cure Orphan-Night Solver & BlockBuster Group Displacement Calculator  
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey) — 1,200+ Mixed-Use Inventory Units (45,000+ Fractional `Devremülk` Deeds, Rental Pool Units, Hotel Suites, Villas, Ashvin Thermal Medical Spa & FTR Center, and Multi-Hall MICE Convention Complex)  
**Compliance & Integration Perimeter**: Booking.com / Expedia ARI (`OTA_HotelAvailNotifRQ`, `OTA_HotelRateAmountNotifRQ`), Direct Web Booking Engine (`IBE`), Central Reservation Office (`CRO`), Lock-Off Physical Space DAG (`research041`), Timeshare Split-Week Remainder Ledger (`research042`), and M-Bus/BACnet Utility Telemetry (`research040`).

---

## 1. Hospitality RMS & Rate Intelligence Competitor Matrix (48 Enterprise Capabilities)

Conventional Hospitality Revenue Management Systems (IDeaS G3, Duetto GameChanger, FLYR Pace, Atomize) are architected around pure transient city or resort hotels where 100% of the physical room stock belongs to a single legal pool and where "RevPAR" (Room Revenue per Available Room) is the primary objective function.

In a **Hybrid Timeshare (`Devremülk`), Rental Pool, and Thermal Medical Resort** like **Narven Termal Kasaba**, standard hotel RMS engines fail catastrophically for five structural reasons:
1. **The Split-Week Timeshare Remainder Asymmetric Trough**: When fractional owners (`Devremülk` deed holders or `RCI`/`Interval` exchange members) exercise their contractual right to split a 7-night week into a 3-night weekend stay (Friday–Sunday), they leave **hundreds of 4-night Monday–Thursday orphan remainders** (`Split-Week Remainders`). A standard hotel RMS sees low midweek pickup and blindly slashes public Best Available Rates (`BAR`), cannibalizing inelastic corporate/transient willingness-to-pay (`WTP`) while failing to construct targeted **4-Night Thermal Hydrotherapy & Physical Therapy (`FTR`) Cure Packages** that absorb the exact Monday–Friday capacity gap.
2. **Lock-Off Combinatorial Shadow Pricing**: A 2+1 Deluxe Family Villa (`Parent`) can be sold as a single high-yield unit or split via an acoustic connecting door into a 1+1 Suite (`Child A`) and a Studio (`Child B`). Standard RMS tools price room types independently or via rigid fixed dollar/percentage supplements, causing "Parent Starvation" (selling a cheap Studio on Friday night that blocks a 7-night Family Villa reservation worth 4.5x more).
3. **GOPPAR vs. RevPAR Blindness**: At a thermal destination resort, a guest paying a modest midweek room rate who purchases an **Ashvin Thermal Balneotherapy + Mud Wrap + Doctor-Prescribed FTR Cure Package** (`72%–84%` net contribution margin) and dines at à-la-carte restaurants generates higher **Gross Operating Profit per Available Room (`GOPPAR`)** than an OTA transient guest paying a higher room rate less `18%` Booking.com commission who consumes only included open-buffet meals.
4. **Seasonally Unheated Villa & Housekeeping Variable Cost Floor**: In Bolu's winter climate (`-10°C` to `2°C`), bringing a cold, vacant peripheral villa cluster online requires pre-heating thermal loops (`M-Bus` district heating KWh spike) plus full housekeeping linen/terry turnaround (`8 bathrobe/towel sets per thermal family stay`). Bid prices must never drop below the true **unit-specific marginal variable operating cost ($\text{MVC}_{c,L}$)**.
5. **Dual-Pool Fiduciary Accounting (`Hotel Direct` vs. `Timeshare Owner Rental Pool`)**: Discounting or comping rooms inside a package must comply with the `Tapu` owner rental pool commission rules (`research042`) without illegally diluting owner payout bases.

### 1.1 Exhaustive 48-Capability Competitive Teardown Matrix

| # | Capability / Architectural Dimension | IDeaS G3 RMS | Duetto GameChanger & ScoreBoard | FLYR for Hospitality (Pace) | Atomize RMS | Lighthouse (OTA Insight) | ElektraWeb Yield / Native Rules | **Panoptesh Native `Total-RMS`** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | **Core Mathematical Optimization & Bid-Price Architecture** | | | | | | | |
| 1 | **Primary Mathematical Objective Function** | Net RevPAR / Total Rev (Module) | Open Pricing Room Revenue | Deep-Learning RevPAR | Real-Time RevPAR | Rate Intelligence Only | Static Occupancy Tiers | **True Multi-Stream `GOPPAR` (Room + Spa/FTR + F&B - Variable Energy/HK/OTA Cost)** |
| 2 | **Stochastic Dynamic Programming (`SDP`) Bid-Price Vector ($\pi_{c,t}$)** | Yes (Analytical Engine) | Heuristic + Rules | Neural Net Shadow Price | Gradient Boosted Price | No | No | **Yes (Exact Monte-Carlo & SDP over Lock-Off DAG Inventory)** |
| 3 | **14-Bit Full-Pattern Length-of-Stay (`FPLOS`) Hurdle Matrix** | Yes (`FPLOS` string) | Yes (`MinLOS` / `CTA` / `FPLOS`) | `MinLOS` / `CTA` | `MinLOS` only | Read-only display | `MinLOS` / `Closed` only | **Yes (Native 14-Bit Binary `FPLOS` Bitmask per Day, Room Class & Rate Plan)** |
| 4 | **Physical Lock-Off DAG Shadow Price Coupling ($\pi_{\text{Parent}} \ge \pi_A + \pi_B$)** | Partial ("Virtual Rooms") | Static Offset Rules | No | No | No | No | **Native Bid-Price Additive Conservation & Cannibalization Guard across DAG** |
| 5 | **Unconstrained Demand Reconstruction via `EM` + Regrets** | Yes (Arrival-based EM) | Yes (Regrets + Denials) | Yes (ML Unconstraining) | Basic Pick-up Extrapolation | Market Search Index | No (Booked History Only) | **Hierarchical Poisson-Gamma + `EM` fused with Web IBE Regrets & CRO Quote Cards** |
| 6 | **Intraday Event-Driven Re-Optimization Latency** | Batch (3–4x/day) + Intraday | Near Real-Time (~15m) | Continuous Hourly | Real-Time Pick-up Trigger | Daily / Live Refresh | Manual / Scheduled | **Sub-Second Event Trigger on Group Block, Split-Week Deposit, or Pickup Spike** |
| 7 | **Price Elasticity of Demand ($\epsilon_{r,s,t}$) Estimation by Lead-Time** | Parametric Log-Linear | Rule-Guided + Elasticities | Deep Bayesian Curve | Automated Elasticity | No | No | **Bayesian Hierarchical Semi-Parametric Willingness-to-Pay (`WTP`) Hazard Curves** |
| 8 | **Bayesian Cold-Start Priors for New Villa Clusters / Seasons** | Historical Cloning | Manual Anchor Copy | Transfer Learning | Historical Requirement | N/A | Manual | **Hierarchical Shrinkage across Resort Zones & Turkish Holiday Calendars** |
| **B** | **Open Pricing & Channel/Segment Yielding** | | | | | | | |
| 9 | **Independent Open Pricing Across Segments & Channels** | Tiered / Rule-Linked | Native Core Strength | Dynamic Pricing | BAR-Anchored Tiers | N/A | Fixed % Modifiers | **Full Independent Open Pricing (0–100% Independent Floating Modifiers per Channel/Tier)** |
| 10 | **OTA Commission-Adjusted Net Hurdle Comparison** | Yes | Yes | Partial | No (Gross Rate Focus) | No | Manual | **Exact Net-of-Commission (`15%–22%` OTA vs `1.8%` Direct Virtual POS) Hurdle Gating** |
| 11 | **CRO Voice Call-Center Live Negotiation Floor (`Bottom-Drawer Rate`)** | External Lookup | Manual Screen | No | No | No | Static Agent Discount % | **Live Agent Quote Card Hurdle (`Min Acceptable Rate` + Upsell Incentive Scripting)** |
| 12 | **Loyalty Tier (`Devremülk Owner`, `VIP Platinum`) Dynamic Discounting** | Fixed Tier Rules | Dynamic Member Pricing | Static Rules | No | Parity Tracking | Fixed CRM Discount | **Dynamic Margin-Preserving Member Discounts (Fencing Weekend Peaks vs Midweek)** |
| 13 | **Multi-Currency Purchasing Power & FX-Indexed Yielding (`TRY`/`EUR`/`USD`/`SAR`)** | Single Base Currency | Multi-Currency View | Single Base Currency | Single Base Currency | Multi-Currency Shopper | Basic FX Table | **Dual-Ledger `TRY` Domestic vs `EUR`/`GCC` Inbound Elasticity & Inflation Indexing** |
| 14 | **Automated Rate Parity Undercut Detection (Wholesale Bedbanks)** | Via 3P Integration | Via Lighthouse | No | Via Lighthouse | Native Core Strength | No | **Native Scraper + Meta-Search API Undercut Detector (`Hotelbeds`, `Odamax`, `ETS`)** |
| **C** | **Hybrid Timeshare (`Devremülk`) & Midweek Orphan Yielding** | | | | | | | |
| 15 | **Timeshare Split-Week Remainder (`Mon–Thu` 4-Night) Forecasting** | No | No | No | No | No | No | **Native Forecast of Owner Weekend Splits & Automatic Midweek Remainder Injection** |
| 16 | **Orphan-Night Gap Detection (`1–4 Night Holes` Between Fixed Stays)** | Basic Gap Logic | Rule-Based MinLOS Override | No | No | No | Manual Tetris View | **Automated Combinatorial Gap-Filler (`FPLOS` Relaxation + Gap-Specific Cure Promo)** |
| 17 | **Owner Rental Pool Minimum Fiduciary Rate Floor Protection** | No | No | No | No | No | Static Contract Floor | **Enforced Per-Deed Fiduciary Floor + Transparent Owner vs Resort Subsidy Split** |
| 18 | **RCI / Interval Exchange Spacebank Bulk Deposit Valuation** | No | No | No | No | No | Manual | **Shadow-Value Optimizer Recommending Which Surplus Midweek Weeks to Deposit to RCI** |
| 19 | **Midweek Thermal Cure & FTR Medical Package Auto-Bundling** | No | No | No | No | No | Static Package Codes | **Dynamic `Room + Balneotherapy + FTR` Bundled Solver Linked to Spa Chair Idle Capacity** |
| 20 | **Senior / Retiree (`60+`) Midweek Hydrotherapy Yield Fencing** | No | Segment Rule Only | No | No | No | Manual Rate Code | **Age/Check-in-Day Fenced (`Sun/Mon Check-In Only`) High-Volume Midweek Stabilization** |
| 21 | **Istanbul/Ankara 2.5h Drive-Market Weather & Traffic Surge Trigger** | No | No | No | No | No | No | **Meteorological API (`Snow/Cold Snap in Istanbul/Ankara` -> Thermal Demand Surge +18%)** |
| 22 | **Turkish Religious (`Ramazan`/`Kurban`), School (`Ara Tatil`) & Official Bridge Days** | Manual Special Events | Manual Event Tags | ML Learned + Tags | Manual Events | Market Demand Score | Manual Calendar | **Pre-Built Turkish Calendar Bridge-Day (`Köprü Günü` Thu-Fri / Mon-Tue) Elasticity Engine** |
| **D** | **Total Resort GOPPAR, Ancillary Contribution & Variable Costing** | | | | | | | |
| 23 | **Guest Segment Ancillary Spend Vector ($\mathbb{E}[\text{Margin}_{\text{Spa, F\&B, Clinic}}]$)** | Basic Dept Spend | ScoreBoard Dept Forecast | Room Only | Room Only | No | No | **Granular Per-Segment Net Margin Vector (Spa, FTR, À-La-Carte, Market, Mini-Park)** |
| 24 | **Thermal Spa & FTR Treatment Room Capacity Co-Optimization** | No | No | No | No | No | No | **Joint Room + Ashvin Spa Slot Capacity Constraint (Never Oversell Cure Packages)** |
| 25 | **Board-Basis (`RO`, `BB`, `HB`, `FB`, `Thermal-Cure`) Dynamic Margin Spread** | Fixed Add-Ons | Fixed Add-Ons | Fixed Add-Ons | Fixed Add-Ons | Rate View Only | Fixed Per-Pax Add-On | **Live Food-Cost-Indexed (`recipe_cost_engine`) Dynamic Half-Board / Full-Board Spreads** |
| 26 | **Children / Extra-Adult Age-Bracket (`0-6`, `7-12`, `13+`) Yielding** | Fixed PMS Supplements | Rule-Based | Ignored | Ignored | Base Occupancy Only | Fixed Child Matrix | **Dynamic Family Occupancy Pricing (Free 2nd Child Midweek vs Full Supplement Peak)** |
| 27 | **Unit-Specific Marginal Variable Cost ($\text{MVC}_{c,L}$) Floor** | Single Static Variable Cost | Single Static Cost | No | No | No | No | **Live Cost Floor: Housekeeping Minutes + Linen/Bathrobe Laundry + M-Bus Heating KWh** |
| 28 | **Cold-Cluster Thermal Pre-Heating Energy Hurdle (Winter Midweek)** | No | No | No | No | No | No | **Incorporates District Heating Startup Cost before Opening Closed Midweek Villa Blocks** |
| 29 | **Length-of-Stay (`LOS`) Housekeeping & Eco-Opt-Out Cost Credit** | No | No | No | No | No | No | **Amortizes Check-Out Deep Clean over $L$ Nights; Lowers Per-Night Hurdle for 4+ Night Stays** |
| **E** | **MICE, Congress, Sports Camp & Tour Operator Group Displacement** | | | | | | | |
| 30 | **Transient Room Displacement Simulation (Monte Carlo / SDP)** | Yes (Group Evaluation) | Yes (`BlockBuster`) | Basic Displacement | No | No | No | **Exact Lock-Off DAG + Bid-Price Integral Displacement with Confidence Intervals** |
| 31 | **DDP (`Daily Delegate Package`) & Banquet Kitchen Margin Inclusion** | Catering Module (G3) | Basic F&B Input | No | No | No | Separate Banquet Quote | **Full Recipe-Costed Coffee Break, Gala Dinner, AV Rental & Hall Energy Margin Engine** |
| 32 | **Group Cannibalization vs Enhancement of Thermal Spa & F&B Outlets** | No | No | No | No | No | No | **Models Spa Crowd-Out vs Group Off-Peak Spa Voucher Utilization** |
| 33 | **OTA Commission Savings Credit on Displaced Transient Demand** | Partial | Manual Setting | No | No | No | No | **Credits Saved `15%–20%` OTA Commissions When Direct Group Displaces OTA Forecast** |
| 34 | **Walk-Away Floor Rate & Sales Manager Counter-Offer Generator** | Yes | Yes | No | No | No | No | **Generates 3 Automated Counter-Offers (Alternative Dates, Split-Board, or Rate Bump)** |
| 35 | **Wash Factor Forecasting (Historical Group Pickup vs Contracted Block)** | Yes | Yes | No | No | No | Manual % | **Segment-Specific Bayesian Group Wash Model (`Medical Congress` vs `Football Camp`)** |
| 36 | **Tour Operator (`ETS`, `Jolly`, `Setur`) Allotment Release & Retro-Target Tracking** | Contract Evaluation | Basic Block Tracking | No | No | No | Static Allotment | **Dynamic Release-Date Shadow Hurdle & Volume Kickback Tier Simulator** |
| **F** | **Competitor Rate Shopping, Explainability & Execution Governance** | | | | | | | |
| 37 | **Regional Thermal Competitor Rate & LOS Tracking (`Bolu`/`Abant`/`Sapanca`/`Afyon`)** | Via Lighthouse | Via Lighthouse | Via Integration | Via Lighthouse | Native Core | Manual | **Native Multi-LOS (`1N`, `3N`, `4N Midweek`) & Board-Normalized Rate Shopper** |
| 38 | **OTA Member-Only / Mobile-Only / Geo-Fenced Rate Undercut Detection** | No | No | No | No | Yes | No | **Authenticated Headless Session Probes Detecting Hidden Mobile/Genius Discounts** |
| 39 | **Autopilot vs Copilot Human-in-the-Loop Guardrails** | Yes | Yes | Yes | Yes | N/A | Manual | **Confidence-Gated Autopilot with Hard Guardrails (`Max Intraday Delta`, `BAR Floor/Cap`)** |
| 40 | **Explainable AI (`SHAP` / Factor Attribution per Rate Change)** | Black-Box ("G3 Decided") | Rule Trace | Partial Metrics | Black-Box | N/A | N/A | **Exact Mathematical Decomposition of Every Hurdle & Rate Recommendation** |
| 41 | **Rate Push Throttling & Delta-Only ARI Compression (`Booking`/`Expedia`)** | Standard Push | Standard Push | Standard Push | Standard Push | N/A | Standard Push | **Bitmask & Price-Delta Deduplication Avoiding OTA ARI Rate-Limit Throttling** |
| 42 | **What-If Scenario Sandbox (Macro Inflation / Energy Shock / Block Test)** | Limited | ScoreBoard Scenarios | Yes | No | No | No | **Full Digital-Twin Resort Simulation over 365-Day Horizon** |
| 43 | **Overbooking Optimal Walk-Cost vs Spoilage Risk Solver** | Yes | Rule-Based | Yes | No | No | Static Overbook Count | **Category-Level Upgrade Cascade Solver Respecting Zero-Walk Timeshare Deeds** |
| 44 | **Dynamic Upsell Pricing at Online Pre-Check-In & Front Desk (`1+1 -> 2+1`)** | Limited | Oaky/Nor1 Integration | No | No | No | Static Front-Desk Grid | **Live Shadow-Price Gap Upsell Calculator ($\text{Offer} = 0.55 \cdot (\pi_{\text{Target}} - \pi_{\text{Booked}})$)** |
| 45 | **Look-to-Book Ratio & Funnel Drop-Off Feedback Loop** | No | Partial | Yes | No | No | No | **Real-Time Conversion Elasticity Update from IBE Step-1/Step-2/Step-3 Telemetry** |
| 46 | **Cash-Flow & Working Capital Discount Factor (Advance Purchase Yielding)** | No | No | No | No | No | Static Early Bird % | **Turkish High-Interest (`TCMB Policy Rate ~45%–50%`) NPV Advance-Purchase Optimizer** |
| 47 | **Audit Trail & Tamper-Evident Rate Override Ledger** | Standard Logs | Standard Logs | Standard Logs | Standard Logs | N/A | Basic Log | **Immutable Override Ledger Tracking Revenue Manager Manual Edits vs AI Counterfactual** |
| 48 | **Multi-Property Cross-Selling (`Narven Thermal` <-> Sister Properties)** | Enterprise Rollup | Multi-Property View | Portfolio View | Portfolio View | Portfolio View | Multi-Hotel PMS | **Cross-Property Spillover Routing & Unified Owner/Loyalty Wallet Yielding** |

---

## 2. Unconstrained Demand Forecasting (`EM + Booking Regrets`), Bid-Price Vectors ($\pi_t$) & 14-Bit `FPLOS` Hurdles

A foundational failure in legacy hotel revenue management is training forecasting models directly on **observed historical bookings**. Whenever a room category sells out, or whenever a rate hurdle (`MinLOS = 3` or high `BAR`) closes out price-sensitive segments, observed bookings are **right-censored** at capacity $C_c$ and **price-censored** at hurdle $H_{c,t}$.

To compute mathematically valid shadow prices, Panoptesh `Total-RMS` first reconstructs **True Unconstrained Arrival Demand ($\Lambda_{c,s,t_a,L}$)** across every room class $c$, market segment $s$, arrival date $t_a$, and length of stay $L \in \{1,\dots,14\}$.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│                    PANOPTESH TOTAL-RMS CLOSED-LOOP MATHEMATICAL PIPELINE                         │
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                 │
│  [1. CENSORED TELEMETRY CAPTURE]                                                                │
│   ├─ Direct Web IBE Search Logs (Rate Not Available, Sold-Out, LOS Hurdle Rejection, Drop-off)  │
│   ├─ CRO Voice Call-Center Unbooked Quote Cards (`cro_quote_cards`: "Too Expensive", "No 1N")   │
│   ├─ OTA / Channel Manager Availability Denials & Meta-Search Impression-to-Click Ratios        │
│   └─ Timeshare Owner Waitlist & Split-Week Deposit Forecast (`research042`)                     │
│                          │                                                                      │
│                          ▼                                                                      │
│  [2. UNCONSTRAINING & ELASTICITY ENGINE (EM + Hierarchical Poisson-Gamma)]                      │
│   ├─ Expectation-Maximization (EM) reconstructs latent demand during sold-out/closed windows    │
│   ├─ Bass Diffusion / Pickup Curve Estimation across Days-Before-Arrival (DBA τ ∈ [0, 365])     │
│   └─ Bayesian Willingness-to-Pay (WTP) Survival Function S_{c,s}(p) = P(WTP ≥ p)                │
│                          │                                                                      │
│                          ▼                                                                      │
│  [3. STOCHASTIC DYNAMIC PROGRAMMING (SDP) & LOCK-OFF DAG BID-PRICE SOLVER]                      │
│   ├─ Maximizes Total Resort GOPPAR (Net Room + Expected Spa/FTR/F&B Margin - Variable Cost)     │
│   ├─ Enforces Lock-Off Physical Space DAG Constraints (π_Parent ≥ π_ChildA + π_ChildB - ΔCost)  │
│   └─ Outputs Marginal Shadow Value Vector: π_{c,t} (TRY value of last unit in class c on day t) │
│                          │                                                                      │
│                          ▼                                                                      │
│  [4. 14-BIT FPLOS HURDLE GENERATOR & OPEN PRICING MATRIX]                                       │
│   ├─ Computes 14-Bit Binary String (e.g. `00111111111111`) per (Date t_a, Class c, Rate Plan r) │
│   ├─ Floats Independent Segment/Channel Modifiers via Open Pricing Rules                        │
│   └─ Pushes Delta-Compressed ARI to Booking.com, Expedia, HotelRunner/Direct IBE & CRO Desk     │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Capturing Unconstrained Demand: Denials, Regrets, and `EM` Reconstruction

Panoptesh classifies every unfulfilled booking inquiry into two distinct microeconomic events:
1. **Availability Denial (`Capacity / LOS Denial`)**: The prospective guest queried arrival date $t_a$ for $L$ nights in room class $c$ (via the Direct Web Booking Engine, Mobile App, or CRO Call Center), and the system returned **zero availability** either because physical inventory was exhausted ($n_{c,t} = 0$) or because an active restriction (`MinLOS`, `CTA`, or `FPLOS` bit = `0`) blocked the stay pattern.
2. **Booking Regret (`Price / Value Regret`)**: The prospective guest was presented with an available rate quote $p_{r, t_a, L}$ (either on the Web IBE Step-2 Rate Selection screen or verbally by a CRO Reservation Agent on a `cro_quote_card`), inspected the rate for $\ge 4$ seconds (web) or discussed it on the call, and **abandoned without booking** while purchasing intent was confirmed.

#### De-Duplication & Look-to-Book Normalization
Raw web search logs contain bot traffic and repetitive date-shopping by the same user session. Before feeding denials/regrets into the unconstraining engine, Panoptesh groups events by `(session_fingerprint_hash, guest_profile_id, caller_phone_e164)` within a rolling **24-hour attribution window**:
- If a session performs 6 searches for Friday–Sunday and finally books one room, the prior 5 searches are flagged as **`converted_comparison_queries`** (`weight = 0.0`), not regrets.
- If a session queries Friday–Sunday, receives an `FPLOS` denial on a 1-night stay, and abandons without booking any alternative, it records a single consolidated **Unbooked Denial Event** weighted by the baseline segment conversion probability $\alpha_{\text{channel}, \tau}$ at lead-time $\tau$ days before arrival:
  $$\tilde{d}_{c, s, t_a, L}^{(\text{obs\_regret})} = \sum_{k \in \text{AbandonedSessions}} \alpha_{\text{channel}(k), \tau(k)} \cdot \mathbb{P}(\text{TrueIntent}_{c, L} \mid \text{Query}_k)$$

#### Expectation-Maximization (`EM`) Unconstraining Algorithm with Poisson-Gamma Pick-Up
Let $Y_{c,s,t_a,L}(\tau)$ denote the observed bookings for arrival $t_a$, length of stay $L$, room class $c$, and segment $s$ during lead-time booking bucket $\tau \in \{1, \dots, M\}$. When the rate/class was **open** for fraction $\omega_\tau \in (0, 1]$ of bucket $\tau$ and **closed/censored** for fraction $(1 - \omega_\tau)$, true latent demand $Z_\tau \sim \text{Poisson}(\lambda_\tau)$ is partially unobserved.

With a conjugate Gamma prior $\lambda_\tau \sim \text{Gamma}(\alpha_0, \beta_0)$ calibrated from historical matching day-of-week, Turkish holiday phase, and Bolu meteorological regime, the `EM` algorithm iterates at step $(k)$:

- **E-Step (Expected Censored Demand Reconstruction)**:
  During the closed window $(1 - \omega_\tau)$, we fuse the statistical expectation with the observed normalized denial telemetry $\tilde{D}_\tau$:
  $$\hat{Z}_\tau^{(k)} = Y_\tau^{(\text{booked})} + \left(1 - \omega_\tau\right) \cdot \left[ \gamma_{\text{tele}} \tilde{D}_\tau + (1 - \gamma_{\text{tele}}) \hat{\lambda}_\tau^{(k-1)} \right]$$
  where $\gamma_{\text{tele}} = \frac{N_{\text{tracked\_channels}}}{N_{\text{total\_channels}}} \in [0, 1]$ weights direct empirical denial capture (100% observable on Direct IBE and CRO Voice) against statistical extrapolation on opaque OTA channels where search failures occur on Booking.com's servers prior to hitting our ARI endpoint.

- **M-Step (Maximum A Posteriori Rate Update with Price Elasticity Scaling)**:
  Accounting for the survival probability $S_s(p_\tau) = \exp\left(-\beta_s \cdot \max(0, p_\tau - p_{\text{anchor}, s})\right)$ at the offered price $p_\tau$:
  $$\hat{\lambda}_{\tau, \text{unconstrained}}^{(k)} = \frac{\alpha_0 + \sum_{h \in \mathcal{H}} w_h \hat{Z}_{\tau, h}^{(k)}}{\beta_0 + \sum_{h \in \mathcal{H}} w_h \cdot \left[\omega_{\tau, h} S_s(p_{\tau, h}) + (1 - \omega_{\tau, h}) S_s(p_{\text{anchor}, s})\right]}$$
  Convergence is achieved in $6\text{--}12$ iterations ($\|\hat{\lambda}^{(k)} - \hat{\lambda}^{(k-1)}\|_\infty < 10^{-4}$), yielding the unconstrained arrival demand rate $\Lambda_{c,s,t_a,L}$ at reference anchor pricing.

---

### 2.2 Stochastic Dynamic Programming Bid-Price Vector ($\pi_{c, t}$) & Lock-Off DAG Coupling

Consider a rolling optimization horizon $t \in \{1, \dots, H\}$ (typically $H = 365$ days, solved at fine granularity for the next 90 days). Let $\mathbf{x}_t = (x_{1,t}, x_{2,t}, \dots, x_{C,t}) \in \mathbb{Z}_{\ge 0}^C$ represent the vector of remaining unsold physical and virtual room capacities across all $C$ categories on night $t$.

#### Total-GOPPAR Net Contribution Function per Stay Request
When a booking request $b = (c, s, r, t_a, L)$ arrives for room category $c$, customer segment $s$, rate plan $r$, arrival night $t_a$, and length of stay $L$, its **Expected Net GOP Contribution ($\text{NetGOP}(b)$)** is NOT merely the gross room rate. It is computed as:

$$\text{NetGOP}(b) = \sum_{t=t_a}^{t_a + L - 1} \Big( \underbrace{\text{GrossRate}_{r,t} \cdot (1 - \kappa_{\text{channel}(r)})}_{\text{Net Room Revenue after OTA/POS Fee}} + \underbrace{\mathbb{E}\left[\text{AncillaryMargin}_{s, r, t}\right]}_{\text{Net Spa/FTR + F\&B + Resort Spend}} - \underbrace{\text{DailyVarCost}_{c, s, t}}_{\text{Daily Energy/Utility/Buffet Cost}} \Big) - \underbrace{\text{CheckOutTurnoverCost}_{c}}_{\text{Fixed Deep-Clean & Linen Cost}}$$

Where:
- $\kappa_{\text{channel}(r)}$ is the distribution acquisition cost (`0.18` for Booking.com Genius, `0.15` for standard OTA, `0.018` for Direct Web IBE 3D-Secure POS, `0.00` for corporate wire transfer).
- $\mathbb{E}[\text{AncillaryMargin}_{s, r, t}]$ is the historical posterior mean net contribution margin per room-night for segment $s$ on rate plan $r$:
  $$\mathbb{E}[\text{AncillaryMargin}_{s, r, t}] = \sum_{d \in \{\text{Spa}, \text{FTR}, \text{AlaCarte}, \text{Market}, \text{AdventurePark}\}} \mathbb{E}[\text{Spend}_{s, d, t}] \cdot \text{GrossMarginPct}_d$$
- $\text{DailyVarCost}_{c, s, t}$ captures daily stay-over variable costs: included buffet food cost per expected guest (`recipe_cost_engine`), daily stay-over tidy labor (`14 mins`), and marginal M-Bus heating/cooling + domestic hot thermal water load (`kWh_per_night`).
- $\text{CheckOutTurnoverCost}_{c}$ captures the one-time departure deep-clean labor (`45–75 mins` for a 2+1 Villa) plus commercial laundry processing of sheets, duvet covers, and thermal bathrobes. Crucially, because $\text{CheckOutTurnoverCost}_{c}$ is incurred **once per stay regardless of $L$**, longer stays ($L \ge 4$) amortize turnover cost over more nights, naturally increasing net per-night profitability!

#### Bellman Equation & Shadow Price ($\pi_{c, t}$) Derivation
Using standard network revenue management decomposition over micro-periods $\delta t$ where at most one request arrives with probability $\lambda_{b} \delta t$:

$$V_{\tau}(\mathbf{x}) = \mathbb{E}_b \left[ \max_{u_b \in \{0, 1\}} \left\{ u_b \cdot \left( \text{NetGOP}(b) - \big( V_{\tau-1}(\mathbf{x}) - V_{\tau-1}(\mathbf{x} - \mathbf{A}_b) \big) \right) \right\} \right] + V_{\tau-1}(\mathbf{x})$$

where $\mathbf{A}_b$ is the incidence matrix consuming 1 unit of category $c$ (plus any parent/child linked physical units in the Lock-Off DAG) across nights $t \in \{t_a, \dots, t_a + L - 1\}$.

By first-order additive approximation of the value function gradient across nights $t$, the **Marginal Shadow Value (Bid Price) $\pi_{c, t}$** of the $x_{c,t}$-th unit of category $c$ on night $t$ is defined as:

$$\pi_{c, t}(x_{c,t}) \triangleq \frac{\partial V(\mathbf{x})}{\partial x_{c,t}} \approx V(\mathbf{x}) - V(\mathbf{x} - \mathbf{e}_{c,t})$$

#### Exact Lock-Off DAG Shadow-Price Coupling Rules (`Parent` $\leftrightarrow$ `Child A + Child B`)
At Narven Termal Kasaba, physical Lock-Off Villas (`Parent` $P$, e.g., `2+1 Grand Thermal Family Suite`) can be partitioned into `Child A` ($A$, `1+1 Deluxe Thermal Suite`) and `Child B` ($B$, `Thermal Studio`). The Bid-Price Solver enforces three non-negotiable physical coupling invariants on every night $t$:

1. **No-Arbitrage Parent Lower Bound**:
   Selling a Parent unit consumes both Child A and Child B physical spaces. Therefore, the shadow value of the Parent unit can never be less than the sum of its constituent children minus the acoustic door lock-off reconfiguration saving $\Delta \text{Cost}_{\text{lockoff}}$:
   $$\pi_{P, t} = \max\left( \pi_{P, t}^{(\text{intrinsic})},\; \pi_{A, t}^{(\text{intrinsic})} + \pi_{B, t}^{(\text{intrinsic})} - \Delta \text{Cost}_{\text{lockoff}} \right)$$
2. **Child Cannibalization Hurdle (Protecting Peak Family Demand)**:
   Conversely, selling a single Child unit $A$ on a high-demand weekend night breaks the Parent unit $P$, leaving an orphan Child $B$. Thus, the effective bid price required to accept a booking for Child $A$ alone is:
   $$\pi_{A, t}^{(\text{effective})} = \max\left( \pi_{A, t}^{(\text{intrinsic})},\; \pi_{P, t}^{(\text{intrinsic})} - \mathbb{E}[\text{NetRealizedValue}(B, t)] \right)$$
   If $\pi_{P, t}^{(\text{intrinsic})} = 14,000\text{ TRY}$ on a Friday night and the probability of selling the remaining Studio $B$ solo is only $0.40$ at a net value of $4,000\text{ TRY}$ ($\mathbb{E}[B] = 1,600\text{ TRY}$), then the hurdle for Child $A$ automatically jumps to $14,000 - 1,600 = 12,400\text{ TRY}$, preventing a cheap solo `1+1` booking from destroying a `2+1` family booking!
3. **Free-Upgrade Cascade Adjustment**:
   When a lower category $c_{\text{low}}$ (`1+1 Standard`) is approaching capacity while a higher category $c_{\text{high}}$ (`1+1 Thermal Jacuzzi`) has abundant surplus ($\pi_{c_{\text{high}}, t} < \pi_{c_{\text{low}}, t}$), the solver substitutes the shadow cost of an involuntary operational upgrade:
   $$\pi_{c_{\text{low}}, t}^{(\text{cascaded})} = \min\left( \pi_{c_{\text{low}}, t},\; \pi_{c_{\text{high}}, t} + \text{UpgradeFulfillmentCost}_{c_{\text{low}} \to c_{\text{high}}} \right)$$

---

### 2.3 Exact Rule Generating the 14-Bit `FPLOS` Binary Hurdle String

Legacy PMS and channel managers rely on blunt instruments: `MinLOS = 3` (which blocks a lucrative 2-night suite booking even if those 2 nights sit inside a 2-night orphan gap!) or `CTA` (Closed to Arrival, which blocks a 7-night high-yield guest just because they arrive on Saturday).

**Full-Pattern Length-of-Stay (`FPLOS`)** eliminates this bluntness. For every combination of `(Arrival Date t_a, Room Category c, Rate Plan r)`, Panoptesh evaluates each candidate length of stay $L \in \{1, 2, \dots, 14\}$ independently against the sum of daily shadow bid prices $\pi_{c, t}$:

$$\text{FPLOS}(t_a, L, r) = \mathbb{I}\left( \sum_{t=t_a}^{t_a + L - 1} \left(\text{NetRoomRate}_{r, t} + \mathbb{E}[\text{NetAncillaryMargin}_{r, t}] - \text{VariableTurnoverCost}_{c, L, t}\right) \ge \sum_{t=t_a}^{t_a + L - 1} \pi_{c, t} \right) \land \mathbb{I}\left( \min_{t \in [t_a, t_a+L-1]} x_{c,t} \ge 1 \right)$$

Where:
- $\mathbb{I}(\cdot) \in \{0, 1\}$ is the indicator function returning bit `1` (`OPEN` for length of stay $L$) or bit `0` (`CLOSED` for length of stay $L$).
- $\text{VariableTurnoverCost}_{c, L, t} = \text{DailyVarCost}_{c, s(r), t} + \frac{\text{CheckOutTurnoverCost}_c}{L}$ distributes the one-time departure deep-clean and laundry cost across each night of the $L$-night stay.
- Concatenating $\text{FPLOS}(t_a, 1, r), \text{FPLOS}(t_a, 2, r), \dots, \text{FPLOS}(t_a, 14, r)$ produces the **14-Bit Binary `FPLOS` String** (where index 1 is a 1-night stay and index 14 is a 14-night stay).

#### Worked Concrete Example of 14-Bit `FPLOS` Bitmask Generation (Thursday Arrival Ahead of Peak Bolu Weekend)
Suppose a guest searches for arrival on **Thursday, Nov 12 (`t_a = Thu`)** in a `1+1 Deluxe Thermal Suite`.
- **Daily Bid-Price Vector ($\pi_{c,t}$)**:
  - `Thu (Nov 12)`: $\pi = 2,200\text{ TRY}$ (Midweek surplus)
  - `Fri (Nov 13)`: $\pi = 7,800\text{ TRY}$ (Istanbul/Ankara weekend surge)
  - `Sat (Nov 14)`: $\pi = 8,400\text{ TRY}$ (Peak Saturday night)
  - `Sun (Nov 15)`: $\pi = 2,400\text{ TRY}$ (Sunday night drop-off)
  - `Mon–Wed (Nov 16–18)`: $\pi = 2,100\text{ TRY/night}$
- **Rate Plan Evaluation (`Discounted OTA Rate Plan r_ota`: Net Margin after Commission & Turnover = `4,900 TRY/night`)**:
  - **$L = 1$ (`Thu only`, 1 night)**: Net Value $= 4,900\text{ TRY}$ vs. Hurdle $\pi_{\text{Thu}} = 2,200\text{ TRY} \implies 4,900 \ge 2,200 \implies \text{Bit } 1 = \mathbf{1}$ (`OPEN`! Allows filling Thursday orphan night without touching Friday/Saturday!).
  - **$L = 2$ (`Thu–Fri`, 2 nights)**: Net Value $= 9,800\text{ TRY}$ vs. Hurdle $\pi_{\text{Thu}} + \pi_{\text{Fri}} = 2,200 + 7,800 = 10,000\text{ TRY} \implies 9,800 < 10,000 \implies \text{Bit } 2 = \mathbf{0}$ (`CLOSED`! Prevents discounting Friday night via a 2-night Thu–Fri stay).
  - **$L = 3$ (`Thu–Sat`, 3 nights)**: Net Value $= 14,700\text{ TRY}$ vs. Hurdle $2,200 + 7,800 + 8,400 = 18,400\text{ TRY} \implies 14,700 < 18,400 \implies \text{Bit } 3 = \mathbf{0}$ (`CLOSED`!).
  - **$L = 4$ (`Thu–Sun`, 4 nights)**: Net Value $= 19,600\text{ TRY}$ vs. Hurdle $18,400 + 2,400 = 20,800\text{ TRY} \implies 19,600 < 20,800 \implies \text{Bit } 4 = \mathbf{0}$ (`CLOSED`!).
  - **$L = 5$ (`Thu–Mon`, 5 nights)**: Net Value $= 24,500\text{ TRY}$ vs. Hurdle $20,800 + 2,100 = 22,900\text{ TRY} \implies 24,500 \ge 22,900 \implies \text{Bit } 5 = \mathbf{1}$ (`OPEN`! The surplus margin contributed on Thursday, Sunday, and Monday compensates for the weekend shadow price!).
  - **$L = 6\dots 14$**: Net Value exceeds cumulative hurdle $\implies \text{Bits } 6\dots 14 = \mathbf{1}$.
- **Resulting 14-Bit `FPLOS` String for Thursday Arrival on `r_ota`**: **`10001111111111`**!
  - Notice what `10001111111111` accomplishes that NO `MinLOS` restriction could ever express: a guest CAN book 1 night (Thursday only, filling the midweek hole) OR 5+ nights (absorbing Sunday/Monday distressed capacity alongside the weekend), but CANNOT book 2, 3, or 4 nights at the discounted rate plan to cherry-pick Friday and Saturday!
  - Meanwhile, on the higher-priced **Direct Web `BAR + Thermal Cure` Rate Plan (`r_direct`, Net Margin = `7,200 TRY/night`)**, $L=1\dots 14$ all clear the cumulative hurdle, yielding **`11111111111111`** (`Fully Open`).

---

### 2.4 Independent Open Pricing Across Room Classes, Lock-Off Children & Channels (`Duetto-Style Yielding`)

In legacy PMS/RMS platforms, all room types and rate plans are chained to a single rigid pyramid:
- `1+1 Suite = Studio BAR + 1,500 TRY`
- `2+1 Family Villa = 1+1 Suite + 2,500 TRY`
- `Early Bird / Non-Refundable = BAR - 15%`
- `Corporate / OTA Promo = BAR - 20%`

When weekend demand spikes to `98%`, if the Revenue Manager wants to shut off the `-20%` discount, they must manually close the rate plan (losing visibility on OTAs). Conversely, if `2+1 Family Villas` are 95% sold out during Turkish school break (`Ara Tatil`) while `Thermal Studios` are only 40% occupied, raising the base `BAR` to yield the Villas prices the Studios completely out of the solo/couple market.

#### Panoptesh Independent Open Pricing Formula
Panoptesh decouples every `(Room Class c, Rate Plan / Segment r, Distribution Channel k, Stay Date t)` cell so it floats dynamically between its **Shadow-Price Hurdle Floor** and its **Segment Willingness-to-Pay (`WTP`) Optimal Point**:

$$P_{c, r, k, t}^* = \text{Round}_{\text{Psych}}\left( \max\left\{ \frac{\pi_{c, t} + \text{VarCost}_{c, r, t} - \mathbb{E}[\text{AncillaryMargin}_{r, t}]}{1 - \kappa_k},\;\; P_{c, t}^{(\text{Anchor})} \cdot \left(1 + \delta_{c, t}^{(\text{ClassOcc})}\right) \cdot \left(1 - \theta_{r, k, t}^{(\text{OpenDiscount})}\right) \right\} \right)$$

Where:
1. **Dynamic Segment Discount Factor $\theta_{r, k, t}^{(\text{OpenDiscount})} \in [\theta_{\min}, \theta_{\max}]$**:
   Instead of a fixed `15%` discount for a member rate or OTA promotion, $\theta_{r, k, t}$ contracts toward $\theta_{\min}$ (e.g., `2%`) as the category's Bid-Price Stress Index $\sigma_{c,t} = \frac{\pi_{c,t}}{\pi_{c,\text{max}}}$ approaches `1.0` on peak Friday–Saturday nights, and expands toward $\theta_{\max}$ (e.g., `28%`) when $\sigma_{c,t} \to 0.2$ on Monday–Thursday midweek nights:
   $$\theta_{r, k, t}^{(\text{OpenDiscount})} = \theta_{r, \min} + (\theta_{r, \max} - \theta_{r, \min}) \cdot \left(1 - \sigma_{c, t}\right)^{\eta_r}$$
   Here, $\eta_r > 0$ is the segment fencing curvature parameter. Consequently, **no rate plan ever needs to be hard-closed (`Closed`) just to protect margin**, preserving 100% conversion funnel continuity and OTA algorithmic ranking while yielding maximum ADR when compression hits.
2. **Independent Room-Class Differential $\delta_{c, t}^{(\text{ClassOcc})}$**:
   Each room category $c$ floats independently based on its own remaining inventory curve relative to its unconstrained booking pace, subject only to a **Monotonic Hierarchy Guardrail** ($P_{\text{2+1 Villa}, t}^* \ge P_{\text{1+1 Suite}, t}^* + \Delta_{\text{min\_spread}}$) so a smaller unit is never publicly priced above a strictly superior larger unit on the same channel.

---

## 3. Solving the Bolu Weekend-Peak vs. Midweek-Trough Problem (`Split-Week Remainder & Midweek Thermal Cure Optimizer`)

### 3.1 Structural Root-Cause Analysis of the Bolu Midweek Trough

Narven Termal Kasaba sits in a unique geographic and contractual position:
- **Geographic Drive-Market Gravity**: Located in Bolu surrounded by pine forests right off the Istanbul–Ankara TEM highway, it is a **2.5-hour drive from Istanbul (16M+ population) and a 2-hour drive from Ankara (6M+ population)**. Friday afternoon to Sunday evening demand is extraordinarily inelastic and consistently reaches **`95%–99%` occupancy** year-round.
- **The Timeshare (`Devremülk`) Split-Week Multiplier**: Under the Timeshare Exchange & Usage Ledger (`research042`), fractional owners hold 7-night deeds (typically Friday-to-Friday or Monday-to-Monday). When an Istanbul or Ankara owner exercises a **Weekend Split (`Hafta Sonu Bölünmüş Kullanım`)**, they consume **Friday, Saturday, and Sunday nights (`3 nights`)**, leaving **Monday, Tuesday, Wednesday, and Thursday nights (`4 nights`)** as an orphan **`SPLIT_WEEK_REMAINDER`** in resort/pool inventory.
- **Resulting Asymmetry**: Without specialized algorithmic intervention, weekend occupancy sits at `98%` while Monday–Thursday occupancy drops to `42%–55%`, leaving hundreds of heated thermal suites, Ashvin Balneotherapy pools, mud-wrap beds, and FTR physical therapy cabins underutilized for 4 consecutive days every week!

```
TYPICAL BOLU HYBRID RESORT WEEKLY OCCUPANCY WITHOUT MIDWEEK YIELD ENGINE:
Occ %
100% ─── █████████                                           █████████ ─── 98% (Fri-Sat Peak)
 80% ─── █████████                                           █████████
 60% ─── █████████   ░░░░░░░░░   ░░░░░░░░░   ░░░░░░░░░       █████████
 45% ─── █████████   █████████   █████████   █████████       █████████ ─── 45% (Mon-Thu Trough)
         Fri - Sun   Mon Night   Tue Night   Wed Night       Thu Night
                     └───────────────────┬───────────────────────────┘
                        4-NIGHT SPLIT-WEEK ORPHAN REMAINDER WINDOW
                     (Target of Midweek Thermal Cure & Workation Solver)
```

### 3.2 The Midweek Orphan-Night & Thermal Cure Yield Engine

Rather than dumping public 1-night room-only rates on OTAs (which attracts zero incremental demand to Bolu on a Tuesday and merely erodes brand equity and corporate contracted rates), Panoptesh `Total-RMS` runs a specialized **Midweek Orphan-Night & Thermal Cure Yield Solver** that transforms perishable Monday–Thursday room + spa capacity into four fenced, high-contribution packages:

#### Package Archetype 1: `4-Night Midweek Thermal & FTR Medical Cure Package` (`Pazartesi–Cuma 4 Gece Termal Kür & Fizik Tedavi Paketi`)
- **Target Demographic**: Patients with chronic musculoskeletal conditions (lumbar/cervical disc herniation, osteoarthritis, fibromyalgia, post-op orthopedic rehabilitation) and preventive wellness guests.
- **Hard Operational Fencing**:
  - **Valid Check-In Days**: Sunday (`4N Sun–Thu`) or Monday (`4N Mon–Fri` checking out Friday at 11:00 AM right before the weekend surge arrives!).
  - **Strict `FPLOS` Bitmask**: `00011000000000` (Strictly 4 or 5 nights; zero weekend overlap).
- **Bundled Components & Ashvin Spa Co-Optimization**:
  - 4 Nights accommodation in `1+1 Thermal Suite` + Half-Board (`HB`) anti-inflammatory wellness buffet + Initial Physiatrist/Doctor Consultation + Daily 45-min Balneotherapy/Peloidotherapy (Thermal Mud) + 4 Sessions of Electrotherapy/Hydro-Kinesiotherapy in the Ashvin FTR Clinic.
  - **Joint Capacity Constraint**: The solver queries `ashvin_ftr_slot_availability` before opening package inventory on any Monday:
    $$Q_{\text{CurePkg}, w}^{\max} = \min\left( x_{\text{OrphanRooms}, w},\;\; \left\lfloor \frac{\text{AvailableFTRCabins}_{w} \times \text{OperatingHours}}{4\text{ sessions}} \right\rfloor \right)$$
  - Because an idle FTR physical therapist and an already-heated thermal pool have a **near-zero marginal variable cost** (`~380 TRY` in consumables/laundry per 4-day cure), bundling a `6,000 TRY` retail FTR cure into the midweek stay creates massive consumer perceived value while keeping the room's internal accounting allocation above the owner fiduciary floor!

#### Package Archetype 2: `Senior / Retiree (60+) Midweek Hydrotherapy & Forest Escape` (`Emekli & Kıdemli Misafir Hafta İçi Termal Keyif Paketi`)
- **Target Demographic**: Retirees from Istanbul, Ankara, Sakarya, Kocaeli, and Bursa who have 100% schedule flexibility and prefer serene, uncrowded thermal pools away from weekend family crowds.
- **Hard Operational Fencing**:
  - Requires at least 1 registered guest per room aged $\ge 60$ verified automatically via **MERNİS / T.C. Kimlik Date-of-Birth check** at booking/check-in.
  - Includes optional **Round-Trip Luxury Coach Transfer (`Narven Termal Ekspres`)** departing Istanbul (Kadıköy/Mecidiyeköy) and Ankara (AŞTİ/Söğütözü) on Monday morning at 09:30 and returning Friday afternoon at 14:00, eliminating the #1 barrier for senior guests (highway driving in winter).

#### Package Archetype 3: `Remote-Work "Forest Workation" 4-Night Villa Bundle` (`Orman İçi Uzaktan Çalışma & Wellness Paketi`)
- **Target Demographic**: Tech, finance, and consulting professionals in Istanbul/Ankara working hybrid/remote schedules (`Mon–Thu`), often traveling with a spouse/young child.
- **Bundled Value-Adds (Near-Zero Marginal Cost)**:
  - Dedicated VLAN high-priority symmetric fiber Wi-Fi profile (`100 Mbps guaranteed`), ergonomic desk chair & 27-inch USB-C monitor delivered to the `1+1` or `2+1` suite by IT/Bellboy, unlimited co-working lounge coffee/tea pass, and evening thermal pool access after 17:30.

#### Package Archetype 4: `Corporate Offsite & Management Retreat Midweek DDP` (`Hafta İçi Kurumsal Strateji & Lansman Paketi`)
- **Target Demographic**: 15–80 person corporate leadership teams from Istanbul/Ankara industrial zones (Gebze, OSTİM, Maslak, Levent) seeking a midweek strategy retreat (`Mon–Wed` or `Tue–Thu`).
- **Dynamic Pricing Logic**: Automatically discounts meeting room rental to `0 TRY` when contracted midweek room-nights exceed $N \ge 15$ and Banquet `DDP` (2 Coffee Breaks + Lunch + Gala/Group Dinner) clears the kitchen gross margin hurdle.

---

### 3.3 Mathematical Formulation of the Midweek Package Price & Variable-Cost Floor Solver

For any midweek orphan window $W = \{t_{\text{Mon}}, t_{\text{Tue}}, t_{\text{Wed}}, t_{\text{Thu}}\}$ of length $L = 4$, let $U_c(W)$ denote the projected unsold orphan rooms in category $c$ after accounting for baseline transient demand and owner bookings.

#### Step 1: Exact Marginal Variable Cost Floor ($\text{MVC}_{c, \text{pkg}}(W)$)
The absolute mathematical floor below which a 4-night midweek package can **never** be priced is the sum of true incremental cash outflows caused by occupying the unit rather than leaving it vacant in setback mode:

$$\text{MVC}_{c, \text{pkg}}(W) = \underbrace{C_{\text{HK\_Turn}, c} + 3 \cdot C_{\text{HK\_Stayover}, c}}_{\text{Housekeeping Labor & Amenities}} + \underbrace{C_{\text{Laundry}, c}(N_{\text{pax}})}_{\text{Linen + Thermal Robes}} + \underbrace{4 \cdot \Delta E_{\text{M-Bus}, c}(T_{\text{ambient}}) \cdot p_{\text{kWh}}}_{\text{Incremental Heating & Thermal Water}} + \underbrace{4 \cdot N_{\text{pax}} \cdot C_{\text{Food}, \text{board}}}_{\text{Recipe-Indexed F\&B Cost}} + \underbrace{C_{\text{SpaConsumables}, \text{pkg}}}_{\text{Mud/Oil/Disposable Cost}}$$

Where:
- $\Delta E_{\text{M-Bus}, c}(T_{\text{ambient}})$ is the incremental thermal heating energy required to raise unit $c$ from vacant frost-protection setback (`15°C`) to occupied comfort (`23°C`) at forecasted Bolu outdoor temperature $T_{\text{ambient}}$, plus $0.45\text{ m}^3/\text{day}$ of $42^\circ\text{C}$ geothermal water draw.
- **Cluster Consolidation Energy Rule**: If an entire physical building block $B_k$ is currently `0%` occupied for Monday–Thursday, opening the *first* room in block $B_k$ incurs a block-level circulation pump and riser heat-loss overhead $C_{\text{BlockStartup}, B_k}$. Therefore, the physical room assignment optimizer (`research041`) herds all midweek bookings into **already-active thermal blocks first**, keeping $\Delta E_{\text{M-Bus}, c}$ at pure room-level marginal cost!

#### Step 2: Revenue-Maximizing Bundle Price Optimization ($P_{\text{pkg}}^*$)
Given the segment's midweek willingness-to-pay distribution $S_{\text{pkg}}(P) = \mathbb{P}(\text{WTP} \ge P)$ and arrival intensity $\Lambda_{\text{pkg}}(W)$, the solver selects the 4-night package price $P_{\text{pkg}}^*$ that maximizes total expected midweek net contribution while respecting the fiduciary owner floor $F_{\text{owner}, c}(W)$:

$$P_{\text{pkg}}^* = \arg\max_{P \ge \max\left(\text{MVC}_{c,\text{pkg}}(W) + \sum_{t \in W} \pi_{c,t},\; F_{\text{owner}, c}(W)\right)} \min\left( U_c(W),\; \Lambda_{\text{pkg}}(W) \cdot S_{\text{pkg}}(P) \right) \cdot \Big( P \cdot (1 - \kappa) + \mathbb{E}[\text{ExtraSpend}_{\text{pkg}}] - \text{MVC}_{c, \text{pkg}}(W) \Big)$$

By solving the first-order condition $\frac{\partial \mathbb{E}[\text{GOP}]}{\partial P} = 0$, the optimal package price satisfies the classic inverse-hazard markup over the total shadow + variable cost floor:

$$P_{\text{pkg}}^* = \frac{\text{MVC}_{c, \text{pkg}}(W) + \sum_{t \in W} \pi_{c, t} - \mathbb{E}[\text{ExtraSpend}_{\text{pkg}}]}{1 - \kappa} + \frac{S_{\text{pkg}}(P_{\text{pkg}}^*)}{\left| S'_{\text{pkg}}(P_{\text{pkg}}^*) \right|}$$

#### Step 3: Fiduciary Allocation Between Resort Ancillary Centers & Timeshare Rental Pool (`research042` Link)
When a 4-Night Midweek Thermal Cure Package is sold for $P_{\text{pkg}}^* = 24,000\text{ TRY}$ inside a unit belonging to the **Timeshare Owner Rental Pool**, how is the revenue split between the **Room Pool** (which pays the `Devremülk` owner their contractual share) and the **Ashvin Thermal Spa / F&B Departments**?
- **Proportional Standalone Fair-Market Value (`FMV`) Allocation Rule (IFRS 15 / VUK Compliant)**:
  Let $V_{\text{Room}}$, $V_{\text{HB\_Food}}$, and $V_{\text{SpaCure}}$ be the standalone rack prices of the 4-night midweek room, 4-night Half-Board dining, and the 4-day FTR cure package respectively, with total standalone sum $V_{\text{Total}} = V_{\text{Room}} + V_{\text{HB\_Food}} + V_{\text{SpaCure}}$.
  The package discount is allocated proportionally across components, **subject to a hard floor** where the Room allocation $\text{Alloc}_{\text{Room}}$ can never fall below the Owner Rental Pool Contractual Minimum Rate $R_{\text{min\_deed}, c}$ unless the Resort Management Company explicitly credits the difference from its Spa marketing subsidy budget (`resort_subsidy_topup_try`). This guarantees **zero owner disputes** while filling midweek rooms!

---

## 4. MICE, Congress & Sports Camp *BlockBuster* Total-GOP Displacement Calculator & Competitor Rate Shopper

At Narven Termal Kasaba, the Sales & MICE Department regularly receives high-volume group requests:
- **National Medical & Pharmaceutical Congresses** (`80–250 rooms`, often requesting Thursday–Sunday or Friday–Monday).
- **Corporate Dealer Launches & Annual Strategy Summits** (`50–150 rooms`).
- **Pre-Season Professional Football & Basketball High-Altitude Training Camps** (`35–60 rooms` for `10–14 nights` in summer/pre-season utilizing Bolu's `850m–1,200m` forest altitude and sports pitches).

When a Group Sales Manager requests `80 rooms` across **Thursday, Friday, and Saturday nights (`3 nights = 240 room-nights`)**, accepting the group at a discounted corporate room rate during a high-demand weekend **displaces high-paying transient families and `Devremülk` rental pool bookings**. Conversely, rejecting the group forfeits high-margin **Daily Delegate Package (`DDP`) coffee breaks, gala dinners, AV/ballroom rental, and Thursday night shoulder occupancy**.

### 4.1 Mathematical Mechanics of the *BlockBuster* Total-GOP Displacement Solver

Given a proposed group block $G$ requesting $M_{c, t}$ rooms in category $c$ across nights $t \in \mathcal{T}_G$ with historical segment wash factor $\psi_s \in (0, 1]$ (such that expected materialized pickup is $\tilde{M}_{c, t} = (1 - \psi_s) M_{c, t}$):

#### Step 1: Exact Transient Room Displacement Integral
Let $D_{c, t} \sim \text{NegBin}(\mu_{c, t}, r_{c, t})$ denote the remaining unconstrained transient demand distribution for category $c$ on night $t$, and let $x_{c, t}$ be the remaining unsold capacity before accepting the group.
If we remove $\tilde{M}_{c, t}$ units for the group, the expected number of **Displaced Transient Room-Nights ($\Delta N_{c, t}^{(\text{disp})}$)** on night $t$ is:

$$\Delta N_{c, t}^{(\text{disp})} = \mathbb{E}\left[ \min\left( D_{c, t},\; x_{c, t} \right) \right] - \mathbb{E}\left[ \min\left( D_{c, t},\; \max(0, x_{c, t} - \tilde{M}_{c, t}) \right) \right]$$

Crucially, because displaced transient guests would have booked multi-night stays (e.g., a Friday–Sunday 2-night weekend stay blocked because Saturday is taken by the group), the solver integrates the exact **Multi-Night Bid-Price Integral** across the step-function shadow value curve $\pi_{c, t}(k)$ for the $k$-th unit removed:

$$\text{DisplacedTransientNetGOP}(G) = \sum_{t \in \mathcal{T}_G} \sum_{c=1}^C \sum_{k=1}^{\tilde{M}_{c, t}} \pi_{c, t}\left(x_{c, t} - k + 1\right)$$

Because $\pi_{c, t}(k)$ is already computed **net of OTA commissions, inclusive of transient ancillary spend (Ashvin Spa + À-La-Carte), and net of transient housekeeping/utility costs**, this single summation captures the true economic opportunity cost of the displaced rooms!

---

### 4.2 Complete Worked Numerical Walkthrough: 80-Room, 3-Night Medical Congress Block (`Thu–Sat`)

Let us walk through an exact, line-by-line production evaluation for a proposed **Turkish Orthopedics & Traumatology Association Regional Congress** at Narven Termal Kasaba:

- **Group Parameters**:
  - **Dates**: Thursday, Nov 19 – Sunday, Nov 22 (`3 nights`: `Thu`, `Fri`, `Sat` nights).
  - **Contracted Block**: `80 rooms/night` in `1+1 Deluxe Thermal Suites` (`240 gross room-nights`).
  - **Segment Wash Factor ($\psi_{\text{MedCongress}}$)**: `5.0%` historical wash $\implies$ Expected materialized pickup: **`76 rooms/night` (`228 materialized room-nights`; `114 single-occupancy doctors + 38 double-occupancy = 190 delegates`)**.
  - **Proposed Group Room Rate (Bed & Breakfast `BB`)**: **`5,200 TRY / room / night`** (Net of VAT, direct corporate invoice $\implies \mathbf{0\%\text{ OTA Commission}}$).
  - **Proposed MICE Banquet & DDP Package (`190 Delegates x 3 Days`)**:
    - Daily Delegate Package (`DDP`: 2 Artisanal Coffee Breaks + Open-Buffet Congress Lunch + Main Ballroom & 3 Breakout Halls + Fiber AV/LED Wall Package): **`1,850 TRY / delegate / day`** (`570 delegate-days`).
    - Friday Night Pharma-Sponsored Gala Dinner (`190 pax` set menu + live music): **`2,400 TRY / pax`**.

#### Table 4.1: Side-by-Side Total-GOP Displacement Ledger (`Group Proposal` vs. `Displaced Transient Counterfactual`)

| Line Item | Mathematical Basis / Operational Breakdown | Displaced Transient Baseline (TRY) | Proposed 80-Room Medical Congress (TRY) | Net GOP Delta (`Group - Transient`) (TRY) |
| :--- | :--- | ---: | ---: | ---: |
| **1. Room Inventory & Pickup** | | | | |
| Materialized Room-Nights (`Thu / Fri / Sat`) | Group: `76 + 76 + 76 = 228 RN`<br>Displaced Transient: `Thu: 12 RN` (surplus!), `Fri: 68 RN`, `Sat: 74 RN` = **`154 Displaced RN`** | `154 RN` (`74 RN` unsold on Thu/Fri!) | `228 RN` (`+74 Incremental Midweek/Shoulder RN`) | `+74 RN` Occupied |
| **2. Gross Room Revenue** | | | | |
| Gross Room Revenue (Excl. VAT) | Transient ADR: `Thu 6,000`, `Fri 8,800`, `Sat 9,400 TRY`<br>Group Rate: `228 RN × 5,200 TRY` | `1,366,000 TRY` | `1,185,600 TRY` | `-180,400 TRY` |
| **3. Distribution & Channel Acquisition Costs** | | | | |
| OTA Commissions (`Booking.com`/`Expedia`/`Odamax`) & POS Fees | Transient Mix: `55% OTA (@ 17% comm) + 45% Direct (@ 1.8% POS)` = `10.16% blended`<br>Group: Direct Bank Wire (`0.00%`) | `-138,786 TRY` | `0 TRY` | **`+138,786 TRY` (Saved Commissions!)** |
| **Net Room Revenue (After Acquisition Cost)** | | **`1,227,214 TRY`** | **`1,185,600 TRY`** | **`-41,614 TRY`** |
| **4. F&B & MICE Banquet Net Contribution** | | | | |
| Congress `DDP` Revenue (`570 delegate-days × 1,850 TRY`) | `2 Coffee Breaks + Lunch + Hall/AV` | `0 TRY` | `1,054,500 TRY` | `+1,054,500 TRY` |
| Congress `DDP` Variable Cost (`Food Cost + Casual Stewards + Hall HVAC`) | Recipe Food Cost `410 TRY/pax/day` + Casual Banquet Staff & Energy `115 TRY/pax/day` = `525 TRY/pax/day` (`71.6% Margin`) | `0 TRY` | `-299,250 TRY` | `-299,250 TRY` |
| Friday Pharma Gala Dinner Net Margin (`190 pax × 2,400 TRY`) | Gross `456,000 TRY` less Recipe & Staff Cost (`740 TRY/pax = 140,600 TRY`, `69.2% Margin`) | `0 TRY` | `+315,400 TRY` | `+315,400 TRY` |
| Displaced Transient Half-Board Upgrade & À-La-Carte Dining Margin | `154 Displaced RN × 2.4 pax × 680 TRY/pax/day net F&B margin` | `+251,328 TRY` | `+42,560 TRY` *(Lobby Bar / Late Night Doctor Spend)* | `-208,768 TRY` |
| **Net F&B + MICE Department Contribution** | | **`+251,328 TRY`** | **`+1,113,210 TRY`** | **`+861,882 TRY`** |
| **5. Ashvin Thermal Spa & FTR Clinic Net Contribution** | | | | |
| Thermal Massage, Mud Wraps & VIP Family Hamam Rentals | Transient Families (`154 RN`): High Spa spend (`890 TRY net margin/RN`)<br>Congress Doctors (`228 RN`): In lectures all day; low Spa spend (`190 TRY net margin/RN`) | `+137,060 TRY` | `+43,320 TRY` | **`-93,740 TRY` (Spa Crowd-Out!)** |
| **6. Variable Room Operating Costs (`Housekeeping + Laundry + M-Bus Energy`)** | | | | |
| Included Breakfast Food Cost (`recipe_cost_engine`) | Transient (`154 RN × 2.65 pax = 408 pax-days × 185 TRY`)<br>Group (`190 pax × 3 days = 570 pax-days × 185 TRY`) | `-75,480 TRY` | `-105,450 TRY` | `-29,970 TRY` |
| Housekeeping Turnaround, Stay-Over Labor & Bathrobe Laundry | Transient: `77 check-outs × 520 TRY + 77 stay-overs × 160 TRY`<br>Group: `76 check-outs × 440 TRY (lower occupancy wear) + 152 stay-overs × 140 TRY` | `-52,360 TRY` | `-54,720 TRY` | `-2,360 TRY` |
| Marginal M-Bus District Heating & Hot Thermal Water (`kWh`) | Transient (`154 RN × 145 TRY/night`) vs Group (`228 RN × 115 TRY/night` — fewer family tub fills) | `-22,330 TRY` | `-26,220 TRY` | `-3,890 TRY` |
| **Total Variable Room Operating Cost** | | **`-150,170 TRY`** | **`-186,390 TRY`** | **`-36,220 TRY`** |
| **7. TOTAL RESORT NET GOP CONTRIBUTION (`BOTTOM LINE`)** | **Sum of Net Room + Net F&B/MICE + Net Spa - Variable Ops** | **`1,465,432 TRY`** | **`2,155,740 TRY`** | **`+690,308 TRY` (`ACCEPT!`)** |

#### Minimum Break-Even (Walk-Away) Group Room Rate Derivation
What is the absolute minimum room rate $R_{\text{group}}^{\min}$ per night below which the Sales Manager must reject the group?
Setting $\text{NetGOP}_{\text{Group}}(R_{\text{group}}^{\min}) = \text{NetGOP}_{\text{DisplacedTransient}} = 1,465,432\text{ TRY}$:

$$R_{\text{group}}^{\min} = \frac{\text{NetGOP}_{\text{DisplacedTransient}} - \text{NetF\&B\_MICE}_{\text{Group}} - \text{NetSpa}_{\text{Group}} + \text{VarOpsCost}_{\text{Group}}}{\text{MaterializedRoomNights}_{\text{Group}} \cdot (1 - \kappa_{\text{group}})}$$

$$R_{\text{group}}^{\min} = \frac{1,465,432 - 1,113,210 - 43,320 + 186,390}{228 \times 1.00} = \frac{495,292\text{ TRY}}{228\text{ RN}} = \mathbf{2,172.33\text{ TRY / room / night}}$$

- **Sales Manager Strategic Output**:
  1. **Walk-Away Floor Rate**: **`2,173 TRY / night`** (assuming full DDP & Gala Dinner are contracted).
  2. **Target Recommended Rate (`25% GOP Cushion`)**: **`4,950 TRY / night`** (The proposed `5,200 TRY` clears the target by `+250 TRY/night`, generating **`+690,308 TRY` net incremental GOP** for the resort!).
  3. **Alternative Midweek Shifting Bonus Counter-Offer**: The solver automatically informs the Sales Manager: *"If you persuade the Congress Organizer to shift arrival 3 days earlier to **Monday–Thursday (`Nov 16–19`)**, transient weekend displacement drops from `1,465,432 TRY` to `312,000 TRY`, increasing Resort Net GOP Delta from **`+690,308 TRY` to `+1,843,740 TRY`**! You are authorized to offer the organizer a **`3,900 TRY/night` room rate (`-25% discount`) + Free Presidential Suite Upgrade** if they move to Monday–Thursday!"*

---

### 4.3 Regional Thermal & Nature Resort Competitor Rate-Shopping Radar

A standard city hotel rate shopper scrapes 1-night Room-Only (`RO`) or Bed-and-Breakfast (`BB`) rates for 2 adults. In the Turkish thermal and weekend nature resort market surrounding Narven Termal Kasaba, scraping 1-night `BB` rates is useless unless rates are normalized across **Board Basis (`BB`, `HB`, `FB+`), Family Child Occupancy (`2 Adults + 1 Child (8 yr) + 1 Infant (3 yr)`), Thermal Access Inclusions, and Multi-Night `LOS` (`2N Weekend` vs `4N Midweek`)**.

#### Monitored Regional Competitor Set (`CompSet`)
1. **Bolu / Abant / Karacasu Corridor (Direct Geographic & Thermal Competitors)**:
   - *Gazelle Resort & Spa (Bolu)*, *Büyük Abant Oteli*, *Abant Palace Hotel*, *Karpalas City Hotel & Spa*, *VonResort Abant*.
2. **Kızılcahamam / Beypazarı / Haymana Corridor (Ankara Drive-Market Thermal Competitors)**:
   - *Çam Thermal Resort & Spa (Kızılcahamam)*, *Eliz Hotel Convention Center Thermal Spa*, *Patalya Thermal Resort*, *Grannos Thermal Hotel*.
3. **Sapanca / Kartepe / Afyon Corridor (Istanbul Weekend & Destination Thermal Benchmarks)**:
   - *NG Sapanca Wellness & Convention*, *Elite World Grand Sapanca*, *NG Afyon Wellness & Convention*, *Akrones Thermal Spa Convention (Afyon)*, *İkbal Thermal Hotel & Spa*.

#### Board-Basis & Occupancy Normalization Equation
When comparing a competitor's scraped rate $P_{\text{comp}, j, t}$ (e.g., *Çam Thermal* selling on Half-Board `HB` with 2 free children under 12) against Narven's `1+1 Suite` sold on `BB` or `RO`, Panoptesh computes the **Normalized Like-for-Like Effective Rate ($\hat{P}_{\text{comp}, j, t}^{(\text{norm})}$)**:

$$\hat{P}_{\text{comp}, j, t}^{(\text{norm})} = P_{\text{comp}, j, t}^{(\text{scraped})} - \Delta V_{\text{Board}}\left(\text{Board}_j \to \text{Board}_{\text{Narven}}\right) - \Delta V_{\text{Sqm}}\left(\text{Sqm}_j \to \text{Sqm}_{\text{Narven}}\right) - \Delta V_{\text{ChildPolicy}}(j)$$

#### Automated Parity Undercut & Wholesale Bedbank Leakage Detector
Wholesale tour operators (`ETS Tur`, `Jolly Tur`, `Setur`, `Tatilbudur`) and B2B bedbanks (`Hotelbeds`, `RateHawk`, `WebBeds`) frequently receive contracted net rates meant solely for bundled offline/charter packages, and illegally leak them onto meta-search engines (`Google Hotel Ads`, `Trivago`, `Tripadvisor`, `Odamax`) below Narven's Direct Web IBE price.
- Every 30 minutes across the top 60 compression/high-volume dates, the Rate-Shopping Radar executes headless residential-proxy probes across **Desktop Public, Mobile App Logged-In (`Booking Genius Level 3`, `Expedia OneKey Silver`), and Domestic IP (`TR`) vs GCC/European IP (`DE`/`SA`)**.
- Whenever an unauthorized undercut exceeding `1.5%` is detected:
  1. It captures a **cryptographically timestamped DOM + screenshot proof bundle** (`parity_violation_evidence_url`).
  2. It identifies the leaking wholesaler via the **Sub-Cent Rate Canary Watermark** (e.g., wholesaler net contracts include specific `.14`, `.27`, `.43` kuruş/EUR-cent watermarks or unique room-rate-plan code mappings).
  3. It automatically fires a **Channel Manager Temporary Rate-Plan Block (`CTA` / Stop-Sell)** on the offending wholesaler's B2B feed if the undercut exceeds `5%` for $> 2$ hours, while notifying the Director of Revenue via Slack/WhatsApp.

---

## 5. Production PostgreSQL DDL Schema (7 Core Tables) & Retrospective Architectural Reasoning

### 5.1 Complete Production SQL DDL

```sql
-- =============================================================================
-- PANOPTESH TOTAL-RMS: OPEN PRICING, 14-BIT FPLOS, MIDWEEK CURE & DISPLACEMENT
-- Migration: 043_total_rms_fplos_open_pricing_displacement.sql
-- Target Engine: PostgreSQL 16+ (Native Range Types, Bit Strings, JSONB)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- 1. rms_demand_regrets_log
-- Captures web IBE search denials, step-2/step-3 price regrets, CRO voice quote
-- rejections, and waitlist requests to feed the EM Unconstraining Engine.
-- -----------------------------------------------------------------------------
CREATE TABLE rms_demand_regrets_log (
    regret_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    observed_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    channel_code                VARCHAR(32) NOT NULL CHECK (
                                    channel_code IN ('DIRECT_WEB_IBE', 'MOBILE_APP', 'CRO_VOICE', 'OTA_ARI_PROBE', 'WALK_IN', 'WHATSAPP_BOT')
                                ),
    session_fingerprint_hash    VARCHAR(64) NOT NULL,
    guest_profile_id            UUID,
    cro_quote_card_id           UUID,
    requested_checkin_date      DATE NOT NULL,
    requested_checkout_date     DATE NOT NULL,
    requested_los_nights        SMALLINT GENERATED ALWAYS AS (requested_checkout_date - requested_checkin_date) STORED,
    lead_time_days              SMALLINT NOT NULL,
    requested_room_class_id     UUID NOT NULL,
    adults_count                SMALLINT NOT NULL DEFAULT 2 CHECK (adults_count >= 1),
    children_count              SMALLINT NOT NULL DEFAULT 0 CHECK (children_count >= 0),
    children_ages_years         SMALLINT[] NOT NULL DEFAULT '{}',
    event_classification        VARCHAR(32) NOT NULL CHECK (
                                    event_classification IN (
                                        'CAPACITY_DENIAL_SOLD_OUT',
                                        'HURDLE_DENIAL_FPLOS',
                                        'HURDLE_DENIAL_CTA_CTD',
                                        'PRICE_REGRET_STEP2_ABANDON',
                                        'PRICE_REGRET_CRO_TOO_HIGH',
                                        'CONVERTED_COMPARISON_NOISE'
                                    )
                                ),
    quoted_gross_rate_per_night NUMERIC(12, 2),
    quoted_currency_code        CHAR(3) NOT NULL DEFAULT 'TRY',
    active_fplos_bitmask_14     BIT(14),
    active_bid_price_sum_try    NUMERIC(12, 2),
    dedup_attribution_weight    NUMERIC(5, 4) NOT NULL DEFAULT 1.0000 CHECK (dedup_attribution_weight BETWEEN 0.0000 AND 1.0000),
    cro_rejection_reason_code   VARCHAR(48),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_regrets_valid_dates CHECK (requested_checkout_date > requested_checkin_date)
);

CREATE INDEX idx_rms_regrets_lookup
    ON rms_demand_regrets_log (property_id, requested_checkin_date, requested_room_class_id, event_classification)
    WHERE dedup_attribution_weight > 0;

CREATE INDEX idx_rms_regrets_session_dedup
    ON rms_demand_regrets_log (property_id, session_fingerprint_hash, observed_at DESC);

-- -----------------------------------------------------------------------------
-- 2. rms_bid_price_vectors
-- Stores the Stochastic Dynamic Programming (SDP) marginal shadow values (pi_{c,t})
-- and Lock-Off DAG coupled bid-price steps per room category and stay night.
-- -----------------------------------------------------------------------------
CREATE TABLE rms_bid_price_vectors (
    bid_vector_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    stay_date                   DATE NOT NULL,
    room_class_id               UUID NOT NULL,
    solver_run_id               UUID NOT NULL,
    computed_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    physical_authorized_cap     SMALLINT NOT NULL CHECK (physical_authorized_cap >= 0),
    remaining_unsold_units      SMALLINT NOT NULL,
    timeshare_split_remainders  SMALLINT NOT NULL DEFAULT 0,
    unconstrained_demand_mean   NUMERIC(8, 2) NOT NULL,
    unconstrained_demand_std    NUMERIC(8, 2) NOT NULL,
    -- Marginal shadow value of the next unit (pi_{c,t}) in TRY
    marginal_bid_price_try      NUMERIC(12, 2) NOT NULL CHECK (marginal_bid_price_try >= 0),
    -- Pre-coupled intrinsic bid price before Lock-Off DAG adjustment
    intrinsic_bid_price_try     NUMERIC(12, 2) NOT NULL,
    lockoff_coupling_rule_applied VARCHAR(32) NOT NULL DEFAULT 'NONE' CHECK (
                                    lockoff_coupling_rule_applied IN (
                                        'NONE',
                                        'PARENT_SUM_LOWER_BOUND',
                                        'CHILD_CANNIBALIZATION_GUARD',
                                        'FREE_UPGRADE_CASCADE_CAP'
                                    )
                                ),
    -- Step-function array for group displacement integration: [{"unit_k": 1, "pi_try": 8400.00}, ...]
    step_curve_gradient_jsonb   JSONB NOT NULL DEFAULT '[]'::jsonb,
    marginal_var_cost_daily_try NUMERIC(10, 2) NOT NULL,
    checkout_turnover_cost_try  NUMERIC(10, 2) NOT NULL,
    stress_index_sigma          NUMERIC(5, 4) NOT NULL CHECK (stress_index_sigma BETWEEN 0.0000 AND 1.0000),
    is_active_production        BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (property_id, stay_date, room_class_id, solver_run_id)
);

CREATE UNIQUE INDEX uq_rms_active_bid_vector
    ON rms_bid_price_vectors (property_id, stay_date, room_class_id)
    WHERE is_active_production = TRUE;

-- -----------------------------------------------------------------------------
-- 3. rms_fplos_hurdle_matrix
-- Stores the exact 14-bit Full-Pattern Length-of-Stay (FPLOS) binary string
-- pushed to Booking.com, Expedia, Direct Web IBE, and CRO per (Date, Class, Rate).
-- -----------------------------------------------------------------------------
CREATE TABLE rms_fplos_hurdle_matrix (
    fplos_matrix_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    arrival_date                DATE NOT NULL,
    room_class_id               UUID NOT NULL,
    rate_plan_id                UUID NOT NULL,
    bid_vector_id               UUID NOT NULL REFERENCES rms_bid_price_vectors(bid_vector_id) ON DELETE CASCADE,
    -- Bit 1 (leftmost) = 1-night stay, Bit 14 (rightmost) = 14-night stay
    -- Example: B'10001111111111' allows 1N or 5N..14N, blocks 2N, 3N, 4N
    fplos_bitmask_14            BIT(14) NOT NULL DEFAULT B'11111111111111',
    closed_to_arrival_cta       BOOLEAN NOT NULL DEFAULT FALSE,
    closed_to_departure_ctd     BOOLEAN NOT NULL DEFAULT FALSE,
    derived_fallback_min_los    SMALLINT NOT NULL DEFAULT 1 CHECK (derived_fallback_min_los BETWEEN 1 AND 14),
    derived_fallback_max_los    SMALLINT NOT NULL DEFAULT 14 CHECK (derived_fallback_max_los BETWEEN 1 AND 30),
    published_gross_rate_try    NUMERIC(12, 2) NOT NULL,
    net_effective_room_rate_try NUMERIC(12, 2) NOT NULL,
    expected_ancillary_gop_try  NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    channel_commission_pct      NUMERIC(5, 4) NOT NULL DEFAULT 0.0000,
    last_ari_pushed_at          TIMESTAMPTZ,
    ari_push_content_hash       VARCHAR(64),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, arrival_date, room_class_id, rate_plan_id)
);

CREATE INDEX idx_rms_fplos_ari_sync
    ON rms_fplos_hurdle_matrix (property_id, arrival_date, room_class_id);

-- -----------------------------------------------------------------------------
-- 4. rms_open_pricing_rules
-- Governs Duetto-style independent floating modifiers across segments, channels,
-- room categories, and stress index regimes without hard-closing rate plans.
-- -----------------------------------------------------------------------------
CREATE TABLE rms_open_pricing_rules (
    open_rule_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    rate_plan_id                UUID NOT NULL,
    channel_code                VARCHAR(32) NOT NULL,
    room_class_id               UUID, -- NULL means applies to all classes unless overridden
    segment_code                VARCHAR(32) NOT NULL,
    min_discount_pct            NUMERIC(5, 4) NOT NULL DEFAULT 0.0200 CHECK (min_discount_pct BETWEEN -0.5000 AND 0.8000),
    max_discount_pct            NUMERIC(5, 4) NOT NULL DEFAULT 0.2500 CHECK (max_discount_pct >= min_discount_pct),
    elasticity_curvature_eta    NUMERIC(5, 2) NOT NULL DEFAULT 1.80 CHECK (elasticity_curvature_eta > 0),
    commission_take_rate_kappa  NUMERIC(5, 4) NOT NULL DEFAULT 0.0000 CHECK (commission_take_rate_kappa BETWEEN 0.0000 AND 0.5000),
    expected_spa_margin_per_rn  NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    expected_fnb_margin_per_rn  NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    psych_rounding_rule         VARCHAR(24) NOT NULL DEFAULT 'NEAREST_50_TRY' CHECK (
                                    psych_rounding_rule IN ('NONE', 'NEAREST_10_TRY', 'NEAREST_50_TRY', 'NEAREST_100_TRY', 'END_IN_90_TRY')
                                ),
    max_intraday_change_pct     NUMERIC(5, 4) NOT NULL DEFAULT 0.1500,
    autopilot_mode              VARCHAR(16) NOT NULL DEFAULT 'AUTOPILOT' CHECK (
                                    autopilot_mode IN ('AUTOPILOT', 'COPILOT_APPROVAL', 'MANUAL_LOCKED')
                                ),
    is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. rms_midweek_orphan_bundles
-- Dynamic Monday-Thursday Split-Week Remainder & Thermal Cure Package Optimizer.
-- Co-optimizes orphan midweek room inventory with Ashvin Spa / FTR capacity.
-- -----------------------------------------------------------------------------
CREATE TABLE rms_midweek_orphan_bundles (
    orphan_bundle_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    midweek_monday_date         DATE NOT NULL,
    midweek_friday_checkout     DATE NOT NULL,
    room_class_id               UUID NOT NULL,
    bundle_archetype            VARCHAR(40) NOT NULL CHECK (
                                    bundle_archetype IN (
                                        'THERMAL_FTR_CURE_4N',
                                        'SENIOR_60PLUS_HYDRO_4N',
                                        'FOREST_WORKATION_4N',
                                        'CORPORATE_OFFSITE_DDP_3N'
                                    )
                                ),
    projected_split_week_orphans SMALLINT NOT NULL DEFAULT 0,
    ashvin_ftr_max_package_cap  SMALLINT NOT NULL DEFAULT 0,
    authorized_bundle_inventory SMALLINT NOT NULL CHECK (authorized_bundle_inventory >= 0),
    marginal_var_cost_4n_try    NUMERIC(12, 2) NOT NULL,
    cumulative_4n_bid_price_try NUMERIC(12, 2) NOT NULL,
    owner_fiduciary_floor_4n_try NUMERIC(12, 2) NOT NULL,
    optimal_bundle_price_4n_try NUMERIC(12, 2) NOT NULL,
    -- IFRS 15 / VUK Fair Market Value revenue split across Room Pool, Spa, and F&B
    alloc_room_pool_try         NUMERIC(12, 2) NOT NULL,
    alloc_ashvin_spa_try        NUMERIC(12, 2) NOT NULL,
    alloc_fnb_board_try         NUMERIC(12, 2) NOT NULL,
    resort_subsidy_topup_try    NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    enforced_fplos_bitmask_14   BIT(14) NOT NULL DEFAULT B'00011000000000',
    requires_mernis_age_min     SMALLINT,
    includes_coach_transfer     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, midweek_monday_date, room_class_id, bundle_archetype)
);

-- -----------------------------------------------------------------------------
-- 6. rms_group_displacement_evaluations
-- BlockBuster MICE, Congress & Sports Camp Total-GOP Displacement Ledger.
-- Evaluates proposed group blocks against displaced transient & owner pool GOP.
-- -----------------------------------------------------------------------------
CREATE TABLE rms_group_displacement_evaluations (
    evaluation_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    group_inquiry_code          VARCHAR(48) NOT NULL,
    group_name                  VARCHAR(160) NOT NULL,
    group_segment               VARCHAR(32) NOT NULL CHECK (
                                    group_segment IN ('MEDICAL_CONGRESS', 'CORPORATE_MICE', 'PRO_SPORTS_CAMP', 'TOUR_SERIES', 'SOCIAL_WEDDING')
                                ),
    arrival_date                DATE NOT NULL,
    departure_date              DATE NOT NULL,
    contracted_room_nights      INTEGER NOT NULL CHECK (contracted_room_nights > 0),
    applied_wash_factor_pct     NUMERIC(5, 4) NOT NULL DEFAULT 0.0500,
    materialized_room_nights    INTEGER NOT NULL,
    displaced_transient_rn      INTEGER NOT NULL,
    proposed_group_rate_try     NUMERIC(12, 2) NOT NULL,
    -- Group Side Revenues & Costs (TRY)
    group_net_room_rev_try      NUMERIC(14, 2) NOT NULL,
    group_ddp_banquet_net_try   NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    group_spa_ancillary_net_try NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    group_var_ops_cost_try      NUMERIC(14, 2) NOT NULL,
    group_total_net_gop_try     NUMERIC(14, 2) NOT NULL,
    -- Displaced Transient Counterfactual (TRY)
    disp_gross_room_rev_try     NUMERIC(14, 2) NOT NULL,
    disp_saved_ota_comm_try     NUMERIC(14, 2) NOT NULL,
    disp_fnb_ancillary_net_try  NUMERIC(14, 2) NOT NULL,
    disp_spa_ancillary_net_try  NUMERIC(14, 2) NOT NULL,
    disp_var_ops_cost_try       NUMERIC(14, 2) NOT NULL,
    disp_total_net_gop_try      NUMERIC(14, 2) NOT NULL,
    -- Decision Outputs
    net_gop_displacement_delta  NUMERIC(14, 2) GENERATED ALWAYS AS (group_total_net_gop_try - disp_total_net_gop_try) STORED,
    walk_away_floor_rate_try    NUMERIC(12, 2) NOT NULL,
    target_recommended_rate_try NUMERIC(12, 2) NOT NULL,
    recommendation_verdict      VARCHAR(24) NOT NULL CHECK (
                                    recommendation_verdict IN ('ACCEPT_PROPOSAL', 'COUNTER_OFFER_RATE', 'COUNTER_SHIFT_MIDWEEK', 'REJECT_BLOCK')
                                ),
    counter_offers_jsonb        JSONB NOT NULL DEFAULT '[]'::jsonb,
    evaluated_by_user_id        UUID,
    evaluated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rms_group_disp_dates
    ON rms_group_displacement_evaluations (property_id, arrival_date, recommendation_verdict);

-- -----------------------------------------------------------------------------
-- 7. rms_competitor_rate_snapshots
-- Regional Thermal & Resort Competitor Rate-Shopping Radar with Board/Sqm
-- Normalization and Wholesale Bedbank Parity Undercut Detection.
-- -----------------------------------------------------------------------------
CREATE TABLE rms_competitor_rate_snapshots (
    snapshot_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    scraped_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    competitor_code             VARCHAR(48) NOT NULL, -- e.g. 'GAZELLE_BOLU', 'CAM_THERMAL', 'NG_SAPANCA', 'NARVEN_SELF_PARITY'
    competitor_corridor         VARCHAR(32) NOT NULL CHECK (
                                    competitor_corridor IN ('BOLU_ABANT', 'KIZILCAHAMAM_ANKARA', 'SAPANCA_KARTEPE', 'AFYON_THERMAL', 'SELF_PARITY_AUDIT')
                                ),
    ota_channel_source          VARCHAR(32) NOT NULL, -- e.g. 'BOOKING_GENIUS_L3', 'EXPEDIA_MOBILE', 'ODAMAX', 'GOOGLE_HOTEL_ADS', 'ETSTUR'
    pos_country_iso2            CHAR(2) NOT NULL DEFAULT 'TR',
    checkin_date                DATE NOT NULL,
    los_nights                  SMALLINT NOT NULL CHECK (los_nights BETWEEN 1 AND 14),
    adults_count                SMALLINT NOT NULL DEFAULT 2,
    children_count              SMALLINT NOT NULL DEFAULT 0,
    is_sold_out_or_closed       BOOLEAN NOT NULL DEFAULT FALSE,
    scraped_room_type_name      VARCHAR(120),
    scraped_board_basis         VARCHAR(16) NOT NULL CHECK (
                                    scraped_board_basis IN ('RO', 'BB', 'HB', 'FB', 'AI', 'THERMAL_CURE')
                                ),
    scraped_gross_total_try     NUMERIC(12, 2),
    scraped_per_night_try       NUMERIC(12, 2),
    normalized_like_for_like_try NUMERIC(12, 2),
    is_member_or_mobile_fenced  BOOLEAN NOT NULL DEFAULT FALSE,
    -- Parity Undercut Detection (When competitor_code = 'NARVEN_SELF_PARITY')
    direct_ibe_benchmark_try    NUMERIC(12, 2),
    parity_undercut_pct         NUMERIC(6, 4),
    suspected_leaking_bedbank   VARCHAR(64),
    watermark_cent_signature    VARCHAR(16),
    evidence_screenshot_uri     TEXT
);

CREATE INDEX idx_rms_comp_snapshots_query
    ON rms_competitor_rate_snapshots (property_id, checkin_date, los_nights, competitor_corridor, scraped_at DESC);

CREATE INDEX idx_rms_parity_violations
    ON rms_competitor_rate_snapshots (property_id, checkin_date, parity_undercut_pct DESC)
    WHERE competitor_code = 'NARVEN_SELF_PARITY' AND parity_undercut_pct > 0.0150;
```

---

### 5.2 Retrospective Architectural Reasoning & Design Trade-Offs

1. **Why 14-Bit `BIT(14)` Native PostgreSQL Bitmasks for `FPLOS` (`rms_fplos_hurdle_matrix`)?**
   - **Reasoning**: A 365-day horizon across 15 room classes and 12 rate plans produces `65,700` rate/availability cells per property. Storing `FPLOS` as a native PostgreSQL `BIT(14)` type (`B'10001111111111'`) enables single-instruction bitwise operations (`&`, `|`, `~`) directly inside SQL queries and guarantees 1:1 structural parity with the `OTA_HotelAvailNotifRQ -> LengthsOfStay -> LengthOfStay -> FullPatternLOS` XML/JSON string required by Booking.com, Expedia, and HotelRunner.
   - **ARI Delta-Compression Advantage**: By hashing `(fplos_bitmask_14, published_gross_rate_try, closed_to_arrival_cta)` into `ari_push_content_hash`, Panoptesh pushes **only mutated date/class/rate cells** when the intraday solver re-runs, reducing outbound OTA ARI webhook traffic by `94%` and preventing Booking.com rate-limit throttling.

2. **Why Couple the Bid-Price Solver (`rms_bid_price_vectors`) Directly to the Lock-Off Physical Space DAG (`research041`) and Timeshare Split-Week Ledger (`research042`)?**
   - **Reasoning**: In a hybrid resort where `2+1 Family Villas` split into `1+1 Suites + Studios` and where `Devremülk` owners split 7-night weeks into `3N Weekend + 4N Midweek Remainders`, running an isolated hotel RMS causes catastrophic inventory corruption. By embedding `timeshare_split_remainders` and `lockoff_coupling_rule_applied` directly inside `rms_bid_price_vectors`, the shadow price $\pi_{c, t}$ automatically protects Parent units on compressed weekends (`CHILD_CANNIBALIZATION_GUARD`) while relaxing hurdles on Monday–Thursday orphan remainders.

3. **Why Co-Optimize Midweek Room Packages (`rms_midweek_orphan_bundles`) with Ashvin Thermal Spa & FTR Clinical Slot Capacity?**
   - **Reasoning**: Selling 150 `4-Night Midweek Thermal & FTR Medical Cure Packages` when the Ashvin FTR Clinic only has physical therapist and electrotherapy/mud-bath capacity for 85 concurrent patients would result in guest medical scheduling failures and refund demands. Simultaneously, allocating package revenue via IFRS 15 / VUK Fair-Market Value (`alloc_room_pool_try`, `alloc_ashvin_spa_try`, `alloc_fnb_board_try`) with an explicit `resort_subsidy_topup_try` guarantees that `Devremülk` rental pool owners never have their contractual floor violated when the resort discounts midweek packages to fill the spa.

4. **Why Evaluate MICE & Sports Camp Groups (`rms_group_displacement_evaluations`) on Total Net GOP (`Room + DDP Banquet + Spa - OTA Commission Saved - Variable Energy/HK`) Instead of Room Revenue Alone?**
   - **Reasoning**: As proven in our worked 80-room Medical Congress walkthrough (Section 4.2), a group paying `5,200 TRY/night` looks inferior on gross room revenue (`-180,400 TRY`) compared to displaced weekend transient bookings (`8,800–9,400 TRY/night`). However, once the solver credits **`+138,786 TRY` in saved OTA commissions**, **`+74` incremental Thursday/Friday shoulder room-nights**, and **`+861,882 TRY` in high-margin `DDP` and Gala Dinner contribution** while penalizing **`-93,740 TRY` in Ashvin Spa crowd-out**, the true bottom-line impact is **`+690,308 TRY` in net profit**—transforming guesswork into exact mathematical certainty.
