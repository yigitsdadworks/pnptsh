# Panoptesh Hotel PMS — External Integrations & Live API Cutover Guide

**Purpose**: Master reference of every external API, protocol, credential, PostgreSQL table, and pre-built adapter hook laid down in Panoptesh so live external connections can be plugged in cleanly when ready — with zero database schema changes or Core PMS rewrites.

---

## Security & Credential Storage Base (Already Built)
- **PostgreSQL Table**: `public.system_integration_credential` (forced Tenant RLS)
- **Encryption**: AES-256-GCM (`enc:v1:<iv>:<tag>:<ciphertext>`) via `encryptIntegrationSecret()` / `decryptIntegrationSecret()` in `packages/db/src/repositories/external-integration-adapters.ts`, keyed from `PANOPTES_PCI_VAULT_KEK`.
- **API Endpoints**:
  - `GET /api/core-pms/integrations/credentials` (always returns masked previews — never plaintext)
  - `POST /api/core-pms/integrations/credentials` (encrypts `secretPlaintext` on write)
- **Production Auth Hardening**: Set `PANOPTESH_DISABLE_LEGACY_STAFF_FALLBACK=true` (or `NODE_ENV=production`) to enforce PostgreSQL-only `public.iam_staff_user` authentication.

---

## 1. OTA Channel Manager (Booking.com / Expedia / HotelRunner / SiteMinder)
- **What Is Already Built**:
  - **DB Tables**: `public.channel_manager_connection` (`external_hotel_id`, `sync_protocol`, `api_key_encrypted`, `webhook_signing_secret`), `public.channel_sku_mapping`, `public.ota_sync_audit_log`, `public.reservation_master.ota_booking_ref`.
  - **Repository & Endpoints**:
    - `OtaChannelManagerRepository` (`packages/db/src/repositories/ota-channel-manager-repository.ts`)
    - `POST /api/ota/push-ari` (reads real PostgreSQL `rms_daily_rate_restriction_grid` + availability)
    - `POST /api/ota/webhook/reservation-ingest` (creates `golden_profile` + `reservation_master` with overlap check)
    - `verifyOtaWebhookHmac()` in `external-integration-adapters.ts` (timing-safe HMAC-SHA256 verification)
- **External APIs to Connect Later**:
  - **Option A (Aggregator — Fastest Go-Live)**: **HotelRunner** or **SiteMinder / Channex** REST/JSON API (single integration covers Booking.com, Expedia, Airbnb, ETS, Jolly, Tatilsepeti).
    - Outbound: ARI Push (`PUT /inventory/rates`, `PUT /inventory/availability`, restrictions CTA/CTD/MinLOS/StopSell).
    - Inbound: Reservation Create/Modify/Cancel Webhook → `POST /api/ota/webhook/reservation-ingest` with `X-Webhook-Signature` verified via `verifyOtaWebhookHmac()`.
  - **Option B (Direct OTA XML)**: Booking.com Connectivity API (`OTA_HotelAvailNotifRQ` / `OTA_HotelRateAmountNotifRQ` XML) & Expedia Partner Central (EQC REST/XML).
- **Credentials Needed**: `integration_code = 'OTA_BOOKING'` or `'OTA_HOTELRUNNER'`, `external_hotel_id`, `endpoint_url`, API key/token, webhook signing secret.

---

## 2. KBS — Jandarma & Emniyet (Polis) 1774 Identity Reporting
- **What Is Already Built**:
  - **DB Tables**: `public.campus_building_block` (`kbs_authority_type`, `kbs_tesis_kodu`), `public.golden_profile` (`citizenship_country`, `tckn_or_passport`, `birth_date`), `public.reservation_stay_occupant` (`kbs_arrival_status`, `kbs_departure_status`), `public.guest_document_attachment`.
  - **KBS Check-In Gate**: `ReservationLifecycleRepository.transitionReservationStatus('CHECKED_IN')` enforces TCKN/Passport presence before check-in.
  - **XML Builder & Preview Endpoint**: `ExternalIntegrationHubRepository.buildKbsXmlPreview()` & `GET /api/core-pms/reservations/:id/kbs-xml`.
- **External APIs to Connect Later**:
  - **EGM Polis KBS** (`https://kbs.egm.gov.tr` SOAP/WCF service — `MusteriKimlikBildirimServisi`) for urban properties.
  - **Jandarma KBS** (`https://kbs.jandarma.gov.tr` SOAP/REST) for rural/thermal resort jurisdictions (e.g., Karacasu/Bolu).
  - Required operations: `GirisBildir` (on Check-In), `CikisBildir` (on Check-Out), `OdaDegistir` (on Room Move).
- **Credentials Needed**: `integration_code = 'KBS_JANDARMA'` or `'KBS_EMNIYET'`, `Tesis Kodu`, `TCKN` of authorized manager, KBS Web Service Password, and static egress IP whitelisted with EGM/Jandarma.

---

## 3. GİB e-Fatura & e-Arşiv (Official Turkish Fiscal Invoicing)
- **What Is Already Built**:
  - **DB Tables**: `public.e_document_invoice` (`gib_ettn_uuid`, `document_type`, `gib_invoice_number`, `already_sent_to_gib`, `logo_sync_status`), `public.legal_entity_vkn`, `public.statutory_tax_rate_schedule` (live KDV + Konaklama Vergisi rates), `public.folio_ledger_entry`.
  - **Sequential Numbering & UBL-TR Builder**:
    - `POST /api/core-pms/folio/:id/issue-invoice` (mints sequential `PNTYYYY000000001` + ETTN UUID)
    - `ExternalIntegrationHubRepository.buildGibUblTrXmlPreview()` & `GET /api/core-pms/invoices/:id/ubl-xml`.
- **External APIs to Connect Later**:
  - Licensed GİB Özel Entegratör API (e.g., **QNB eFinans**, **Foriba / Sovos**, **Uyumsoft**, **Logo e-Çözümler**, or **BizimHesap / Paraşüt**):
    - `checkMükellef(vknOrTckn)` → determines `E_FATURA` vs `E_ARSIV`.
    - `sendInvoiceUblTr(xml, ettnUuid)` → dispatches signed UBL-TR 1.2 XML and flips `already_sent_to_gib = true`.
    - `getInvoicePdf(ettnUuid)` → returns official GİB PDF.
  - Optional Accounting ERP Sync: **Logo Tiger / Go3** REST/XML Mahsup Voucher export from `night_audit_run_log`.
- **Credentials Needed**: `integration_code = 'GIB_EFATURA'`, Integrator Username/Password or API Key, Mali Mühür / e-İmza HSM certificate (hosted by integrator), Seller VKN & Tax Office in `public.legal_entity_vkn`.

---

## 4. Turkish Bank VPOS & Payment Card Pre-Authorization
- **What Is Already Built**:
  - **DB Tables**: `public.payment_card_preauth` (`masked_pan`, `card_brand`, `auth_code`, `amount_try`, `currency_code`, `preauth_status`, `gateway_provider`, `gateway_trx_ref`), `public.folio_ledger_entry` (double-entry `102.01.001` Cash/VPOS Clearing ↔ `120.01.001` Guest A/R).
  - **Vault Service**: `apps/pci-tokenization-vault` (isolated PCI card tokenization boundary).
- **External APIs to Connect Later**:
  - **Payment Orchestrator (Recommended)**: **İyzico**, **PayTR**, or **ParamPOS** REST API (supports all Turkish banks + 3D Secure + Pre-Auth / Post-Auth capture + TROY/Visa/MC).
  - **Direct Bank VPOS**: Garanti BBVA (GVPS), İşbank / NestPay (EST), Akbank, Yapı Kredi (Posnet).
  - Required operations: `preAuth` (hold deposit), `postAuthCapture` (settle at checkout → posts `PAY_CREDIT_CARD` to `folio_ledger_entry`), `voidOrRefund`.
- **Credentials Needed**: `integration_code = 'VPOS_IYZICO'` / `'VPOS_GARANTI'`, Merchant ID, Terminal ID, Store Key / API Secret, 3DS Callback URL.

---

## 5. Guest Messaging (Email SMTP / SMS / WhatsApp) & İYS
- **What Is Already Built**:
  - **DB Tables**: `public.guest_message_template` (multi-language `RESERVATION_CONFIRM`, `PRE_ARRIVAL`, `CHECKIN_WELCOME`, `CANCELLATION_NOTICE`, `FOLIO_RECEIPT`), `public.outbound_iys_message_dispatch_log` (`rendered_subject`, `rendered_body`, `delivery_status`, `iys_consent_verified`).
  - **Auto-Enqueue & Worker Base**:
    - Look-to-Book booking & Reservation Cancellation automatically render templates and insert `QUEUED` rows.
    - `ExternalIntegrationHubRepository.dispatchPendingOutboxBatch(tenantId, transport)` & `POST /api/core-pms/messages/outbox/dispatch` drain the queue using any plugged-in `ExternalMessageTransport`.
- **External APIs to Connect Later**:
  - **Email**: SMTP (`nodemailer`) or **Resend / Postmark / SendGrid** HTTPS API.
  - **Turkish SMS**: **NetGSM** (`https://api.netgsm.com.tr/sms/send/get`) or **İleti Merkezi** REST API.
  - **WhatsApp**: **Meta WhatsApp Business Cloud API** (template messages for pre-arrival check-in link & folio receipt).
  - **İYS (İleti Yönetim Sistemi)**: Commercial marketing consent check API (transactional booking confirmations are exempt, marketing promos require `iys_consent_verified = true`).
- **Credentials Needed**: `integration_code = 'SMTP_MAIL'` / `'SMS_NETGSM'`, API key / SMTP host+port+user+pass, approved SMS Sender Header (Başlık).

---

## 6. TCMB Daily Foreign Exchange Feed
- **What Is Already Built**:
  - **DB Table**: `public.fx_daily_exchange_rate` (`rate_date`, `currency_code`, `buy_rate_try`, `sell_rate_try`, `source_code`).
  - **Repository**: `CorePmsOperationsRepository.getLatestFxRate(tenantId, currencyCode)`.
- **External API to Connect Later**:
  - **Central Bank of Turkey (TCMB)**: Public daily XML feed `https://www.tcmb.gov.tr/kurlar/today.xml` (no API key required; scheduled cron at 15:35 TRT daily parsing `ForexBuying` / `ForexSelling` for `EUR`, `USD`, `GBP`, `CHF`, `SAR` into `public.fx_daily_exchange_rate`).

---

## 7. On-Premise Hardware Bridges (Door Locks, ID Scanners, Fiscal ÖKC)
- **What Is Already Built**:
  - **DB Columns**: `public.physical_unit.kale_lock_door_addr`, `public.kiosk_terminal_fleet`.
  - **Local Daemons**: `apps/station-usb-bridge` (USB passport/NFC/keycard encoder) & `apps/edge-lan-hardware-service` (LAN ÖKC GMP-3 / printer bridge).
- **Hardware Protocols to Connect Later**:
  - **RFID Door Locks**: **Kale Kilit Hotel**, **Salto Space SHIP**, or **ASSA ABLOY Visionline** local TCP/HTTP encoder API triggered on `CHECKED_IN` / `CHECKED_OUT`.
  - **ÖKC / Fiscal Printer**: **Hugin / Beko / Ingenico GMP-3** LAN TCP bridge for POS cash/card receipts.

---

## 8. Guest Document & Registration Card Blob Storage (Already Built with Local Fallback)
- **What Is Already Built**:
  - **DB Table**: `public.guest_document_attachment` (`document_type`, `file_name`, `mime_type`, `storage_uri`, `sha256_checksum`, `signed_by_guest`).
  - **Dual-Mode Storage Engine**: `ExternalIntegrationHubRepository.uploadGuestAttachment()` & `readGuestAttachmentBinary()`:
    - **When online with Blob credentials**: Set `BLOB_READ_WRITE_TOKEN` (Vercel Blob) or `BLOB_ENDPOINT_URL` + `BLOB_API_TOKEN` → uploads directly to cloud blob storage.
    - **When credentials are empty (local / offline mode)**: Automatically stores files under `LOCAL_BLOB_STORAGE_DIR` (defaults to `./data/uploads/<tenantId>/`) with SHA-256 checksums and serves them via `GET /api/core-pms/attachments/:id/download`.
  - **API Endpoints**: `POST /api/core-pms/attachments/upload`, `GET /api/core-pms/attachments/:id/download`.

---

## Recommended Cutover Sequence (When You Are Ready)
1. **TCMB Daily FX Sync** (free, zero credentials, instant live EUR/USD/GBP rates).
2. **SMTP Email + NetGSM SMS Transport** (plug into `ExternalMessageTransport` → `dispatchPendingOutboxBatch`).
3. **KBS Jandarma / Emniyet** (legal requirement for Turkish hotels; XML builder already live).
4. **GİB e-Fatura / e-Arşiv Integrator** (legal fiscal requirement; sequential invoice numbering + UBL-TR builder already live).
5. **OTA Channel Manager (HotelRunner / Booking.com)** (live ARI push + HMAC-verified webhook ingest).
6. **Bank VPOS (İyzico / Garanti)** (live 3D Secure & pre-auth capture).
