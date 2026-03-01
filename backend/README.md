# Backend API Documentation (NestJS + MongoDB)

Backend untuk aplikasi pencatatan keuangan pribadi.

- Framework: NestJS (REST API)
- Database: MongoDB (Mongoose)
- Auth: JWT access token + refresh token (HttpOnly cookie)
- Upload: Local storage (`UPLOAD_DIR`) via `multer`
- Forecasting: Snapshot prediksi sederhana + rule-based insights

## Features
- Auth (`register`, `login`, `refresh`, `logout`, `me`)
- CRUD akun saldo (bank/e-wallet/cash)
- CRUD aset + update valuasi manual
- CRUD kategori income/expense
- Ledger transaksi (`income`, `expense`, `transfer`, `asset_buy`, `asset_sell`)
- Upload lampiran transaksi (jpg/png/webp/pdf)
- Dashboard summary + charts endpoints
- Forecast generation on-demand + nightly cron snapshot

## Project Structure
`/Users/ngtc/Work/ai/sukasaku/backend`

Important paths:
- `/Users/ngtc/Work/ai/sukasaku/backend/src/main.ts` : bootstrap app, CORS, Swagger, validation
- `/Users/ngtc/Work/ai/sukasaku/backend/src/app.module.ts` : module wiring, MongoDB, throttling, scheduler
- `/Users/ngtc/Work/ai/sukasaku/backend/src/database/schemas` : Mongoose schemas
- `/Users/ngtc/Work/ai/sukasaku/backend/src/modules/*` : feature modules

## Requirements
- Node.js 20+ (tested by user on Node.js 22)
- MongoDB 7+ (atau compatible)
- npm

## Installation
```bash
cd /Users/ngtc/Work/ai/sukasaku/backend
npm install
```

## Environment Variables
Copy file example:
```bash
cp .env.example .env
```

Current supported env vars (lihat `/Users/ngtc/Work/ai/sukasaku/backend/.env.example`):

- `NODE_ENV` : `development` / `production`
- `PORT` : port backend (default `3000`)
- `FRONTEND_ORIGIN` : origin frontend untuk CORS (contoh `http://localhost:5173`)
- `MONGODB_URI` : koneksi MongoDB
- `JWT_ACCESS_SECRET` : secret access token
- `JWT_REFRESH_SECRET` : secret refresh token
- `JWT_ACCESS_TTL` : TTL access token (contoh `15m`)
- `JWT_REFRESH_TTL` : TTL refresh token (contoh `30d`)
- `UPLOAD_DIR` : direktori upload file lokal (contoh `./uploads`)

## Running the Server
Development (watch mode):
```bash
npm run start:dev
```

Production build:
```bash
npm run build
npm run start
```

## Base URLs
- API Base: `http://localhost:3000/api`
- Swagger UI: `http://localhost:3000/docs`

Note:
- App menggunakan global prefix `api`.
- Swagger saat ini diserve di `/docs` (tanpa prefix `/api`).

## Security Baseline Implemented
- `helmet()` for security headers
- CORS with credentials (`FRONTEND_ORIGIN`)
- Global validation pipe (`whitelist`, `forbidNonWhitelisted`, transform)
- Rate limit via `@nestjs/throttler` (global guard)
- Password hashing with `argon2id`
- JWT access token (Bearer) + refresh token rotation-ish flow (hashed refresh tokens stored in DB)
- HttpOnly refresh cookie (`/api/auth` path)
- File upload MIME + size validation

## Authentication Flow
### 1. Register / Login
- Response returns `accessToken` in JSON
- Response also sets `refreshToken` cookie (`HttpOnly`)

### 2. Access Protected Endpoint
Send header:
```http
Authorization: Bearer <accessToken>
```

### 3. Refresh Session
Call:
- `POST /api/auth/refresh`

Refresh token can be sent by:
- HttpOnly cookie (default frontend behavior)
- optional request body `refreshToken`

### 4. Logout
Call:
- `POST /api/auth/logout`

This revokes refresh token (if present) and clears cookie.

## API Endpoints
Semua path di bawah ini memakai prefix `/api`.

### Auth
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout` (auth required)
- `GET /auth/me` (auth required)

Request examples:

`POST /api/auth/register`
```json
{
  "email": "user@example.com",
  "password": "password123",
  "fullName": "Nama User"
}
```

`POST /api/auth/login`
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

### Accounts (`accounts`)
- `GET /accounts`
- `POST /accounts`
- `GET /accounts/:id`
- `PATCH /accounts/:id`
- `DELETE /accounts/:id` (soft delete)
- `GET /accounts/:id/balance-history` (placeholder response)

Create account payload:
```json
{
  "name": "BCA",
  "type": "BANK",
  "initialBalance": 5000000,
  "notes": "Rekening utama"
}
```

Supported `type`:
- `BANK`
- `EWALLET`
- `CASH`
- `OTHER`

### Assets (`assets`)
- `GET /assets`
- `POST /assets`
- `GET /assets/:id`
- `PATCH /assets/:id`
- `DELETE /assets/:id` (soft delete)
- `POST /assets/:id/valuation` (manual valuation update)
- `GET /assets/:id/valuation-history`

Create asset payload:
```json
{
  "name": "Emas Antam",
  "type": "GOLD",
  "quantity": 10,
  "unit": "gram",
  "currentValuation": 18000000,
  "valuationDate": "2026-02-22",
  "notes": "Simpan jangka panjang"
}
```

Valuation update payload:
```json
{
  "currentValuation": 19000000,
  "valuationDate": "2026-02-23",
  "description": "Update harga pasar"
}
```

Supported `type`:
- `GOLD`
- `STOCK`
- `MUTUAL_FUND`
- `CRYPTO`
- `PROPERTY`
- `OTHER`

### Categories (`categories`)
- `GET /categories?kind=INCOME|EXPENSE`
- `POST /categories`
- `GET /categories/summary?kind=INCOME|EXPENSE&from=&to=`
- `PATCH /categories/:id`
- `DELETE /categories/:id` (soft delete)

Create category payload:
```json
{
  "name": "Makan",
  "kind": "EXPENSE",
  "color": "#7c9cff",
  "icon": "utensils",
  "budgetMonthly": 2000000
}
```

### Transactions (`transactions`)
- `GET /transactions?from=&to=&type=&accountId=&assetId=&categoryId=&page=&limit=`
- `POST /transactions`
- `GET /transactions/:id`
- `PATCH /transactions/:id`
- `DELETE /transactions/:id` (void + reverse ledger effect)
- `POST /transactions/:id/attachments` (multipart form, field name: `file`)
- `GET /transactions/:id/attachments/:attachmentId` (file view/download, auth required)
- `DELETE /transactions/:id/attachments/:attachmentId`

Supported transaction `type`:
- `INCOME`
- `EXPENSE`
- `TRANSFER`
- `ASSET_BUY`
- `ASSET_SELL`
- `ASSET_VALUATION_ADJUSTMENT` (internal/system from valuation endpoint)

#### Transaction Rules (Implemented)
- `INCOME` wajib `destinationAccountId`
- `EXPENSE` wajib `sourceAccountId`
- `TRANSFER` wajib source + destination (account or asset)
- `ASSET_BUY` wajib `sourceAccountId` + `destinationAssetId`
- `ASSET_SELL` wajib `sourceAssetId` + `destinationAccountId`
- `INCOME` / `EXPENSE` wajib `categoryId`
- Source/destination tidak boleh memilih account dan asset sekaligus di sisi yang sama

Example payloads:

Income:
```json
{
  "type": "INCOME",
  "date": "2026-02-22",
  "amount": 10000000,
  "description": "Gaji",
  "categoryId": "<incomeCategoryId>",
  "destinationAccountId": "<accountId>"
}
```

Expense:
```json
{
  "type": "EXPENSE",
  "date": "2026-02-22",
  "amount": 150000,
  "description": "Makan siang",
  "categoryId": "<expenseCategoryId>",
  "sourceAccountId": "<accountId>",
  "fees": 0
}
```

Transfer (account -> account):
```json
{
  "type": "TRANSFER",
  "date": "2026-02-22",
  "amount": 500000,
  "description": "Top up e-wallet",
  "sourceAccountId": "<bankAccountId>",
  "destinationAccountId": "<ewalletAccountId>"
}
```

Asset buy:
```json
{
  "type": "ASSET_BUY",
  "date": "2026-02-22",
  "amount": 1000000,
  "description": "Beli emas",
  "sourceAccountId": "<accountId>",
  "destinationAssetId": "<assetId>"
}
```

#### Attachment Upload
Content type:
- `multipart/form-data`
- field name harus `file`

Allowed MIME types:
- `image/jpeg`
- `image/png`
- `image/webp`
- `application/pdf`

Max size:
- 10 MB per file

### Dashboard (`dashboard`)
- `GET /dashboard/summary?from=&to=`
- `GET /dashboard/cashflow-trend?from=&to=`
- `GET /dashboard/expense-by-category?from=&to=`
- `GET /dashboard/account-distribution`
- `GET /dashboard/asset-allocation`
- `GET /dashboard/net-worth-trend?from=&to=`

Notes:
- `summary` juga mengembalikan snapshot forecast terbaru jika ada (`forecast`)
- `net-worth-trend` saat ini berbasis cumulative cashflow (bukan full historical net worth reconstruction)

### Forecast (`forecast`)
- `GET /forecast/latest`
- `POST /forecast/generate`
- `GET /forecast/history?limit=`
- `GET /forecast/explanations`

Forecast engine saat ini (v1):
- Mengambil histori transaksi (90 hari)
- Menghitung prediksi sederhana (average-based)
- Menghasilkan insight rule-based (cashflow pressure, category uptrend, dsb)
- Menyimpan hasil ke `forecast_snapshots`
- Cron nightly: generate snapshot untuk user yang punya transaksi

## Data Models (High Level)
Schemas tersedia di `/Users/ngtc/Work/ai/sukasaku/backend/src/database/schemas`:
- `user.schema.ts`
- `account.schema.ts`
- `asset.schema.ts`
- `category.schema.ts`
- `transaction.schema.ts`
- `attachment.schema.ts`
- `forecast-snapshot.schema.ts`

### Key model notes
- Semua data domain menyimpan `userId` (future multi-user ready)
- Master data (`accounts`, `assets`, `categories`) memakai soft delete (`deletedAt`)
- `transactions` juga punya `status` (`POSTED`/`VOID`) dan `deletedAt`
- `accounts.currentBalance` dan `assets.currentValuation` digunakan sebagai cached value operasional

## Ledger Behavior (Important)
Saat transaksi dibuat/dihapus, service akan mengubah saldo/valuasi:
- `INCOME` -> menambah saldo account tujuan
- `EXPENSE` -> mengurangi saldo account sumber (+ fees)
- `TRANSFER` -> mengurangi source account, menambah destination account
- `ASSET_BUY` -> mengurangi saldo account, menambah `currentValuation` asset
- `ASSET_SELL` -> mengurangi `currentValuation` asset, menambah saldo account (dikurangi fees)
- `DELETE /transactions/:id` -> reverse effect lalu mark transaction `VOID`

## File Storage
- Local storage via `StorageService`
- Folder default dari `UPLOAD_DIR` (`./uploads`)
- File disimpan dengan nama random UUID
- Metadata file disimpan di collection `attachments`
- File diakses lewat endpoint authenticated (bukan public static folder)

## Testing
Scripts:
```bash
npm test
npm run test:watch
```

Current test coverage (basic):
- Transaction rules helper (`backend/test/transaction-rules.spec.ts`)

## Swagger / API Exploration
Swagger tersedia di:
- `http://localhost:3000/docs`

Catatan:
- Tidak semua DTO mungkin sudah diberi dekorator Swagger detail, tapi endpoint tetap bisa dicoba dari Swagger UI.

## Common cURL Examples
Register:
```bash
curl -i -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"password123","fullName":"User"}'
```

Login (save cookie):
```bash
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"password123"}'
```

Get profile (Bearer token):
```bash
curl -H 'Authorization: Bearer <ACCESS_TOKEN>' http://localhost:3000/api/auth/me
```

Refresh (using cookie):
```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:3000/api/auth/refresh \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Upload attachment:
```bash
curl -X POST http://localhost:3000/api/transactions/<TX_ID>/attachments \
  -H 'Authorization: Bearer <ACCESS_TOKEN>' \
  -F 'file=@/path/to/receipt.jpg'
```

## Troubleshooting
### `cookieParser is not a function`
Gunakan import namespace (sudah diterapkan):
- `import * as cookieParser from 'cookie-parser';`

### CORS / cookie refresh tidak jalan
Periksa:
- `FRONTEND_ORIGIN` sesuai origin frontend
- frontend fetch memakai `credentials: 'include'`
- browser dan port sesuai (mis. `http://localhost:5173`)

### MongoDB auth error
Periksa `MONGODB_URI` dan `authSource`, contoh lokal:
- `mongodb://admin:admin123@localhost:27017/finance?authSource=admin`

### Upload gagal
Periksa:
- field name = `file`
- ukuran <= 10MB
- MIME type diizinkan
- `UPLOAD_DIR` writable

## Known Limitations (Current MVP)
- `balance-history` account masih placeholder (`points: []`)
- `net-worth-trend` belum full historical reconstruction dari semua asset valuation snapshots
- `PATCH /transactions/:id` belum mendukung edit amount/date/type dengan recompute ledger penuh (saat ini fokus metadata updates)
- Audit logging dan observability masih minimal
- Cookie `secure` di auth controller masih `false` (sesuaikan untuk production HTTPS)

## Production Hardening Checklist (Recommended)
- Set `secure: true` untuk refresh cookie saat HTTPS
- Rotate JWT secrets dan simpan via secret manager
- Backup MongoDB + upload folder secara berkala
- Tambahkan log audit untuk aksi sensitif
- Tambahkan integration/e2e tests untuk auth + transactions + uploads
- Batasi CORS origin ke domain production saja
- Tambahkan monitoring/alerting (error rate, latency)

## License / Internal Use
Belum ditentukan.
