# Turkish ERP, Fiscal Systems, Regulatory Compliance & Payment Infrastructure Architecture
### Enterprise Technical Specification for Dual-Model Hotel & Timeshare Operations
**Target Facility:** Narven Termal Kasaba (Bolu, Turkey) & Multi-Property Rollout  
**Artifact Link:** [`research_erp_fiscal.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/research_erp_fiscal.md)  
**Classification:** Technical Architecture & Statutory Systems Specification  
**Constraint Enforcement:** Strict Architectural & Protocol Specification (Zero Application Code)

---

## Executive Architectural Summary

Operating an enterprise-grade hybrid hospitality asset such as **Narven Termal Kasaba** in Bolu introduces an intersection of four regulatory, financial, and statutory regimes:
1. **Hospitality Operations:** Transient hotel lodging, open F&B outlets, thermal/wellness spa therapies, day passes, and retail points of sale.
2. **Vacation Ownership (*Tapulu Hisseli Gayrimenkul / Devremülk*):** 10,000+ deeded title holders governed by **Kat Mülkiyeti Kanunu (KMK 634)**, annual maintenance dues (*aidat*), capital reserve funds (*demirbaş fonu*), statutory late penalty accruals, and rental pool splits.
3. **Turkish Fiscal & Statutory Framework:** **1774 Sayılı Kimlik Bildirme Kanunu**, **GİB 6802 Sayılı Gider Vergileri Kanunu Md. 34 (%2 Konaklama Vergisi)**, **VUK UBL-TR 1.2 e-Fatura / e-Arşiv**, and **KVKK**.
4. **Banking & Clearing Infrastructure:** **BKM / BDDK / TCMB** regulatory caps on card installments, direct bank virtual POS gateways (Nestpay, Garanti GVP, Yapı Kredi Posnet), BIN-based dynamic routing, and mandatory EMV 3D Secure 2.0 friction challenges.

```
+-------------------------------------------------------------------------------------------------------+
|                                      PANOPTESH CLOUD PMS PLATFORM                                      |
|    [Folio Engine]   [Timeshare Engine]   [Front Desk Check-in]   [Night Audit]   [Wristband Engine]   |
+---------------------------------------------------+---------------------------------------------------+
                                                    |
          +--------------------+--------------------+--------------------+--------------------+
          |                    |                    |                    |                    |
          v HTTPS / TLS 1.3    v SOAP 1.2 / mTLS    v HTTPS / REST       v ISO-8583 / JSON    v REST / UBL-TR
+-------------------+ +-------------------+ +-------------------+ +-------------------+ +-------------------+
|  Logo ERP Bridge  | |   Jandarma AKBS   | |  Mikro ERP Bridge | | Bank Virtual POS  | | GİB e-Belge Hub   |
| (LRS / Objects)   | | (1774 ID Report)  | | (Fly API / VKOM)  | | (Direct & Backup) | | (UBL-TR 1.2 XML)  |
+-------------------+ +-------------------+ +-------------------+ +-------------------+ +-------------------+
| - THP 600 Accounts| | - Real-time Check-| | - Cari & Fatura   | | - Garanti (GVP)   | | - %2 Konaklama    |
| - Mahsup Fişi     | |   in / Check-out  | | - Toplu Aidat     | | - Nestpay (İş/Ak) | | - %10 / %20 KDV   |
| - Debt Lock Cache | | - Offline Outbox  | | - Folio Closeout  | | - 3DS 2.0 EMVCo   | | - Schematron Valid|
| - 10,000+ Cariler | | - DLQ Escalation  | | - DB Numerators   | | - Taksit Matrisi  | | - Özel Entegratör |
+-------------------+ +-------------------+ +-------------------+ +-------------------+ +-------------------+
```

---

# 1. Logo ERP Integration Architecture (Go 3, Tiger 3 / Enterprise)

### 1.1 Integration Architectural Methods

Logo ERP relies on a proprietary transactional data engine on Microsoft SQL Server (`LG_XXX_YY_...` tables where `XXX` is the 3-digit Company Number and `YY` is the 2-digit Fiscal Period Number). Write operations must strictly honor Logo’s business logic triggers, relational sequence counters (`L_LDOCNUM`, `L_CLRNUMS`, `L_EMRNUMS`), and balance recalculations.

```
+----------------------------------------------------------------------------------------------------+
|                                    PANOPTESH CLOUD PMS PLATFORM                                     |
+-------------------------------------------------+--------------------------------------------------+
                                                  | HTTPS / TLS 1.3 (Signed Payload)
                                                  v
+----------------------------------------------------------------------------------------------------+
|                             NARVEN ON-PREMISE / SECURE GATEWAY WORKER                              |
+-----------------------------------+-----------------------------------+----------------------------+
                                    |                                   |
                Direct REST (HTTP)  |               COM / Win32 IPC     | Read-Only Mirror / CDC
                                    v                                   v                            v
              +---------------------------+       +---------------------------+       +-------------------+
              |  Logo REST Service (LRS)  |       | UnityObjects / LbsObject  |       | LG_XXX_YY Tables  |
              |     (Port 32001/HTTPS)    |       |      (COM Interface)      |       |  (Read Replica)   |
              +-------------+-------------+       +-------------+-------------+       +---------+---------+
                            |                                   |                               |
                            +-----------------+   +-------------+                               |
                                              |   |                                             |
                                              v   v                                             v
                                  +-----------------------+                         +-------------------+
                                  | Logo Business Logic   |                         | Shadow Cache &    |
                                  | (Triggers, Sequences, |                         | Debt Verification |
                                  |  Balance Recalc)      |                         | Query Engine      |
                                  +-----------+-----------+                         +-------------------+
                                              |
                                              v
                                  +-----------------------+
                                  | MS SQL Server 2019/22 |
                                  | LG_001_ (Tiger / Go)  |
                                  +-----------------------+
```

| Integration Path | Architectural Mechanism | Suitability for Panoptesh PMS | Concurrency & Throughput | Latency SLA | Risks & Mitigations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Logo Objects (`UnityObjects.dll` / `LbsObject.dll`)** | Out-of-process COM / .NET runtime wrapper directly instantiating Logo business entities (`UnityApp.Login`, `DataObjects`). | **High** for transactional writes when LRS is not provisioned. | Single-Threaded Apartment (STA). High concurrency requires a pre-warmed COM connection pool. | 350ms – 1,200ms per voucher | Risk: COM unmanaged memory leaks. Mitigation: Worker process recycling every 1,000 transactions. |
| **Logo REST Service (LRS)** | Native HTTP/JSON REST gateway installed as a Windows Service wrapping Logo Objects on port 32001. | **Optimal & Standard** for microservices and cloud PMS integration. | Asynchronous HTTP queue mapped to internal COM threads. Scalable across worker threads. | 150ms – 500ms per endpoint | Risk: Service freeze under bulk load. Mitigation: Systemd/Windows Service heartbeat monitor with auto-restart. |
| **Direct Read-Only SQL Replica (CDC / Always On)** | Direct T-SQL `SELECT` queries against indexed SQL Server views on a read-only Always On Availability Group. | **Mandatory** for real-time guest balance lookups and front desk debt checks. | Massive concurrency (thousands of concurrent reads); zero read-locks on production ERP. | 2ms – 15ms per lookup | **Critical Rule:** Direct T-SQL `INSERT`/`UPDATE` is strictly banned; causes corrupt document sequence counters. |

---

### 1.2 Chart of Accounts (Tekdüzen Hesap Planı - THP) Structure

The Chart of Accounts isolates transient lodging revenue from timeshare management dues, unbundled F&B, thermal/medical therapies, and statutory interest:

```
600 - YURT İÇİ SATIŞLAR
├── 600.01 - Konaklam Katkı Payı Gelirleri (%20 KDV, KV Muaf)
│   ├── 600.02.003 - Demirbaş Yenileme ve Amortisman Fonu (Sinking Fund - Kat Malikleri Avansı)
│   └── 600.02.004 - Dönem Kiralama Havuzu (Rental Pool) Aracılık Hizmet Gelirleri (%20 KDV)
├── 600.03 - Yiyecek ve İçecek (F&B) Gelirleri
│   ├── 600.03.001 - Açık Büfe Kahvaltı ve Akşam Yemeği Gelirleri (%10 KDV)
│   ├── 600.03.002 - Alakart Restoran Gelirleri (%10 KDV)
│   ├── 600.03.003 - Kasaba Meydanı Kafe, Pastane ve Vitamin Bar Gelirleri (%10 KDV)
│   ├── 600.03.004 - Alkollü İçecek Satış Gelirleri (%20 KDV)
│   └── 600.03.005 - Oda Servisi ve Mini Bar Gelirleri (%10 / %20 KDV)
├── 600.04 - Termal, SPA ve Sağlık Kür Gelirleri
│   ├── 600.04.001 - Termal Havuz ve Aile Banyoları Giriş Gelirleri (%20 KDV)
│   ├── 600.04.002 - Masaj, Cilt Bakımı ve Wellness Hizmetleri (%20 KDV)
│   └── 600.04.003 - Fizik Tedavi ve Medikal Rehabilitasyon Gelirleri (%10 KDV)
├── 600.09 - Ekstra Tesis ve Aktivite Gelirleri
│   ├── 600.09.001 - No-Show ve Rezervasyon İptal Tazminat Gelirleri (%20 KDV)
│   ├── 600.09.002 - Geç Çıkış (Late Check-out) ve Erken Giriş Gelirleri (%10 KDV + %2 KV)
│   ├── 600.09.003 - Macera Parkı, Eğlence ve Oyun Salonu Gelirleri (%20 KDV)
│   └── 600.09.004 - Hasar ve Zayiat Tazminat Gelirleri (%20 KDV)
├── 602 - DİĞER GELİRLER
│   └── 602.01 - Devremülk Aidat Gecikme Zammı Gelirleri (KMK Md. 20/c %5 Aylık Ceza)
├── 642 - FAİZ GELİRLERİ
│   └── 642.01 - Vade Farkı ve Gecikme Faiz Gelirleri
```

#### Balance Sheet & Control Accounts:
- **`120.01`**: Alıcılar - Otel Misafir Folio Carileri (Geçici Transit Hesap)
- **`120.02`**: Alıcılar - Devremülk Mülk Sahipleri Cari Hesapları (`120.02.BLOK.NO.DEVRE`)
- **`120.03`**: Alıcılar - Seyahat Acenteleri ve Tur Operatörleri (`120.03.ETS`, `120.03.BKG`)
- **`340.01`**: Alınan Sipariş Avansları (Gelecek Rezervasyon Ön Ödemeleri & Depozitolar)
- **`360.03`**: Ödenecek Konaklama Vergisi (%2 Bütçe Emaneti)
- **`391.01.010`**: Hesaplanan KDV (%10 Tevkifatsız)
- **`391.01.020`**: Hesaplanan KDV (%20 Genel Oran)
- **`100.01`**: Merkez Otel Ön Kasa (Nakit Tahsilatlar)
- **`102.01`**: Bankalar - Türk Lirası Ticari Vadesiz Hesaplar
- **`108.01`**: Diğer Hazır Değerler - Fiziksel POS Gün Sonu Alacakları (T+1 Takas)
- **`108.02`**: Diğer Hazır Değerler - Sanal POS Alacakları (Taksitli / Peşin Bloke Hesapları)

---

### 1.3 Cari Hesap (Accounts Receivable) Synchronization Architecture

Managing over 10,000 timeshare owners requires deterministic data synchronization across PMS and Logo.

#### Unique Account Code Scheme (`LG_XXX_CLCARD.CODE`)
1. **Timeshare Owners (Devremülk Sahipleri):**  
   Format: `DM.{BLOK:3}.{DAIRE:3}.{DEVRE:2}.{HISSENO:2}`  
   *Example:* `DM.A01.104.28.01` (A01 Blok, 104 Numaralı Daire, 28. Devre Hafta, 1. Hissedar).  
   *Metadata mapping:* TC Kimlik No (`TCKNO`), Vergi No (`TAXNR`), E-Fatura Posta Kutusu (`INVOICE_PRNT_CNT`).
2. **Travel Agencies & B2B Channels:**  
   Format: `AC.{CHANNEL_CODE}.{TAX_NUMBER}`  
   *Example:* `AC.ETS.3810019284`
3. **Transient Guests (Münferit Otel Misafirleri):**  
   Format: `MS.{TCKN_OR_PASSPORT_HASH}`  
   For anonymous/quick retail transactions, charges post to master transient transit accounts (`MS.TRANSIT.RETAIL`), while personalized e-Arşiv/e-Fatura invoices instantiate explicit Cari records on demand.

#### Entity Relationship Mapping: Logo Database Schema (`LG_XXX_`)

| Logo Table | Functional Mapping | Key Fields Synchronized from Panoptesh | Integrity Constraints |
| :--- | :--- | :--- | :--- |
| `LG_XXX_CLCARD` | Cari Kart Master Record | `CODE`, `DEFINITION_`, `CARDTYPE` (1=Alıcı), `TAXNR`, `TCKNO`, `TAXOFFICE`, `ADDR1`, `CITY`, `POSTALCODE`, `TELNRS1`, `INVOICE_PRNT_CNT` | `LOGICALREF` (Surrogate PK), `CODE` must be globally unique. |
| `LG_XXX_YY_CLFLINE` | Cari Hesap Hareket Satırları | `CLIENTREF`, `DATE_`, `TRCODE` (31=Satış Fat., 36=Tahsilat, 38=Virman), `AMOUNT`, `SIGN` (0=Borç, 1=Alacak), `SOURCEFREF` | Balanced across Debit/Credit. |
| `LG_XXX_EMUHACC` | Genel Muhasebe Hesap Kartı | `CODE` (THP format), `DEFINITION_`, `CARDTYPE` | Referenced by `LG_XXX_CLCARD.ACCREF`. |

#### Data Flow: Idempotent Cari Provisioning Protocol
```
[Panoptesh Guest / Owner Service]
            |
            | 1. Evaluates Identity & Tax ID (TCKN / VKN)
            v
[GİB Mükellef Query Cache] -> (Resolves e-Fatura vs e-Arşiv Status)
            |
            | 2. Check Local Logo Shadow Index (Redis / PostgreSQL)
            +------------------------------------+
            | Match Found?                       |
            | YES: Return Logo LOGICALREF        |
            | NO:  Enqueue Sync Job              |
            +------------------------------------+
                                                 |
                                                 v
                                    [Logo Sync Broker (BullMQ)]
                                                 |
                                                 v 3. POST /api/v1/AR_APS (Logo REST Service)
                                   +----------------------------------+
                                   | Payload:                         |
                                   | {                                |
                                   |   "INTERNAL_REFERENCE": 0,       |
                                   |   "ACCOUNT_TYPE": 1,             |
                                   |   "CODE": "DM.A01.104.28.01",    |
                                   |   "TITLE": "AHMET YILMAZ",       |
                                   |   "TCKNO": "12345678901",        |
                                   |   "GL_CODE": "120.02.001"        |
                                   | }                                |
                                   +----------------------------------+
                                                 |
                                                 | 4. Success Response
                                                 v
                                   [Save LOGICALREF & Sync Timestamp]
```

---

### 1.4 Daily Night Audit Journal Entries (Mahsup Fişi Engine)

At the close of each hospitality business day (03:00 AM local time), the **Panoptesh Night Audit Engine** executes automated revenue recognition, balancing accounts receivable, tax lines, and collection channels.

#### Balancing Equation
$$\sum \text{Borç (Debit)} \equiv \sum \text{Alacak (Credit)}$$

#### Journal Voucher Specification (`LG_XXX_YY_EMFICHE` / `LG_XXX_YY_EMFLINE`)
- **Document Type (`TRCODE`):** `4` (Mahsup Fişi)
- **Module Source:** Genel Muhasebe (General Ledger)

| Line Sequence | Account Code | Account Description | Debit (Borç) | Credit (Alacak) | Line Description / Reference |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **001** | `100.01.001` | Merkez Ön Büro Kasa | $\mathbb{TL}_{\text{Cash}}$ | $0.00$ | Gün Sonu Ön Büro Nakit Tahsilatları |
| **002** | `108.01.001` | Gün Sonu Banka POS Alacakları | $\mathbb{TL}_{\text{POS}}$ | $0.00$ | Fiziksel POS Terminal Tahsilatları |
| **003** | `108.02.001` | Sanal POS Tahsilatları | $\mathbb{TL}_{\text{VPOS}}$ | $0.00$ | Web / Portal / Ödeme Linki Sanal POS |
| **004** | `102.01.001` | Vadesiz Banka Hesabı | $\mathbb{TL}_{\text{EFT}}$ | $0.00$ | Gelen Havale / EFT Ödemeleri |
| **005** | `120.01.001` | Otel Misafir Folio Transit | $\mathbb{TL}_{\text{Folio}}$ | $0.00$ | Açıkta Bırakılan Misafir Folio Bakiyesi |
| **006** | `120.03.XXX` | Seyahat Acentesi Carileri | $\mathbb{TL}_{\text{B2B}}$ | $0.00$ | Acente Kredili Konaklama Faturaları |
| **007** | `600.01.001` | Standart Oda Satış Gelirleri | $0.00$ | $\mathbb{TL}_{\text{RoomNet}}$ | Günlük Net Oda Geliri |
| **008** | `600.03.001` | Ana Restoran Gelirleri | $0.00$ | $\mathbb{TL}_{\text{F&BNet10}}$ | Yeme-İçme Satışları (%10 Net) |
| **009** | `600.03.004` | Alkollü İçecek Satışları | $0.00$ | $\mathbb{TL}_{\text{AlcNet20}}$ | Alkol Satışları (%20 Net) |
| **010** | `600.04.001` | Termal SPA Giriş Gelirleri | $0.00$ | $\mathbb{TL}_{\text{SPANet}}$ | SPA / Termal / Wellness Gelirleri |
| **011** | `360.03.001` | Ödenecek Konaklama Vergisi (%2) | $0.00$ | $\mathbb{TL}_{\text{AccTax}}$ | %2 Konaklama Vergisi Tahakkuku |
| **012** | `391.01.010` | Hesaplanan KDV (%10) | $0.00$ | $\mathbb{TL}_{\text{VAT10}}$ | KDV %10 Matrah Dağılımı |
| **013** | `391.01.020` | Hesaplanan KDV (%20) | $0.00$ | $\mathbb{TL}_{\text{VAT20}}$ | KDV %20 Matrah Dağılımı |

---

### 1.5 Bi-Directional Real-Time Debt Verification Engine

A central operational requirement at Narven Termal Kasaba is the prevention of check-in and reservation confirmation for timeshare owners who have accrued delinquent maintenance fees (*aidat borcu*), penalty fees, or are undergoing formal debt recovery (*icra takibi*).

```
               CHECK-IN / RESERVATION ATTEMPT
                             |
                             v
           +------------------------------------+
           |  Evaluate In-Memory Shadow Cache   |
           |  (Redis Cluster - TTL: 180 seconds)|
           +-----------------+------------------+
                             |
                   Cache Hit / Miss?
                   +---------+---------+
      Cache Hit    |                   | Cache Miss / Invalidated
                   v                   v
      +----------------------+   +------------------------------------+
      | Evaluate Threshold:  |   | Query Read-Only SQL Replica        |
      | Total Balance <= 0?  |   | LG_001_01_CLFLINE Aggregation      |
      +----------+-----------+   +-----------------+------------------+
                 |                                 |
                 |                                 v
                 |                   [Populate Redis Shadow Cache]
                 |                                 |
                 +----------------<----------------+
                 |
                 v
   +-----------------------------+
   | Threshold Check:            |
   | Outstanding Debt > Limit?   |
   +-------------+---------------+
                 |
        +--------+--------+
        |                 |
     YES |                 | NO
        v                 v
+----------------+  +-----------------------------------------------+
| Check Status:  |  | STATUS: CLEAR                                 |
| Formal Legal   |  | Allow Check-in / Release Digital Key & Wristband|
| Action (İcra)? |  +-----------------------------------------------+
+-------+--------+
        |
   +----+----+
   |         |
YES|         | NO (Ordinary Aidat Arrears)
   v         v
+-------+  +--------------------------------------------------------+
| HARD  |  | SOFT LOCK: Require Balance Settlement                  |
| LOCK  |  | Route to Front Desk Cashier / Trigger Virtual POS SMS  |
| Deny  |  | Payment Link. Upon Zero Balance -> Release Lock.       |
+-------+  +--------------------------------------------------------+
```

#### SQL Shadow Aggregation Query Specification
To eliminate network overhead during check-in, the query targets indexed fields `CLIENTREF`, `SIGN`, `AMOUNT`, and `CANCELLED`:
```sql
-- Direct Read-Only SQL Query for Shadow Balance Calculation
SELECT 
    CLC.CODE AS CariKod,
    CLC.DEFINITION_ AS Unvan,
    CLC.TCKNO,
    CLC.SPECODE AS OzelKod, -- Identifies active legal status 'ICRA'
    ISNULL(SUM(CASE WHEN CFL.SIGN = 0 THEN CFL.AMOUNT ELSE -CFL.AMOUNT END), 0) AS Bakiye,
    ISNULL(SUM(CASE WHEN CFL.SIGN = 0 AND CFL.DATE_ <= DATEADD(day, -30, GETDATE()) 
                    THEN CFL.AMOUNT ELSE 0 END), 0) AS GecikmisBakiye
FROM LG_001_CLCARD CLC WITH (NOLOCK)
LEFT JOIN LG_001_01_CLFLINE CFL WITH (NOLOCK) 
    ON CLC.LOGICALREF = CFL.CLIENTREF AND CFL.CANCELLED = 0
WHERE CLC.CODE = @TargetCariKod
GROUP BY CLC.CODE, CLC.DEFINITION_, CLC.TCKNO, CLC.SPECODE;
```

---

# SECTION 2: Mikro ERP Integration (Mikro V16, Mikro Fly, Mikro Run)

```
+----------------------------------------------------------------------------------------------------+
|                                    PANOPTESH CLOUD PMS PLATFORM                                     |
+-------------------------------------------------+--------------------------------------------------+
                                                  | JSON / mTLS
                                                  v
+----------------------------------------------------------------------------------------------------+
|                                 MIKRO ERP BRIDGE ENGINE (ON-PREMISE)                               |
+-----------------------------------+-----------------------------------+----------------------------+
                                    |                                   |
                     Mikro Web API  |                  Mikro VKOM DLL   | Direct Transactional
                      (HTTP JSON)   |                  Kernel Service   | MS SQL Writer
                                    v                                   v                            v
                        +-----------------------+           +-----------------------+    +-------------------+
                        | Mikro Kurumsal Servis |           | Mikro.DataEngine      |    | CARI_HESAPLAR     |
                        | (Fly / v16 Endpoint)  |           | (In-Process COM)      |    | MUHASEBE_FISLERI  |
                        +-----------+-----------+           +-----------+-----------+    +---------+---------+
                                    |                                   |                          |
                                    +-----------------+   +-------------+                          |
                                                      |   |                                        |
                                                      v   v                                        |
                                          +-----------------------+                                |
                                          | Mikro Business Engine |                                |
                                          | (Guid Generator,      |                                |
                                          |  Numerator Counters)  |                                |
                                          +-----------+-----------+                                |
                                                      |                                            |
                                                      +---------------------+   +------------------+
                                                                            |   |
                                                                            v   v
                                                                +-----------------------+
                                                                | MS SQL Server 2019/22 |
                                                                | MikroDB_V16_NARVEN    |
                                                                +-----------------------+
```

### 2.1 Mikro Integration Mechanisms

Mikro ERP architectures rely on **Microsoft SQL Server** as their native data store, with business logic embedded in desktop dynamic link libraries (`Mikro.DataEngine`, `VKOM`), the modern **Mikro Web API** (available in Mikro Fly / v16), or direct relational table operations.

| Integration Mechanism | Technical Implementation | Pros & Cons for Panoptesh Platform |
| :--- | :--- | :--- |
| **Mikro Web API (Mikro Kurumsal Servis)** | RESTful endpoints exposing JSON contracts for `CariKart`, `EvrakKaydet`, `Tahsilat`. | **Recommended Primary Protocol.** Validates document serials, executes balance checks, abstracts DB complexity. |
| **Mikro VKOM / DLL (`Mikro.DataEngine`)** | COM / C++ unmanaged dynamic link library invoked via Win32 interop. | **High Performance, High Maintenance.** Extremely stable for high-volume transactions, but requires dedicated Windows host runtime. |
| **Direct Database Staging & Tables** | Reading directly from MS SQL; writing into staging tables processed by Mikro background automation. | **Permitted strictly for bulk annual aidat accrual** using Mikro Staging tables with predefined serial and GUID constraints. |

---

### 2.2 Core Mikro Database Table Schemas & Key Mapping

In Mikro V16 / Fly, all primary entities are indexed via globally unique identifiers (`cha_Guid`, `muh_Guid`, `sth_Guid`) and dual serial identifiers (`cha_evrakno_seri`, `cha_evrakno_sira`).

```
                CARI_HESAPLAR (Master Accounts)
                ├── cari_Guid (PK: uniqueidentifier)
                ├── cari_kod (nvarchar(25)) <------ UNIQUE KEY: DM.A01.104.28.01
                ├── cari_unvan1 (nvarchar(50))
                ├── cari_vkn_tckn (nvarchar(11))
                ├── cari_vergi_dairesi (nvarchar(20))
                └── cari_hareket_tipi (tinyint: 0=Müşteri, 1=Satıcı)
                             |
                             | 1:N Relationship
                             v
             CARI_HESAP_HAREKETLERI (AR/AP Ledger)
             ├── cha_Guid (PK: uniqueidentifier)
             ├── cha_kod (FK -> cari_kod)
             ├── cha_tarihi (datetime)
             ├── cha_evrak_tip (tinyint: 1=Tahsilat, 3=Fatura, 6=Virman)
             ├── cha_evrakno_seri (nvarchar(4))
             ├── cha_evrakno_sira (int)
             ├── cha_meblag (float)
             ├── cha_aratoplam (float)
             ├── cha_ft_vergi1 (float) -> KDV %10/%20
             ├── cha_ft_vergi2 (float) -> %2 Konaklama Vergisi
             └── cha_tip (tinyint: 0=Borç, 1=Alacak)
```

#### Critical Integrity Rules in Mikro DB Writes
1. **Numerator Serialization:** Every generated voucher must lock and increment the active sequence in `NUMARATOR` table for the corresponding `evrak_tip` and `seri`. Writing duplicate or skipped sequence numbers corrupts official journal order (*Yevmiye Sıra No*).
2. **GUID Integrity:** Every row inserted across `CARI_HESAP_HAREKETLERI`, `MUHASEBE_FISLERI`, or `STOK_HAREKETLERI` must carry a standard RFC 4122 Version 4 UUID.
3. **Double-Entry Synchronization:** Invoices written to `FATURALAR` must generate reciprocal entries in `CARI_HESAP_HAREKETLERI` and `MUHASEBE_FISLERI` within a single atomic MS SQL transaction (`BEGIN TRANSACTION ... COMMIT`).

---

### 2.3 Timeshare Aidat Accrual Vouchers & Folio Closeout

#### Automated Mass Aidat Accrual (Toplu Aidat Tahakkuku)
At the start of the fiscal year, Narven accrues annual maintenance dues for 10,000+ timeshare accounts.
- **Document Pattern:** Toplu Borç Dekontu / Cari Virman Fişi
- **Debit Entry:** `120.02.BLOK.DAIRE.DEVRE` (Timeshare Owner Cari Account)
- **Credit Entry:** `600.02.001` (Yıllık İşletme & Bakım Aidat Geliri) & `391.01.020` (Hesaplanan KDV %20)
- **Batch Processing SLA:** Executed as transactional chunked batches (500 records per transaction chunk) through Mikro API or Staging Broker to prevent SQL Server table-level locking (`LCK_M_X`).

#### Guest Folio Closeout & Invoice Posting
When a guest checks out of the hotel or settles extra charges:
1. **Folio Finalization:** Panoptesh closes all active folio windows (Room Charges, F&B, Thermal/SPA, Retail).
2. **Tax Splitting:** Lines are split into KDV (%10, %20), %2 Konaklama Vergisi, and exempt charges.
3. **Payment Reconciliation:** Direct payments (Cash, Credit Card, VPOS) generate matching credit entries in Mikro `CARI_HESAP_HAREKETLERI` offsetting the invoice debit.
4. **Voucher Generation:** A completed `FATURA` record is instantiated in Mikro with automatic e-Arşiv / e-Fatura flags set based on recipient tax profile.

---

# SECTION 3: Official KBS (Kimlik Bildirme Sistemi - EGM & Jandarma AKBS)

```
                                  GUEST CHECK-IN / CHECK-OUT EVENT
                                                 |
                                                 v
                            +------------------------------------------+
                            | Panoptesh Core Identity Validation Engine |
                            | - NVİ KPS Checksum Algorithm             |
                            | - ISO 3166-1 / Göç İdaresi Code Mapping  |
                            | - Vehicle Plate String Normalization     |
                            +--------------------+---------------------+
                                                 |
                                 ACID Transactional Persistence
                                                 v
                            +------------------------------------------+
                            | PostgreSQL: Outbox Pattern Queue         |
                            | TABLE: `kbs_dispatch_outbox`             |
                            | (status: PENDING, retry_count: 0)        |
                            +--------------------+---------------------+
                                                 |
                                 CDC / Debezium / Event Worker
                                                 v
                            +------------------------------------------+
                            | High-Throughput KBS Dispatch Worker      |
                            | (Mutual TLS, WS-Security, AES Payload)   |
                            +--------------------+---------------------+
                                                 |
                       +-------------------------+-------------------------+
                       |                                                   |
                       v                                                   v
         [Jandarma AKBS Web Service]                           [EGM KBS Web Service]
          (Bolu Narven Jurisdiction)                         (Municipal Police Units)
                       |                                                   |
                       +-------------------------+-------------------------+
                                                 |
                                     HTTP 200 OK / Fault Schema
                                                 v
                            +------------------------------------------+
                            | Cryptographic Audit Record Generator     |
                            | - Store Request/Response Hash (SHA-256)  |
                            | - Store Official Government Reference ID |
                            | - Release Room Lock / Issue Wristband    |
                            +------------------------------------------+
```

### 3.1 Legal Mandate & Statutory Risks

Under **1774 Sayılı Kimlik Bildirme Kanunu** (amended by Statutory Decree **678 Sayılı KHK** and Law **680 Sayılı KHK**):
1. **Mandatory Instant Notification (*Anlık Bildirim Zorunluluğu*):** All commercial accommodation facilities, hotels, timeshare complexes, and bungalow villages must record and transmit the identity of every arriving and departing guest to the law enforcement database **immediately upon arrival or departure**.
2. **Jurisdiction Demarcation:**
   - **Emniyet Genel Müdürlüğü (EGM):** Urban municipal police territories.
   - **Jandarma Genel Komutanlığı (AKBS - Asayiş Kimlik Bildirim Sistemi):** Rural / extra-municipal zones.  
   *Operational Context:* **Narven Termal Kasaba** is located in Demirciler Köyü / Bolu Merkez, falling under the official territorial jurisdiction of **Jandarma Genel Komutanlığı (AKBS)**.
3. **Statutory Penalties:** Non-compliance, failure to report, delayed reporting, or data discrepancies incur statutory administrative monetary fines (*İdari Para Cezası*) assessed **per unreported person, per day**, subject to annual revaluation (*Yeniden Değerleme Oranı*). Repeated failure within the same calendar year triggers **administrative shutdown of the facility and revocation of tourism operating licenses**.

---

### 3.2 Protocol Architecture: EGM KBS vs Jandarma AKBS

| Parameter | Jandarma AKBS Protocol (Target: Narven) | EGM KBS Protocol |
| :--- | :--- | :--- |
| **Transport Layer** | HTTPS with TLS 1.3, Mandatory Static IP Whitelisting, Mutual TLS (mTLS) with Client Certificates. | HTTPS with TLS 1.2/1.3, Fixed Public IP Verification. |
| **Messaging Standard** | SOAP 1.1 / 1.2 with WS-Security (`UsernameToken` + Password Digest) and XML Digital Signature. | SOAP 1.1 over HTTPS with basic XML parameter marshaling (`KimlikBildirimServisi.asmx`). |
| **Authentication Flow** | Session-based Token Exchange or Per-Request WS-Security Header containing Facility ID, User, Password, and Dynamic Salt. | Fixed `KullaniciAdi`, `Sifre`, and `TesisKodu` embedded in SOAP Envelope Body. |
| **Encryption Standard** | Symmetric Payload Encryption (AES-256-CBC) with dynamic RSA session keys for guest PII strings. | TLS channel encryption + Base64-encoded XML string envelopes. |

#### Data Field Contract & Validation Rules

```
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Field Name        | Type & Length       | Mandatory | Strict Validation & Normalization Rules                     |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| TCKN              | Numeric String (11) | Yes (TR)  | 11 digits, algorithm:                                       |
|                   |                     |           | D1 != 0                                                     |
|                   |                     |           | D10 = ((D1+D3+D5+D7+D9)*7 - (D2+D4+D6+D8)) mod 10           |
|                   |                     |           | D11 = (D1+D2+D3+D4+D5+D6+D7+D8+D9+D10) mod 10               |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Ad (First Name)   | Varchar(50)         | Yes       | Turkish UTF-8 characters normalized (İ, I, Ş, Ğ, Ç, Ö, Ü).  |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Soyad (Surname)   | Varchar(50)         | Yes       | Fully capitalized, clean of special characters or titles.   |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Baba Adı          | Varchar(50)         | Yes (TR)  | Mandatory for TR citizens; fallback to '-' for foreigners.  |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Doğum Tarihi      | Date (YYYY-MM-DD)   | Yes       | ISO format; validated against NVİ database records.         |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Cinsiyet (Gender) | Char(1)             | Yes       | Enumeration: 'E' (Erkek / Male), 'K' (Kadın / Female).     |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Uyruk (Country)   | Char(3)             | Yes       | ISO 3166-1 alpha-3 code (e.g., 'TUR', 'DEU', 'GBR', 'SAU'). |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Belge Türü        | Tinyint             | Yes       | 1=TCKK, 2=Pasaport, 3=İkamet İzni, 4=Geçici Koruma Kimliği. |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Belge Seri / No   | Varchar(30)         | Yes (Non) | Mandatory if nationality is non-TUR. Pasaport / Belge No.   |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Giriş Zamanı      | DateTime            | Yes       | Format: YYYY-MM-DDTHH:mm:ss (Local Time UTC+3).             |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Çıkış Zamanı     | DateTime            | Cond.     | Populated strictly upon Check-out event dispatch.           |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Oda No            | Varchar(10)         | Yes       | Apartment / Room number (e.g., 'A01-104').                  |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
| Plaka (Plate)     | Varchar(15)         | Optional  | Vehicle registration plate. Normalized (spaces removed).    |
+-------------------+---------------------+-----------+-------------------------------------------------------------+
```

---

### 3.3 Zero-Drop Offline Queueing & Fault Tolerance

Government law enforcement web services experience scheduled maintenance windows, intermittent packet drops, and unexpected DNS failures. Under no circumstance should a front desk check-in operation halt or lose a statutory notification.

#### Transactional Outbox & Resiliency Architecture
1. **ACID Outbox Commitment:** The front desk check-in transaction writes the guest registration state and inserts a row into `kbs_dispatch_outbox` inside a single PostgreSQL database transaction.
2. **Worker Dispatch with Exponential Backoff:**
   - Attempt 1: Immediate dispatch ($T = 0$).
   - Attempt 2: $T = +15 \text{ seconds}$.
   - Attempt 3: $T = +45 \text{ seconds}$.
   - Attempt 4: $T = +120 \text{ seconds}$ (with randomized jitter).
3. **Dead Letter Queue (DLQ) & Escalation Alerting:**
   - If an outbox event fails to receive an HTTP 200 / ACK within **10 minutes**, it is moved to the High-Priority DLQ.
   - Triggers an automated priority alert to the Duty Manager, General Manager, and Night Auditor via SMS and dashboard modal.
   - Generates a pre-formatted, encrypted backup CSV/XML export ready for manual submission via the official Gendarme Web Portal if API connectivity is severed at the state level.
4. **Cryptographic Proof of Dispatch:**
   - Stores SHA-256 hash of outgoing XML payload, incoming acknowledgment token, server timestamp, and HTTP transaction ID in immutable audit log `kbs_audit_ledger`.
   - Protects the facility against erroneous administrative fines during police/jandarma cross-examinations.

---

# SECTION 4: GİB %2 Konaklama Vergisi ve e-Belge (e-Fatura / e-Arşiv)

```
                            GUEST FOLIO FINALIZATION / CHECK-OUT
                                             |
                                             v
                           +------------------------------------+
                           | Folio Charge Classifier Engine     |
                           +-----------------+------------------+
                                             |
                   Splits Folio Lines by Tax Base Classification
                                             |
         +-----------------------------------+-----------------------------------+
         |                                   |                                   |
         v                                   v                                   v
+-----------------------+           +-----------------------+           +-----------------------+
| Category A:           |           | Category B:           |           | Category C:           |
| Lodging & Stay Package|           | Non-Stay Outlets /    |           | Timeshare Deeded Dues |
| (Room, HB Breakfast,  |           | Non-Resident Retail   |           | (Aidat Maintenance,   |
|  Inclusive Spa Access)|           | (Day Visitor Spa/F&B) |           |  Sinking Fund, Repair)|
+-----------+-----------+           +-----------+-----------+           +-----------+-----------+
            |                                   |                                   |
            v                                   v                                   v
+-----------------------+           +-----------------------+           +-----------------------+
| Tax Rules:            |           | Tax Rules:            |           | Tax Rules:            |
| 1. Net Lodging Base   |           | 1. Net Service Base   |           | 1. Net Aidat Base     |
| 2. Konaklama Vergisi  |           | 2. Konaklama Vergisi  |           | 2. Konaklama Vergisi  |
|    Rate: 2.00%        |           |    Rate: 0.00%        |           |    Rate: 0.00%        |
| 3. KDV Rate: 10.00%   |           | 3. KDV Rate: 10%/20%  |           | 3. KDV Rate: 20.00%   |
+-----------+-----------+           +-----------+-----------+           +-----------+-----------+
            |                                   |                                   |
            +-----------------------------------+-----------------------------------+
                                                |
                                                v
                           +------------------------------------+
                           | UBL-TR 1.2 XML Document Generator  |
                           | Tax Code 0059 (%2 Konaklama)       |
                           | Tax Code 0015 (KDV)                |
                           +-----------------+------------------+
                                             |
                                mTLS Private Integrator API
                                             v
                           +------------------------------------+
                           | GİB Mailbox / Schematron Validator |
                           +------------------------------------+
```

### 4.1 Legal Grounding: 6802 Sayılı Gider Vergileri Kanunu (Madde 34)

Enacted under Law No. 7194 and implemented on January 1, 2023, the **%2 Konaklama Vergisi (Accommodation Tax)** applies to overnight hospitality services in Turkey.

#### Critical Computation Principles
1. **Independent Calculation from KDV (KDV Öncesi Bağımsız Hesaplama):**
   - The Accommodation Tax base is the **net price of the accommodation service**, excluding KDV.
   - The Accommodation Tax itself is **not included** in the KDV calculation base!
   - KDV and Konaklama Vergisi are calculated strictly in parallel from the same net base amount.

#### Mathematical Formulation
$$\text{Net Konaklama Matrahı} = N$$
$$\text{Konaklama Vergisi Tutarı (Vergi Kodu 0059)} = N \times 0.02$$
$$\text{KDV Matrahı (Vergi Kodu 0015)} = N$$
$$\text{KDV Tutarı (\%10)} = N \times 0.10$$
$$\text{Toplam Fatura Bedeli} = N + (N \times 0.02) + (N \times 0.10) = N \times 1.12$$

*Concrete Financial Example (1 Night Standard Suite at Narven):*
- Gross Rate Billed: $1,120.00 \text{ TL}$
- Net Accommodation Base ($N$): $1,000.00 \text{ TL}$
- %2 Konaklama Vergisi: $1,000.00 \times 0.02 = \mathbf{20.00 \text{ TL}}$
- %10 KDV: $1,000.00 \times 0.10 = \mathbf{100.00 \text{ TL}}$
- **Total Payable Invoice Amount:** $1,000.00 + 20.00 + 100.00 = \mathbf{1,120.00 \text{ TL}}$

#### Package Bundling Rules
- **Half-Board / Full-Board Packages:** When lodging is sold as an inclusive package (e.g., Bed & Breakfast, Thermal Bath Entry + Room), the **entire package price** is legally classified as accommodation service and subject to %2 Konaklama Vergisi.
- **Unbundled / Extra Folio Items:** If a staying guest dines at the Alakart Restaurant, buys items from the kasaba market, or books an extra paid massage therapy that is *not included in the basic lodging package*, these services are billed as standalone sales. They incur standard KDV (%10 or %20) and are **strictly exempt from the 2% Konaklama Vergisi**.
- **Day Visitors (Günübirlik Misafir):** Non-resident guests using thermal pools, Turkish baths, or restaurants pay standard KDV (%10/%20); %2 Konaklama Vergisi **does not apply** because no overnight lodging occurs.

#### Timeshare (Devremülk) Fiscal Distinction
- **Annual Maintenance Fee (*İşletme Aidatı*):** Deeded timeshare owners exercising their statutory right of stay under their title deed (*Kat Mülkiyeti Kanunu devremülk hakkı*) pay an annual maintenance fee. Under GİB rulings, this aidat represents shared real property expense coverage, **not a commercial accommodation service**. Thus, Aidat invoices are billed with %20 KDV, with **0% Konaklama Vergisi**.
- **Timeshare Rental Pool Guest Stays:** If an owner surrenders their week to Narven's commercial rental pool to be rented to third-party hotel guests, the transient guest's lodging transaction constitutes a commercial accommodation sale and **is fully subject to %2 Konaklama Vergisi**.

---

### 4.2 UBL-TR 1.2 XML Standards & Schematron Mapping

All electronic invoices (e-Fatura for registered tax entities, e-Arşiv Fatura for consumers) must comply with the GİB UBL-TR 1.2 XML schema.

#### UBL-TR Tax Scheme Nodes
1. **KDV Element:**
   - `cac:TaxCategory/cac:TaxScheme/cbc:Name`: `KDV`
   - `cac:TaxCategory/cac:TaxScheme/cbc:TaxTypeCode`: `0015`
2. **Konaklama Vergisi Element:**
   - `cac:TaxCategory/cac:TaxScheme/cbc:Name`: `Konaklama Vergisi`
   - `cac:TaxCategory/cac:TaxScheme/cbc:TaxTypeCode`: `0059`

#### Authoritative UBL-TR 1.2 XML Invoice Snippet
```xml
<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
    <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
    <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
    <cbc:ProfileID>TICARIFATURA</cbc:ProfileID>
    <cbc:ID>NRV2026000000452</cbc:ID>
    <cbc:CopyIndicator>false</cbc:CopyIndicator>
    <cbc:UUID>e4b3c9a1-7d2e-4b5c-8901-23456789abcd</cbc:UUID>
    <cbc:IssueDate>2026-10-08</cbc:IssueDate>
    <cbc:IssueTime>11:30:00</cbc:IssueTime>
    <cbc:InvoiceTypeCode>SATIS</cbc:InvoiceTypeCode>
    <cbc:DocumentCurrencyCode>TRY</cbc:DocumentCurrencyCode>

    <!-- Document-Level Tax Total Aggregation -->
    <cac:TaxTotal>
        <cbc:TaxAmount currencyID="TRY">120.00</cbc:TaxAmount>
        <!-- %10 KDV Subtotal -->
        <cac:TaxSubtotal>
            <cbc:TaxableAmount currencyID="TRY">1000.00</cbc:TaxableAmount>
            <cbc:TaxAmount currencyID="TRY">100.00</cbc:TaxAmount>
            <cbc:Percent>10</cbc:Percent>
            <cac:TaxCategory>
                <cac:TaxScheme>
                    <cbc:Name>KDV</cbc:Name>
                    <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
                </cac:TaxScheme>
            </cac:TaxCategory>
        </cac:TaxSubtotal>
        <!-- %2 Konaklama Vergisi Subtotal -->
        <cac:TaxSubtotal>
            <cbc:TaxableAmount currencyID="TRY">1000.00</cbc:TaxableAmount>
            <cbc:TaxAmount currencyID="TRY">20.00</cbc:TaxAmount>
            <cbc:Percent>2</cbc:Percent>
            <cac:TaxCategory>
                <cac:TaxScheme>
                    <cbc:Name>Konaklama Vergisi</cbc:Name>
                    <cbc:TaxTypeCode>0059</cbc:TaxTypeCode>
                </cac:TaxScheme>
            </cac:TaxCategory>
        </cac:TaxSubtotal>
    </cac:TaxTotal>

    <!-- Legal Monetary Totals -->
    <cac:LegalMonetaryTotal>
        <cbc:LineExtensionAmount currencyID="TRY">1000.00</cbc:LineExtensionAmount>
        <cbc:TaxExclusiveAmount currencyID="TRY">1000.00</cbc:TaxExclusiveAmount>
        <cbc:TaxInclusiveAmount currencyID="TRY">1120.00</cbc:TaxInclusiveAmount>
        <cbc:PayableAmount currencyID="TRY">1120.00</cbc:PayableAmount>
    </cac:LegalMonetaryTotal>

    <!-- Invoice Line: Overnight Accommodation -->
    <cac:InvoiceLine>
        <cbc:ID>1</cbc:ID>
        <cbc:InvoicedQuantity unitCode="DAY">1</cbc:InvoicedQuantity>
        <cbc:LineExtensionAmount currencyID="TRY">1000.00</cbc:LineExtensionAmount>
        <cac:TaxTotal>
            <cbc:TaxAmount currencyID="TRY">120.00</cbc:TaxAmount>
            <cac:TaxSubtotal>
                <cbc:TaxableAmount currencyID="TRY">1000.00</cbc:TaxableAmount>
                <cbc:TaxAmount currencyID="TRY">100.00</cbc:TaxAmount>
                <cbc:Percent>10</cbc:Percent>
                <cac:TaxCategory>
                    <cac:TaxScheme>
                        <cbc:Name>KDV</cbc:Name>
                        <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
                    </cac:TaxScheme>
                </cac:TaxCategory>
            </cac:TaxSubtotal>
            <cac:TaxSubtotal>
                <cbc:TaxableAmount currencyID="TRY">1000.00</cbc:TaxableAmount>
                <cbc:TaxAmount currencyID="TRY">20.00</cbc:TaxAmount>
                <cbc:Percent>2</cbc:Percent>
                <cac:TaxCategory>
                    <cac:TaxScheme>
                        <cbc:Name>Konaklama Vergisi</cbc:Name>
                        <cbc:TaxTypeCode>0059</cbc:TaxTypeCode>
                    </cac:TaxScheme>
                </cac:TaxCategory>
            </cac:TaxSubtotal>
        </cac:TaxTotal>
        <cac:Item>
            <cbc:Description>Thermal Suite Konaklama (1 Gece)</cbc:Description>
            <cbc:Name>Konaklama Hizmeti</cbc:Name>
        </cac:Item>
        <cac:Price>
            <cbc:PriceAmount currencyID="TRY">1000.00</cbc:PriceAmount>
        </cac:Price>
    </cac:InvoiceLine>
</Invoice>
```

---

# SECTION 5: Turkish Bank Virtual POS (Sanal POS) & Payment Routing

```
                     GUEST / OWNER PAYMENT CHECKOUT
                                   |
                                   v
             +-------------------------------------------+
             | Panoptesh Smart BIN Analyzer Engine        |
             | - Reads First 6-8 Digits of Card (PAN)    |
             | - Identifies Card Family & Issuer Bank    |
             | - Detects Commercial vs Consumer Card     |
             +---------------------+---------------------+
                                   |
                                   v
             +-------------------------------------------+
             | Dynamic Routing & Installment Engine      |
             | Matches Optimal Direct Bank vs Aggregator |
             +---------------------+---------------------+
                                   |
       +---------------------------+---------------------------+
       |                           |                           |
       v                           v                           v
[Garanti BBVA GVP]       [Akbank/İşbank Nestpay]     [Yapı Kredi Posnet]
(Bonus Network)          (Axess / Maximum Network)   (World Network)
       |                           |                           |
       +---------------------------+---------------------------+
                                   |
                  Network Error / Gateway Timeout?
                                   v
                  +---------------------------------+
                  | Resilient Fallback Router       |
                  | Primary: PayTR / Backup: iyzico |
                  +----------------+----------------+
                                   |
                                   v
                  +---------------------------------+
                  | EMVCo 3D Secure 2.0 Challenge   |
                  | Bank ACS / OTP Authentication   |
                  +----------------+----------------+
                                   |
                                   v
                  +---------------------------------+
                  | Settlement & ERP Reconciliation |
                  +---------------------------------+
```

### 5.1 Turkish Direct Bank Virtual POS Architecture

The banking sector in Turkey is consolidated around four dominant Virtual POS gateway backbones. A high-volume enterprise property cannot rely on a single gateway; direct bank connections are necessary to minimize interchange fees and offer proprietary installment options.

| Bank Gateway Infrastructure | Target Banks in Turkey | Communication Protocol | Cryptographic Authentication |
| :--- | :--- | :--- | :--- |
| **Nestpay (Asseco SEE / Payten)** | Türkiye İş Bankası, Akbank, Halkbank, Ziraat Bankası, TEB, ING | XML over HTTPS & REST JSON APIs. Commands: `Auth`, `PreAuth`, `PostAuth`, `Void`, `Credit`. | HMAC-SHA512 dynamic signature calculated over concatenation of `clientId`, `oid`, `amount`, `okUrl`, `failUrl`, `rnd`, and `StoreKey`. |
| **Garanti BBVA Virtual POS (GVP)** | Garanti BBVA, Denizbank | Proprietary XML dialect (`GVPSRequest` / `GVPSResponse`) over HTTPS. | SHA-512 Hash calculation over `Password`, `TerminalID`, `OrderID`, `Amount`, `CurrencyCode`, and `StoreKey`. |
| **Yapı Kredi Posnet** | Yapı Kredi Bankası, Albaraka Türk, Anadolubank | Posnet XML / JSON API. Supports Worldcard loyalty point redemption (*Worldpuan*). | Dynamic Hash key exchange combined with Terminal ID and Merchant ID encryption. |
| **Estpos / InterVPOS (QNB Finansbank)** | QNB Finansbank | XML API. CardFinans family. | SHA-256 / SHA-512 MAC signature generation. |

#### Aggregator Fallback Topology (PayTR & iyzico)
- **Circuit Breaker Pattern:** If any direct bank endpoint yields consecutive network timeouts (HTTP 5xx, or bank response codes `91: System Timeout`, `96: System Malfunction`, `99: General System Error`) exceeding a 5% error threshold over 60 seconds, the router automatically trips.
- **Failover Routing:** Transactions are seamlessly redirected to **PayTR** (primary fallback) or **iyzico** (secondary fallback) with automatic recalculation of the merchant discount rate (MDR).

---

### 5.2 Card Brand Recognition & BIN Engine

Turkish banks operate highly competitive loyalty card families. Installments can only be processed if the transaction is routed to the acquiring bank of that specific card family or an authorized inter-family sharing partner.

```
+----------------+-----------------------------+------------------------------------+--------------------------+
| Card Family    | Primary Anchor Banks        | Participating / Licensing Banks    | BIN Range Prefix Pattern |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **Bonus**      | Garanti BBVA                | Denizbank, TEB, Şekerbank,         | 540061, 540667, 540668,  |
|                |                             | Fibabanka, Türkiye Finans          | 554960, 428220, 428221   |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **World**      | Yapı Kredi                  | Vakıfbank, Anadolubank             | 450634, 454359, 454360,  |
|                |                             |                                    | 540129, 540130, 547287   |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **Maximum**    | Türkiye İş Bankası          | Ziraat Bankası (Bankkart Maximum)  | 454314, 454315, 510118,  |
|                |                             |                                    | 543087, 547244, 552608   |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **Axess**      | Akbank                      | Odeabank (Wings, Free)             | 557113, 552879, 435508,  |
|                |                             |                                    | 409001, 526955, 450803   |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **CardFinans** | QNB Finansbank              | Enpara                             | 512685, 516358, 431012,  |
|                |                             |                                    | 431013, 547284, 552096   |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **Paraf**      | Halkbank                    | Halkbank Ticari                    | 534249, 545616, 520932,  |
|                |                             |                                    | 435740, 435741, 403816   |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **Bankkart**   | Ziraat Bankası              | Ziraat Katılım                     | 589004, 475284, 532835   |
+----------------+-----------------------------+------------------------------------+--------------------------+
| **Troy**       | BKM (All Member Banks)      | National Card Scheme (Domestic)    | 979200 – 979289          |
+----------------+-----------------------------+------------------------------------+--------------------------+
```

#### BIN Migration Notice: 8-Digit BIN Support (ISO/IEC 7812-1)
The engine supports both legacy 6-digit BIN lookup and the mandatory **8-digit BIN structure** established by Visa, Mastercard, and BKM to prevent false-positive card family classification.

---

### 5.3 Installment Matrix & BDDK Regulatory Boundaries

The Turkish **Banking Regulation and Supervision Agency (BDDK - Bankacılık Düzenleme ve Denetleme Kurumu)** strictly regulates credit card installment allowances based on spending categories:

1. **Domestic Tourism / Accommodation (Yurt İçi Turizm / Konaklama):**
   - Maximum permitted installment limit for individual consumer cards: **Up to 3 – 6 installments** (subject to macroprudential circulars).
2. **Timeshare Dues / Deeded Maintenance (*Aidat Ödemeleri*):**
   - Categorized under real estate management and facility maintenance expenses: Permitted **up to 6 – 12 installments** on consumer cards, or custom recurring payment structures.
3. **Corporate / Commercial Cards (Ticari / Kurumsal Kredi Kartları):**
   - **Exempt from consumer installment restrictions**: Permitted **up to 12 – 18 installments** across all business expenditure categories.

#### Dynamic Commission & Interest Split Matrix

```
+------------------+-------------------------+-------------------------+-------------------------+
| Installment Step | Base Bank Commission    | Panoptesh Surcharge Rule | Net Settlement Flow     |
| (Taksit Sayısı)  | (MDR % to Hotel)        | (Interest to Guest)     |                         |
+------------------+-------------------------+-------------------------+-------------------------+
| **Tek Çekim (1)**| 1.85% – 2.40%           | 0.00% (Vade Farksız)    | Guest pays 1,000 TL     |
|                  |                         |                         | Hotel receives 980 TL   |
+------------------+-------------------------+-------------------------+-------------------------+
| **3 Taksit**     | 4.20% – 5.10%           | 0.00% (Hotel Absorbed)  | Guest pays 1,000 TL     |
|                  |                         | OR +4.50% (Vade Farklı) | (3 x 333.33 TL)         |
+------------------+-------------------------+-------------------------+-------------------------+
| **6 Taksit**     | 7.80% – 8.90%           | Split Model:            | Guest pays 1,040 TL     |
|                  |                         | 4.00% Hotel / 4.00% Ptr | Balanced yield          |
+------------------+-------------------------+-------------------------+-------------------------+
| **9 Taksit**     | 11.50% – 13.20%         | +11.50% Surcharge       | Guest pays 1,115 TL     |
| (Commercial Only)|                         | (Full Guest Interest)   | (9 x 123.88 TL)         |
+------------------+-------------------------+-------------------------+-------------------------+
| **12 Taksit**    | 14.80% – 16.50%         | +15.00% Surcharge       | Approved for Timeshare  |
| (Commercial Only)|                         | (Contracted Timeshare)  | Annual Dues Only        |
+------------------+-------------------------+-------------------------+-------------------------+
```

---

### 5.4 Mandatory 3D Secure 2.0 (EMVCo 3DS 2.2/2.3) Architecture

Under **TCMB (Central Bank of the Republic of Turkey)** and **BKM** security mandates, 3D Secure is legally mandatory for all card-not-present (CNP) e-commerce transactions originating on domestic cards.

```
Misafir Tarayıcı/Portal                Panoptesh Backend                 Banka Sanal POS (MPI/ACS)
       |                                      |                                      |
       | 1. Kart Bilgisi Gir (PAN, Exp, CVV)  |                                      |
       |------------------------------------->|                                      |
       |                                      | 2. BIN Tespiti & Taksit Seçimi       |
       |                                      | 3. 3DS 2.0 Kayıt & Hash İmzala       |
       |                                      |------------------------------------->|
       |                                      |                                      |
       |                                      | 4. ACS URL + 3DS HTML Form Döndür    |
       |                                      |<-------------------------------------|
       | 5. Otomatik Submit (3DS POST)        |                                      |
       |---------------------------------------------------------------------------->|
       |                                                                             |
       | 6. SMS OTP / Banka Mobil Onay Ekranı                                        |
       | <=========================================================================> |
       |                                                                             |
       | 7. ACS Onay Sonrası Redirect (okUrl)                                        |
       |------------------------------------->|                                      |
       |                                      | 8. Auth/Provizyon Onay Talebi        |
       |                                      |    (md, xid, eci, cavv Parametreleri)|
       |                                      |------------------------------------->|
       |                                      |                                      |
       |                                      | 9. Provizyon Başarılı (AuthCode, 200)|
       |                                      |<-------------------------------------|
       | 10. Ödeme Başarılı & Folio Kapatıldı |                                      |
       |<-------------------------------------|                                      |
```

#### EMV 3D Secure 2.0 Parameter Verification Table

| Security Parameter | Protocol Source | Validation Criteria & Security Function |
| :--- | :--- | :--- |
| `md` / `MDStatus` | Bank ACS / Directory Server | Status `1`, `2`, `3`, or `4` indicates full cryptographic 3D authentication. Status `0` or `7` indicates authentication failure; transaction must be aborted. |
| `cavv` / `xid` | Cardholder Authentication Verification | Cryptographic token generated by issuing bank proving consumer entered valid SMS OTP. Passed to financial authorization endpoint to guarantee liability shift. |
| `eci` (Electronic Commerce Indicator) | Visa / Mastercard / Troy Scheme | Values `02` / `05` (Mastercard / Visa Fully Authenticated). **Protects Narven against chargeback fraud (Ters İbraz / Harcama İtirazı)** by shifting liability to issuing bank. |
| Device Fingerprint Payload | Client Browser / Mobile App | Collects screen resolution, color depth, browser language, timezone, user-agent, and IP to satisfy 3DS 2.0 Risk-Based Authentication (RBA). |

---

# SECTION 6: Unified System Integration Blueprint for Narven

The diagram below synthesizes the complete enterprise interaction loop during a unified guest transaction cycle at Narven Termal Kasaba:

```
[ FRONT DESK / GUEST CHECK-IN ]
              |
              +---> [1] REAL-TIME DEBT CHECK ---> (Query SQL Replica LG_001_01_CLFLINE)
              |                                   Result: Debt = 0 TL -> Proceed Check-In
              |
              +---> [2] OFFICIAL KBS NOTIFICATION -> (PostgreSQL Outbox -> SOAP Worker)
              |                                      Transmits Guest Data to Jandarma AKBS
              |                                      Audit: SHA-256 Logged & Reference Saved
              |
[ GUEST STAY & RESORT USAGE ]
              |
              +---> [3] WRISTBAND / OUTLET POS ---> Post charges to Room Folio
              |
[ CHECK-OUT & SETTLEMENT ]
              |
              +---> [4] VIRTUAL POS ENGINE -------> Direct Bank Gateway (Nestpay / GVP)
              |                                     3D Secure 2.0 Auth -> T+1 Settlement
              |
              +---> [5] GİB E-FATURA GENERATION --> Computes 2% Konaklama Vergisi (Tax 0059)
              |                                     Computes 10% / 20% KDV (Tax 0015)
              |                                     Emits UBL-TR 1.2 XML to Integrator
              |
[ 03:00 AM NIGHT AUDIT ]
              |
              +---> [6] LOGO / MIKRO ERP SYNC ----> Dispatches Mahsup Fişi (TRCODE 4)
                                                    Balances 600 Revenue, 360 Tax, 108 VPOS
```

---

## Conclusion & Architectural Sign-Off

This architectural research study establishes an enterprise-grade, legally compliant, and operationally resilient foundation tailored specifically to the complex realities of **Narven Termal Kasaba**:
1. **Logo & Mikro Integrations** guarantee financial ledger integrity through API-first transactions while utilizing read-only replicas for sub-millisecond debt checks.
2. **Jandarma AKBS Implementation** enforces zero-drop transactional outbox patterns, safeguarding the resort from catastrophic statutory penalties under Law No. 1774.
3. **GİB %2 Konaklama Vergisi & UBL-TR Engine** strictly adheres to Turkish fiscal standards, preventing tax miscalculations across unbundled packages and timeshare maintenance fees.
4. **Direct Bank Virtual POS Router** secures liability shift through EMV 3D Secure 2.0 while maximizing commercial yield across Turkish installment card families.

*Document finalized for technical review and downstream implementation planning.*
