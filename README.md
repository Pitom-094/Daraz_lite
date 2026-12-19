# CSE-446 Lab 5: E-commerce / Supplier / Bank API Project

Three independent organisations. Each one has its own Express server and its own MySQL database, and they talk to each other **only through HTTP APIs**.

| Service | Port | Database | Folder |
|---|---|---|---|
| Bank | 4001 | `bank_db` | `bank/` |
| Supplier | 4002 | `supplier_db` | `supplier/` |
| E-commerce API | 4000 | `ecommerce_db` | `ecommerce/server/` |
| E-commerce UI (Part 6) | 5173 | - | `ecommerce/client/` |

## Setup

1. **MySQL 8** must be running (Windows service `MySQL80`).
2. Put your MySQL password in **all three** `.env` files (`DB_PASSWORD=`):
   - `bank/.env`
   - `supplier/.env`
   - `ecommerce/server/.env`
3. Install the dependencies (one command installs all services, via npm workspaces):
   ```
   npm.cmd install
   ```
4. Create and seed all 3 databases (**this drops and recreates them**):
   ```
   npm.cmd run db:init
   ```
5. Start all servers:
   ```
   npm.cmd run dev
   ```
6. Check the health endpoints. Each should show `"db":"up"`:
   - http://localhost:4001/api/health
   - http://localhost:4002/api/health
   - http://localhost:4000/api/health

> We use `npm.cmd` because PowerShell blocks `npm.ps1` on this machine. You can also run
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and then use plain `npm`.

## Seed data

**Bank accounts**

| Account | Holder | Secret | Balance |
|---|---|---|---|
| 1001 | Daraz E-commerce Ltd. | ecom123 | 100,000 |
| 2001 | Prime Supplier Co. | sup123 | 0 |
| 3001 | Rahim Uddin | 1111 | 100,000 |
| 3002 | Karim Hasan | 2222 | 50,000 |
| 3003 | Fatima Akter | 3333 | 2,000 (low, for failure tests) |

**Products**

| SKU | Product | Selling price | Supplier cost |
|---|---|---|---|
| SKU-PHONE | Smartphone X Pro | 25,000 | 20,000 |
| SKU-BUDS | Wireless Earbuds Air | 3,500 | 2,500 |
| SKU-WATCH | Smartwatch Fit 2 | 6,000 | 4,500 |

**E-commerce admin:** `admin@daraz.com` / `admin123`

## Project structure
```
daraz/
├── package.json            root: workspaces + dev/db:init scripts
├── bank/
│   ├── .env
│   ├── scripts/init-db.js  drop + create + schema + seed
│   ├── sql/schema.sql, seed.sql
│   └── src/server.js, db.js
├── supplier/               (same layout)
└── ecommerce/
    └── server/             (same layout)
```
"# Daraz_lite" 
