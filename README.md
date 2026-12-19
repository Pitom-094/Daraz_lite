# CSE-446 Lab 5: E-commerce / Supplier / Bank API Project

Three independent organisations. Each one has its own Express server and its own MySQL database, and they talk to each other **only through HTTP APIs**.

| Service | Port | Database | UI / Dashboard |
|---|---|---|---|
| E-commerce UI (React) | `5173` | - | http://localhost:5173 |
| E-commerce API | `4000` | `ecommerce_db` | http://localhost:4000/api/health |
| Bank API & Dashboard | `4001` | `bank_db` | http://localhost:4001 |
| Supplier API & Dashboard | `4002` | `supplier_db` | http://localhost:4002 |

---

## Setup & Run

1. Make sure **MySQL 8 (`MySQL80`)** is running.
2. Copy `.env.example` to `.env` in `bank/`, `supplier/`, and `ecommerce/server/` (if not present) and set `DB_PASSWORD` if your MySQL has one.
3. Install all dependencies:
   ```powershell
   npm.cmd install
   ```
4. Create & seed all 3 MySQL databases:
   ```powershell
   npm.cmd run db:init
   ```
5. Start all 4 services (Bank, Supplier, E-commerce API, React UI):
   ```powershell
   npm.cmd run dev
   ```

---

## Seeded Demo Accounts

**Bank accounts (`bank_db`)**

| Account | Holder | Secret | Starting Balance |
|---|---|---|---|
| `1001` | Daraz E-commerce Ltd. | `ecom123` | ৳100,000 |
| `2001` | Prime Supplier Co. | `sup123` | ৳0 |
| `3001` | Rahim Uddin | `1111` | ৳100,000 |
| `3002` | Karim Hasan | `2222` | ৳50,000 |
| `3003` | Fatima Akter | `3333` | ৳2,000 (low-balance test) |

**Products**

| SKU | Product | Selling Price | Supplier Cost | E-com Profit |
|---|---|---|---|---|
| `SKU-PHONE` | Smartphone X Pro | ৳25,000 | ৳20,000 | ৳5,000 |
| `SKU-BUDS` | Wireless Earbuds Air | ৳3,500 | ৳2,500 | ৳1,000 |
| `SKU-WATCH` | Smartwatch Fit 2 | ৳6,000 | ৳4,500 | ৳1,500 |

**E-commerce Admin:** `admin@daraz.com` / `admin123`

---

## Live Demo Script (for Showcasing)

Open 3 browser tabs side by side:
1. **Daraz Lite:** http://localhost:5173
2. **TrustBank:** http://localhost:4001
3. **Prime Supplier:** http://localhost:4002

Walk through:
1. **Before:** Note balances on TrustBank (`3001`: ৳100,000 | `1001`: ৳100,000 | `2001`: ৳0).
2. **Register & First-Time Bank Setup:** Register a new user on Daraz Lite → app forces Bank Setup → enter `3001` / `1111` (verified via Bank `/api/accounts/verify`).
3. **Buy Products:** Go to **Products**, select `2 × Wireless Earbuds Air` (৳7,000) + `1 × Smartwatch Fit 2` (৳6,000) = **৳13,000**, click **Buy & Pay via Bank**.
4. **After:** Refresh TrustBank, Supplier, and Daraz **My Orders**:
   - User `3001`: **৳87,000** (`-13,000`)
   - E-commerce `1001`: **৳103,500** (`+3,500` profit)
   - Supplier `2001`: **৳9,500** (`2×2,500 + 1×4,500`)
   - Total across all accounts is conserved!
   - Order status shows **SUPPLIED**.
5. **Negative test (optional):** Register another user, link `3003` / `3333` (৳2,000), try buying the Smartphone (৳25,000) → rejected with `Insufficient balance` and no order is created.

---

## Automated Tests

```powershell
npm.cmd run test:all
```
Runs:
- `npm.cmd run test:bank` (36 tests: transfers, collectables, single-use & race-condition lock, cancel, balance conservation)
- `npm.cmd run test:supplier` (15 tests: supply validation, bank collect, stock deduction, duplicate/fake/mismatch rejections)
- `npm.cmd run test:ecom` (29 tests: auth, bank setup, full 3-service checkout, manual deliver, insufficient funds)

Run `npm.cmd run db:init` afterwards to reset to clean seed data.

---

## Q/A Prep Notes (Every Member Should Know)

1. **Why 3 separate servers & 3 separate MySQL databases?**
   Each organisation is independent. E-commerce cannot query `bank_db` or `supplier_db` directly — every interaction goes over HTTP (`fetch`).
2. **Why does the Bank have both `/transfer` and `/transactions` (`COLLECTABLE`)?**
   - User → E-commerce is an instant `TRANSFER`.
   - E-commerce → Supplier uses a `COLLECTABLE` transaction record (like a cheque): E-commerce creates it (`PENDING`) and passes its `txn_id` to the Supplier, who validates and collects it (`COMPLETED`).
3. **How do you prevent the Supplier from collecting the same transaction twice?**
   Inside `POST /api/transactions/:id/collect`, the Bank wraps the read + balance update in a MySQL transaction with `SELECT ... FOR UPDATE` row locking. Once `status` becomes `COMPLETED`, any second or parallel request gets `409 TXN_ALREADY_COLLECTED`.
4. **How does the Supplier know the transaction amount is fair?**
   The Supplier computes the expected cost from its own `supplier_db.products` table (`unit_cost × quantity`) and passes `expected_amount` to the Bank's `/collect` endpoint. If it doesn't match, the Bank rejects it (`400 AMOUNT_MISMATCH`) and the Supplier marks the request `REJECTED`.
5. **What if the Supplier is offline during checkout?**
   The user's payment already succeeded, so the order stays `PROCESSING` and the user can click **Retry Supplier** (`POST /api/orders/:id/retry`) once the Supplier is back.
