# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 4B: External API, 2-Way `Logo REST API`, `Kale Kilit` Hardware SDK, Zero-Middleman OTA & Turkish Statutory Wire Contracts

> **Architectural Scope of Step 4B:**
> Defines the exact JSON/XML wire contracts, sequence flows, idempotency protocols, and hardware bridge specifications connecting Panoptesh with **`Logo REST API` (2-Way Push & Pull)**, **Narven's `Kale` Brand Smart Hotel Locks & MIFARE Wristbands**, **Direct Zero-Middleman OTAs / `SAN TSG` & the Self-Hosted PCI-DSS Vault**, **Turkish Statutory Gateways (`KBS`, GİB `UBL-TR 1.2`, `GMP-3 YN ÖKC`, `İYS`)**, and **`ElektraWeb` Alpha/Beta Cutover (`EXEC-10`)**.

---

## 1. 2-Way `Logo REST API` Integration Contract (`FIN-01, FIN-05, FIN-12A, TS-05, TS-10, HR-03A`)

### 1.1 Idempotency (`panoptesh_ext_ref_uid`), Query-Before-Retry & `e-Defter` Period-Lock Protocol

```mermaid
sequenceDiagram
    participant P as Panoptesh (FIN-01 / FIN-05 / TS-05)
    participant L as Logo REST API Server (Tiger / Netsis / Bordro)
    Note over P,L: 1. Pre-Flight e-Defter Period Lock Verification
    P->>L: GET /api/v1/companyPeriods/{firmNr}/lockStatus
    L-->>P: 200 OK { "e_defter_locked_until": "2026-09-30" }
    Note over P: If trx_date <= 2026-09-30, route to 2026-10-01 Prior-Period Adjustment
    Note over P,L: 2. Idempotent Outbound Push (Query-Before-Retry via 32-Char Hex DOC_NUMBER / DOC_TRACK_NR)
    P->>L: POST /api/v1/glVouchers (AUXIL_CODE = "PANOPTESH", DOC_NUMBER = 32-char hex panoptesh_ext_ref_uid)
    L-->>P: 200 OK { "INTERNAL_REFERENCE": 849201, "DOC_NUMBER": "9b1deb4d3b7d4bad9bdd2b0d7b3dcb6d" }
    Note over P,L: 3. Inbound 2-Way Pull (Bank Wires, Overhead, Payroll & Advance Ceilings)
    P->>L: GET /api/v1/bankVouchers?since_logical_ref=410200&trcode_in=3,4
    L-->>P: 200 OK [Verified 102 Cari Bank Wire Collections (Havale / EFT)]
    Note over P: Auto-matches to FIN-05 (AR), PMS-02-DEP (Deposits), TS-05 (Senet Recall), TS-08B (Aidat)
```

> **Logo Tiger Column-Width Invariant (`10-Char SPECODE Guard`):** Because `Logo Tiger` truncates `AUXIL_CODE` (`SPECODE`) to **`10 usable characters` (`VARCHAR(11)`)**, Panoptesh sets `"AUXIL_CODE": "PANOPTESH"` (`8 chars`) and writes the 32-character hyphen-stripped hex `panoptesh_ext_ref_uid` into **`"DOC_NUMBER"` (`BELGE_NO`, `VARCHAR(33)`)** and **`"DOC_TRACK_NR"`** (`plus "GUID" on glVouchers`). `EXEC-06A`'s **Query-Before-Retry** queries `GET /api/v1/glVouchers?q=DOC_NUMBER eq '9b1deb4d3b7d4bad9bdd2b0d7b3dcb6d'`, guaranteeing 100% collision-free idempotency.

---

### 1.2 Outbound Contract A: Daily Night Audit & Multi-VKN Clearing Voucher (`POST /api/v1/glVouchers`)
Pushed after Morning Income Audit (`PMS-10-IA`) sign-off. Carries 32-char hex `panoptesh_ext_ref_uid` in `DOC_NUMBER` and `GUID` for strict idempotency:

```json
{
  "TYPE": 4,
  "NUMBER": "~",
  "DATE": "2026-11-11",
  "DOC_DATE": "2026-11-11",
  "AUXIL_CODE": "PANOPTESH",
  "DOC_NUMBER": "9b1deb4d3b7d4bad9bdd2b0d7b3dcb6d",
  "GUID": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "NOTES1": "Panoptesh Night Audit Mahsup - Business Date 2026-11-11 (VKN: Hotel OpCo)",
  "TRANSACTIONS": {
    "items": [
      {
        "GL_CODE": "108.01.001",
        "SIGN": 0,
        "DEBIT": 450000.00,
        "CREDIT": 0.00,
        "DESCRIPTION": "Front Office & POS Credit Card Collections (Valör Ledger)"
      },
      {
        "GL_CODE": "600.01.001",
        "COST_CENTER_CODE": "DEPT_05_ROOMS",
        "SIGN": 1,
        "DEBIT": 0.00,
        "CREDIT": 300000.00,
        "DESCRIPTION": "Room Accommodation Net Revenue (10% KDV Base)"
      },
      {
        "GL_CODE": "600.02.010",
        "COST_CENTER_CODE": "DEPT_09_FNB",
        "SIGN": 1,
        "DEBIT": 0.00,
        "CREDIT": 102941.18,
        "DESCRIPTION": "Package F&B Allowance Net Revenue (10% KDV Base)"
      },
      {
        "GL_CODE": "391.01.010",
        "SIGN": 1,
        "DEBIT": 0.00,
        "CREDIT": 40294.12,
        "DESCRIPTION": "Hesaplanan KDV 10% (Rooms + Non-Alcoholic F&B)"
      },
      {
        "GL_CODE": "360.04.001",
        "SIGN": 1,
        "DEBIT": 0.00,
        "CREDIT": 4029.41,
        "DESCRIPTION": "6802 Art. 34 Konaklama Vergisi (Effective-Dated 1% Rate via Decree 11263)"
      },
      {
        "GL_CODE": "335.09.001",
        "SIGN": 1,
        "DEBIT": 0.00,
        "CREDIT": 2735.29,
        "DESCRIPTION": "Non-KDV Voluntary Credit Card Tip Pool Liability (FNB-07 -> HR-07)"
      }
    ]
  }
}
```

---

### 1.3 Outbound Contract B: Formalized `e-Fatura / e-Arşiv` with Locked GİB `ETTN` & `0059 Konaklama Vergisi` (`POST /api/v1/salesInvoices`)
Prevents `Logo` from ever re-transmitting an already-issued Panoptesh invoice to GİB, includes the statutory **`Konaklama Vergisi` (`GİB TaxTypeCode = 0059` / `Logo` `360.04`)** so `Logo` `120 Cari` (`111,000.00` or `112,000.00`) reconciles to the penny with the GİB `PayableAmount`, and supports gross-bucket *Kur Farkı* `KDV` (`KDVK Art. 24/c`) and Health Tourism `Exemption Code 325` (`KDVK Art. 13/l`):

```json
{
  "TYPE": 9,
  "NUMBER": "EFO2026000001482",
  "DOC_TRACK_NR": "7c9e6679742540de944be07fc1f90ae7",
  "DATE": "2026-11-11",
  "TIME": 254803968,
  "DOC_DATE": "2026-11-11",
  "ARP_CODE": "120.02.ETS001",
  "GUID": "e4d909c2-90d0-43f6-8f8b-9f12c9411201",
  "EINVOICE": 1,
  "ESTATUS": 10,
  "ALREADY_SENT_TO_GIB": true,
  "AUXIL_CODE": "PANOPTESH",
  "CURR_INVOICE": 2,
  "TC_XRATE": 37.452000,
  "VAT_EXCEPT_CODE": "",
  "TRANSACTIONS": {
    "items": [
      {
        "TYPE": 4,
        "MASTER_CODE": "SRV.KONAKLAMA.10",
        "GL_CODE1": "600.01.001",
        "GL_CODE2": "391.01.010",
        "QUANTITY": 1,
        "PRICE": 100000.00,
        "VAT_RATE": 10.00,
        "ADD_TAX_CODE": "0059_KONAKLAMA",
        "ADD_TAX_RATE": 1.00,
        "ADD_TAX_AMOUNT": 1000.00,
        "ADD_TAX_GL_CODE": "360.04.001",
        "DESCRIPTION": "Batch Agency Accommodation Voucher Settlement (VUK 231/5 <= 7d Verified)"
      }
    ]
  }
}
```

---

### 1.4 Outbound Contract C: Foreign-OTA Commission & `KDV-2` Reverse-Charge Purchase Invoice (`POST /api/v1/purchaseInvoices`)
To prevent `Muhasebe (GL 320) <-> Cari (CLFLINE)` sub-ledger drift in `Logo`, foreign non-resident OTA commission statements (`Booking.com BV, Expedia, Airbnb`) reconciled in `FIN-12A` are pushed via **`POST /api/v1/purchaseInvoices` (`TYPE = 4`, Alınan Hizmet Faturası)** rather than raw `glVouchers`, updating `760.03`, `191.02`, `360.02` (`Sorumlu Sıfatıyla KDV-2`), **and** `Logo`'s `320.09.BKG` `Cari` sub-ledger atomically:

```json
{
  "TYPE": 4,
  "NUMBER": "~",
  "DOC_NUMBER": "f12akdv2202611bookingcom00000001",
  "DOC_TRACK_NR": "f12akdv2202611bookingcom00000001",
  "DATE": "2026-11-30",
  "DOC_DATE": "2026-11-30",
  "ARP_CODE": "320.09.BKG",
  "AUXIL_CODE": "PANOPTESH",
  "NOTES1": "FIN-12A Foreign OTA Commission Reconciliation & Reverse-Charge KDV-2 (Booking.com BV)",
  "TRANSACTIONS": {
    "items": [
      {
        "TYPE": 4,
        "MASTER_CODE": "SRV.OTA.KOMISYON",
        "GL_CODE1": "760.03.001",
        "GL_CODE2": "191.02.020",
        "DEDUCTION_GL_CODE": "360.02.020",
        "QUANTITY": 1,
        "PRICE": 150000.00,
        "VAT_RATE": 20.00,
        "CANDEDUCT": 1,
        "DEDUCTION_PART1": 1,
        "DEDUCTION_PART2": 1,
        "DESCRIPTION": "Foreign OTA Commission & 10/10 Sorumlu Sifatiyla KDV-2 (Booking.com Nov 2026)"
      }
    ]
  }
}
```

---

### 1.5 Outbound Contract D: Rental Pool Payout with Per-Payee `Muhtasar` Breakdown (`TS-10 -> Logo`)
Ensures `Logo` has full per-owner `TCKN/VKN`, gross rental share, `GVK Art. 70/94 Stopaj` withholding, and Tri-Party *Aidat Mahsup* offset details:

```json
{
  "panoptesh_ext_ref_uid": "ts10-payout-2026-u402-p14",
  "fiscal_year": 2026,
  "unit_number": "RES-B-402",
  "annual_period_no": 14,
  "owner_payee": {
    "tckn_or_vkn": "12345678902",
    "legal_type": "GERCEK_KISI",
    "full_name": "Ahmet Yılmaz",
    "tax_office": "Bolu Vergi Dairesi",
    "address": "Bahçelievler Mah. Bolu",
    "iban": "TR330006100519786457841326"
  },
  "financial_breakdown_try": {
    "gross_pool_share_try": 42000.00,
    "gider_pusulasi_ettn": "a18c4410-12a4-49b1-9012-718293018291",
    "gvk_stopaj_code": "041",
    "gvk_stopaj_rate_pct": 20.00,
    "gvk_stopaj_amount_try": 8400.00,
    "tri_party_aidat_mahsup_try": 9600.00,
    "hoa_receipt_or_invoice_ref": "MAK-2026-004912",
    "net_bank_eft_payout_try": 24000.00
  }
}
```

---

### 1.6 Inbound 2-Way Pull Contract: Bank Wires, Overheads & Salary Advance Ceilings (`Logo -> Panoptesh`)
`Logo` is the single master of `102 Bankalar` and `MT940` bank statement reconciliation. Panoptesh polls / receives webhooks from `Logo REST API` every 5 minutes:

```json
{
  "logo_firm_nr": 1,
  "pull_cursor_logical_ref": 410285,
  "verified_bank_wire_collections": [
    {
      "logo_bank_voucher_ref": 410286,
      "voucher_date": "2026-11-11",
      "bank_gl_code": "102.01.GARANTI_TRY",
      "cari_arp_code": "120.05.TS_OWNER_0841",
      "sender_tckn_vkn": "29481029384",
      "currency": "TRY",
      "amount": 18500.00,
      "bank_statement_description": "SENET 04/24 ERKEN ODEME SOZLESME NO TS-2026-0192",
      "panoptesh_routing_action": "MATCH_TS05_INSTALLMENT_AND_FIRE_URGENT_BANK_SENET_RECALL"
    },
    {
      "logo_bank_voucher_ref": 410287,
      "voucher_date": "2026-11-11",
      "bank_gl_code": "102.02.ISBANK_EUR",
      "cari_arp_code": "120.02.CORAL_EUR",
      "currency": "EUR",
      "amount": 25000.00,
      "tcmb_buying_rate": 37.452000,
      "bank_statement_description": "INV EFO2026000001104 SETTLEMENT",
      "panoptesh_routing_action": "MATCH_FIN05_AR_AND_GENERATE_PRO_RATA_KUR_FARKI_E_FATURA"
    }
  ],
  "employee_advance_ceilings": [
    {
      "employee_tckn": "49102938476",
      "payroll_month": "2026-11",
      "max_advance_limit_try": 14250.00
    }
  ]
}
```

---

## 2. Narven `Kale Kilit` Smart Lock & MIFARE `DESFire EV3` Hardware Contract (`PMS-04, PMS-07, SEC-04`)

### 2.1 Local Facility Edge Hardware Bridge (`https://edge-local.panoptesh.internal:9443/v1/hardware`)
To guarantee `<2ms` LAN response and zero cloud dependency during internet outages, all USB/TCP `Kale Kilit` tabletop encoders, online turnstiles, and wall-mounted card updaters communicate with the **Panoptesh Facility Edge Hardware Service**.

#### A. `Kale Kilit` Card & MIFARE `DESFire EV3` Multi-Scope Encoding Payload (`POST /v1/hardware/kale-encoder/encode`)
```json
{
  "encoder_station_id": "FO_RECEPTION_DESK_02",
  "stay_id": "6f9619ff-8b86-d011-b42d-00cf4fc964ff",
  "folio_window_id": "8a1209ff-8b86-d011-b42d-00cf4fc96402",
  "media_type": "MIFARE_DESFIRE_WRISTBAND_AND_KALE_CARD",
  "kale_lock_payload": {
    "lock_mode": "HYBRID_DATA_ON_CARD_AND_ONLINE_UPDATER",
    "building_block": "RES_BLOCK_B",
    "primary_door_addr": "B-204",
    "lock_off_connecting_doors": ["B-204-CONN-205"],
    "valid_from_local": "2026-11-11T14:00:00+03:00",
    "valid_until_local": "2026-11-15T12:00:00+03:00",
    "key_sequence_counter": 1,
    "override_previous_guest_keys": true,
    "door_activation_state": "HELD_UNTIL_ROOM_READY"
  },
  "panoptesh_mifare_scopes": {
    "scope_1_turnstile_zones": ["THERMAL_MEN", "MIXED_AQUA_PARK", "MAIN_BUFFET"],
    "scope_2_wallet": {
      "mode": "POST_PAID_FOLIO",
      "daily_spend_cap_try": 1500.00,
      "offline_kiosk_pocket_cap_try": 250.00,
      "alcohol_allowed": false
    },
    "scope_3_kids_club_guardian_of": ["child_stay_id:91a209ff-8b86-d011-b42d-00cf4fc96499"],
    "scope_4_board_entitlement": "HB_HALF_BOARD"
  }
}
```

#### B. `PMS-07` Queue-Room Auto-Activation via Online Turnstile / Wall-Updater Re-Tap
When an early-arriving family checks in at `11:00 AM` while Room `B-204` is still `VACANT + DIRTY`, their card/wristband is encoded with `door_activation_state = HELD_UNTIL_ROOM_READY` so they can immediately enter the thermal pools and buffet.
1. At `13:20`, Housekeeping (`OPS-02`) marks Room `B-204` `VACANT + INSPECTED`.
2. `PMS-07` immediately flips `scope_1_door_status = ACTIVE` on the Facility Edge Server and sends WhatsApp/App notification: *"Your Room B-204 is Ready!"*
3. **For Online `Kale` Locks:** Edge pushes the unlock command directly over LAN.
4. **For Offline (`Data-on-Card`) `Kale` Locks:** The moment the guest taps their wristband/card at **any online thermal turnstile, elevator reader, or lobby wall-mounted `Kale` updater**, the reader's `POST /v1/hardware/turnstile/tap` response includes a **`kale_sector_write_back`** frame that writes the active `B-204` door sector onto the card in `180ms` without the guest ever queuing at reception again.

---

## 3. Direct Zero-Middleman OTA, `SAN TSG` & Self-Hosted PCI-DSS Vault Contracts (`PMS-11, PMS-14-INB`)

### 3.1 Self-Hosted Isolated PCI-DSS Tokenization Vault (`Zero Proxy Fee Architecture`)
* Inbound OTA reservations (`Booking.com, Expedia, Hotelbeds`) containing raw Primary Account Numbers (`PAN`) or Virtual Credit Cards (`VCC`) terminate inside a **dedicated, network-isolated PCI-DSS container (`panoptesh-pci-vault`)**.
* The vault strips the raw card number, encrypts it under an HSM/KMS master key, and forwards **only** the tokenized payload to core Panoptesh (`PMS-11 / PMS-05`):

```json
{
  "channel_code": "BOOKING_COM_DIRECT",
  "channel_reservation_id": "4918204912",
  "vcc_token": "tok_vcc_89120491820491a9",
  "masked_pan": "542119******8821",
  "is_virtual_credit_card": true,
  "vcc_activation_date": "2026-11-14",
  "vcc_expiration_date": "2026-12-14",
  "vcc_max_chargeable_amount": 840.00,
  "vcc_currency": "EUR",
  "target_folio_window": 1
}
```

### 3.2 Monotonic `inventory_seq_no` ARI Push Payload (`PMS-11 -> Global & Domestic Switches`)
Every availability/rate/restriction (`ARI`) delta push includes the Bipartite Max-Flow solved `net_sellable_count` and a strictly increasing `inventory_seq_no`:

```json
{
  "property_channel_id": "NARVEN_TR_001",
  "inventory_seq_no": 10948271,
  "pushed_at_utc": "2026-11-11T20:05:12.410Z",
  "ari_updates": [
    {
      "category_code": "RES_2PLUS1_PARENT",
      "stay_date": "2026-11-15",
      "bipartite_max_flow_sellable": 6,
      "bar_rate_eur": 240.00,
      "restrictions": { "stop_sell": false, "cta": false, "ctd": false, "min_los": 2 }
    }
  ]
}
```

---

## 4. Turkish Statutory Gateways (`KBS`, GİB `UBL-TR 1.2` Health Tourism & `GMP-3 YN ÖKC`)

### 4.1 Dual-Jurisdiction `Jandarma KBS` vs. `EGM Polis KBS` Staggered-Occupant Outbox Contract (`PMS-03 / TS-06`)
Queued per individual `stay_id` (`routing per campus_building_block.kbs_authority_type ∈ {'JANDARMA', 'EGM_POLIS'}`, supporting both `TC Vatandaşı / Mavi Kart` and `Yabancı` schemas with `BabaAdi`, `AnaAdi`, `BelgeTuru`, and `BelgeGecerlilikTarihi`, and failing over automatically to the 4G/5G cellular WAN interface if primary fiber drops):

```xml
<KBSKonaklamaBildirim kbsAuthority="JANDARMA_GENEL_KOMUTANLIGI">
  <TesisKodu>14008921</TesisKodu>
  <IslemTipi>GIRIS_BILDIRIMI</IslemTipi>
  <KimlikKategorisi>TC_VATANDASI_VEYA_YABANCI</KimlikKategorisi>
  <PanopteshStayId>6f9619ff-8b86-d011-b42d-00cf4fc964ff</PanopteshStayId>
  <OdaNumarasi>B-204</OdaNumarasi>
  <GirisTarihiSaati>2026-11-11T14:12:09+03:00</GirisTarihiSaati>
  <KimlikBilgisi>
    <BelgeTuru>TCKK</BelgeTuru>
    <Uyruk>TUR</Uyruk>
    <TCKimlikVeyaPasaportNo>12345678902</TCKimlikVeyaPasaportNo>
    <Ad>MEHMET</Ad>
    <Soyad>KAYA</Soyad>
    <BabaAdi>HASAN</BabaAdi>
    <AnaAdi>AYSE</AnaAdi>
    <DogumTarihi>1984-05-19</DogumTarihi>
    <BelgeGecerlilikTarihi>2032-05-19</BelgeGecerlilikTarihi>
  </KimlikBilgisi>
  <KonaklamaTuru>DEVREMULK_MISAFIR_KULLANDIRIM</KonaklamaTuru>
</KBSKonaklamaBildirim>
```

### 4.2 GİB `UBL-TR 1.2` Health Tourism `0% KDV` (`Exemption Code 325`) XML Fragment (`SPA-04 / FIN-02`)
Generated only when all 8 gates in `health_tourism_exemption_dossier` (`SPA-04`) are verified on Folio Window 3 (`Clinic VKN`):

```xml
<cac:AccountingCustomerParty>
  <cac:Party>
    <cac:PartyIdentification>
      <cbc:ID schemeID="PASAPORTNO">C09481920</cbc:ID>
    </cac:PartyIdentification>
    <cac:PostalAddress>
      <cbc:CityName>Berlin</cbc:CityName>
      <cac:Country>
        <cbc:IdentificationCode>DE</cbc:IdentificationCode>
        <cbc:Name>Almanya</cbc:Name>
      </cac:Country>
    </cac:PostalAddress>
  </cac:Party>
</cac:AccountingCustomerParty>
<cac:TaxTotal>
  <cbc:TaxAmount currencyID="TRY">0.00</cbc:TaxAmount>
  <cac:TaxSubtotal>
    <cbc:TaxableAmount currencyID="TRY">45000.00</cbc:TaxableAmount>
    <cbc:TaxAmount currencyID="TRY">0.00</cbc:TaxAmount>
    <cbc:Percent>0</cbc:Percent>
    <cac:TaxCategory>
      <cbc:TaxExemptionReasonCode>325</cbc:TaxExemptionReasonCode>
      <cbc:TaxExemptionReason>3065 s. KDVK 13/l Yabancilara Verilen Saglik Hizmetleri Istisnasi</cbc:TaxExemptionReason>
      <cac:TaxScheme><cbc:TaxTypeCode>0015</cbc:TaxTypeCode></cac:TaxScheme>
    </cac:TaxCategory>
  </cac:TaxSubtotal>
</cac:TaxTotal>
```

---

## 5. Step 4 Complete Verification Summary (`STEP_4A` + `STEP_4B`)
* **[`STEP_4A_DATABASE_SCHEMA_AND_ERD.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_DATABASE_SCHEMA_AND_ERD.md):** Complete PostgreSQL 16+ canonical DDL, `GiST` exclusion constraints, integer rational share math, orthogonal FO $\times$ HK state enums, `1 Folio Window = 1 Seller VKN`, and `KVKK` crypto-shredding envelope keys.
* **[`STEP_4B_EXTERNAL_API_AND_HARDWARE_CONTRACTS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4B_EXTERNAL_API_AND_HARDWARE_CONTRACTS.md):** Complete 2-Way `Logo REST API` push/pull contracts, Narven `Kale Kilit` & MIFARE hardware encoder payloads, Self-Hosted PCI-DSS Vault & OTA ARI contracts, and `KBS` / `UBL-TR 1.2` statutory XML specifications.
