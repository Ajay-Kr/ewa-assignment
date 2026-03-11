# EWA Backend — Earned Wage Access System

A lightweight Node.js + Express backend for PhonePe's Earned Wage Access (EWA) system.

## Setup & Run

```bash
npm install
npm start
# Server starts on http://localhost:3000
```

---

## Architecture Decisions

### Folder Structure

```
src/
├── config/        → Business rule constants (deduction rate, withdrawal limits)
├── data/          → In-memory data store (mock employees, transactions)
├── models/        → Data-access layer (abstracts how data is read/written)
├── services/      → Core business logic (EWA calculations, withdrawal processing)
├── controllers/   → Thin HTTP handlers (extract params, delegate to services)
├── routes/        → Route definitions with middleware binding
├── middleware/     → Request validation, global error handler
└── utils/         → Standardised response helpers, AppError factory
```

**Why this separation?**
- **Models** abstract data access. Swapping from in-memory to PostgreSQL requires changing only the model files — no service or controller changes.
- **Services** contain all business logic. Controllers never perform calculations or enforce rules.
- **Controllers** are thin — they extract request data, call a service, and return a standardised response.
- **Utils** ensure every API response has the same shape: `{ status, message, data }`.

### In-Memory Data

Data is stored in-memory for development speed. The model layer (`src/models/`) provides the same interface a database-backed implementation would, making the migration path straightforward.

---

## API Endpoints

### 1. Get Available Withdrawal Limit

```
GET /api/limit/:userId
```

**Success Response (200):**
```json
{
  "status": "ok",
  "message": "Available withdrawal limit fetched",
  "data": {
    "net_earned_so_far": 27000,
    "total_withdrawn_this_month": 7000,
    "available_limit": 20000,
    "is_eligible_for_withdrawal": true
  }
}
```

**User Not Found (404):**
```json
{
  "status": "error",
  "message": "Employee not found",
  "data": null
}
```

### 2. Process Withdrawal

```
POST /api/withdraw
Content-Type: application/json

{
  "userId": "EMP001",
  "amount": 5000,
  "idempotencyKey": "unique-key-123"
}
```

**Success (200):**
```json
{
  "status": "ok",
  "message": "Withdrawal processed successfully",
  "data": {
    "transactionId": "uuid",
    "userId": "EMP001",
    "amount": 5000,
    "status": "success",
    "date": "2026-03-12"
  }
}
```

**Error Responses:**

| Status | Condition |
|--------|-----------|
| 400 | Missing fields, invalid amount, or insufficient balance |
| 409 | Duplicate idempotency key (already processed) |
| 429 | Monthly withdrawal limit (3) exceeded |
| 500 | Unexpected server error |

---

## Production Database Design

In production, the in-memory store would be replaced with PostgreSQL. The model files are the only files that would change.

### Schema

```sql
CREATE TABLE employees (
    user_id VARCHAR PRIMARY KEY,
    name VARCHAR NOT NULL,
    gross_monthly_salary NUMERIC NOT NULL,
    deduction_rate NUMERIC DEFAULT 0.10,
    days_in_month INTEGER DEFAULT 30,
    days_worked_so_far INTEGER DEFAULT 0
);

CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR REFERENCES employees(user_id),
    amount NUMERIC NOT NULL CHECK (amount > 0),
    idempotency_key VARCHAR UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Index for fast monthly lookups
CREATE INDEX idx_transactions_user_month
    ON transactions (user_id, created_at);
```

### Concurrency Control (Double-Spend Prevention)

The withdrawal service uses PostgreSQL's `SELECT FOR UPDATE` to acquire a row-level lock within a transaction:

```sql
BEGIN;
    SELECT * FROM employees WHERE user_id = $1 FOR UPDATE;
    -- Row is now locked: concurrent requests for same user_id block here
    -- Application re-validates available_limit (prevents TOCTOU race)
    INSERT INTO transactions (user_id, amount, idempotency_key)
        VALUES ($1, $2, $3);
    -- UNIQUE constraint on idempotency_key rejects true duplicates at DB level
COMMIT;
```

In the current in-memory implementation, this is simulated using a per-user Promise-based mutex that serialises concurrent requests for the same user.

---

## Task 3: Orphaned Payout — Architecture Proposal

### Scenario

An IMPS payout is triggered via RazorpayX. Razorpay processes the payment and deducts from the escrow account, but the server crashes before the "Payment Successful" webhook is received. The internal ledger is now out of sync with Razorpay's reality.

### 1. Eventual Payment Detection

Before triggering any payout via RazorpayX, the system records a `pending` entry in an internal `payouts` table with the `razorpay_payout_id`. A scheduled reconciliation job (cron, every 10–15 minutes) queries the RazorpayX API (`GET /payouts`) for all payouts in `processing` or `queued` state that are older than a configurable threshold (e.g., 5 minutes). For each, it fetches the latest status from Razorpay and updates the internal record. This ensures that even if every webhook is lost, the system will detect the payment's true status within minutes.

### 2. Ledger Reconciliation

The reconciliation job compares Razorpay's reported `amount` and `status` against the corresponding internal `payouts` record. If Razorpay reports `processed` but the internal status is still `pending`, the job transitions it to `completed` and updates the employee's ledger (marking the withdrawal as settled). Any mismatches — such as amounts not matching or unexpected statuses — are flagged as `pending_reconciliation` and trigger alerts to the operations team for manual review. The webhook handler itself is idempotent: it uses `razorpay_payout_id` as a unique key, so replaying a webhook (or the cron job processing the same payout) never creates duplicate ledger entries.

---

## Tradeoffs & Notes

- **In-memory data**: Restarting the server resets all state. In production, PostgreSQL provides persistence, ACID transactions, and row-level locking.
- **Idempotency**: Currently enforced via array lookup. In production, the `UNIQUE` constraint on `idempotency_key` provides atomic, database-level deduplication.
- **Locking**: The Promise-based mutex simulates `SELECT FOR UPDATE` behaviour. It correctly serialises concurrent requests per user but lacks the durability and deadlock detection of real database locks.
