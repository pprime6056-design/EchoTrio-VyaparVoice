# VyaparVoice Integration Contracts Draft (Frontend ↔ Backend ↔ Voice/AI)

> **Status: Draft for Team Review (Not Approved)**
>
> Prepared for **Anand** (Frontend), **Dinesh** (Backend / Supabase), and **Komal** (Voice / AI) from read-only inspection of:
> - Current frontend branch `anand-changes` (`src/types/*`, `src/services/*`, `src/pages/*`, `src/components/*`)
> - Remote-tracking branch `origin/backend-dinesh` (`0e5464c6`, `supabase/config.jsonc`, `supabase/migrations/20261129093847_create_core_accounting_schema.sql`, `supabase/migrations/20261129104716_create_shop_onboarding_function.sql`)
> - No local branch or remote ref for Komal’s voice/AI service was present in the repository at the time of inspection.

---

## Legend

- **Confirmed Implementation**: Code or SQL migration already present in `anand-changes` or `origin/backend-dinesh`.
- **Proposed / Unresolved**: Draft integration decisions requiring sign-off before implementation. Nothing below is approved until confirmed by the owning teammate.

---

## 1. Authentication and Shop Onboarding

### Confirmed Implementation
- **Backend (`origin/backend-dinesh`)**:
  - Uses Supabase Auth (`auth.users`, `auth.uid()`). `supabase/config.jsonc` sets `enable_signup: true`, `enable_anonymous_sign_ins: false`, and still carries default `site_url: "http://127.0.0.1:3000"`.
  - `public.profiles` (`id uuid` FK → `auth.users`, `display_name`, `phone`, `created_at`, `updated_at`) is auto-created on signup by trigger `vyaparvoice_on_auth_user_created` → `private.handle_new_user()` reading `raw_user_meta_data ->> 'full_name'` or `'name'`. Direct client `select` and `update (display_name, phone)` are granted to `authenticated`.
  - Multi-tenant shop model: `public.shops` (`id uuid`, `name`, `created_by`, `created_at`) and `public.shop_members` (`shop_id`, `user_id`, `role` in `'owner' | 'manager' | 'staff'`, `created_at`). Direct client `select` only.
  - RLS helper functions `private.is_shop_member(p_shop_id)` and `private.has_shop_role(p_shop_id, p_allowed_roles)` protect shop tables.
  - Onboarding RPC `public.create_shop(p_shop_name text)` (`SECURITY DEFINER`) creates a shop for `auth.uid()`, assigns `'owner'` in `shop_members`, and returns `(shop_id uuid, shop_name text, member_role text)`.
- **Frontend (`anand-changes`)**:
  - Public `/login` (`LoginPage`) and `/signup` (`SignupPage`) routes, `AuthProvider`, `ProtectedRoute`, `PublicOnlyRoute`, and `AuthService` (`enterDemoWorkspace`, `signOut`) in `src/types/auth.ts` and `src/services/authService.ts`.
  - Current `AuthSession` is in-memory demo only: `{ mode, displayName, shopName, enteredAt }` (no `userId`, `shopId`, or `memberRole`).

### Unresolved Decisions

| Item | Decision Required | Impact if Undecided | Recommendation / Status |
| :--- | :--- | :--- | :--- |
| **Login method** | Confirm whether shopkeepers authenticate via Email + Password, Phone OTP, or Magic Link (Dinesh). | `/login` and `/signup` forms, validation, and Supabase Auth calls cannot be built. | **Team decision required** |
| **Session & shop context resolution** | Define how frontend resolves `userId`, `shopId`, and `memberRole` after Supabase login, including multi-shop selection if a user has >1 membership. | Every shop-scoped query/RPC (`customers`, `transactions`, `dashboard`) lacks a `shopId`. | **Recommended** (supported by schema): query `public.shop_members` joined with `public.shops` for `auth.uid()` post-login; if `0` rows, route to onboarding; if `1` row, auto-select `shop_id` and `role`. |
| **`create_shop` in signup flow** | Confirm whether `/signup` signs the user up in Supabase Auth and immediately calls `public.create_shop(p_shop_name)`, or separates email/OTP verification from a post-login "Create Shop" step. | `create_shop` raises `42501` if `auth.uid()` is `null` (e.g., when email confirmation is required before a session exists). | **Recommended** (supported by `create_shop`): authenticate first so `auth.uid()` is active, then call `supabase.rpc('create_shop', { p_shop_name })` whenever a signed-in user has no `shop_members` row. |
| **Supabase SDK & env variable names** | Confirm installing `@supabase/supabase-js`, exact Vite env var names, and adding `http://localhost:5173` (plus production URL) to `supabase/config.jsonc` `additional_redirect_urls`. | Frontend cannot initialize a Supabase client or handle auth redirects. | **Recommended** (standard Vite): `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in a non-secret `.env.example` template (requires Dinesh’s confirmation). |

---

## 2. Customers and Ledger

### Confirmed Implementation
- **Backend (`origin/backend-dinesh`)**:
  - `public.customers` columns: `id uuid`, `shop_id uuid`, `name` (1–120 trimmed chars), `phone`, `notes`, `created_by`, `created_at`, `updated_at`, `archived_at`.
  - Grants & RLS: `select`, `insert (shop_id, name, phone, notes)`, `update (name, phone, notes, archived_at)` for shop roles `'owner' | 'manager' | 'staff'`. Hard delete is intentionally disallowed (`archived_at` soft archive exists).
- **Frontend (`anand-changes`)**:
  - `CustomersService` (`listCustomers`, `listLedgerEntries`, `addCustomer`, `updateCustomerProfile`) in `src/types/customers.ts` and `src/services/customersService.ts`.
  - `CustomerRecord` currently expects `id`, `name`, `businessType`, `phone`, `city`, `outstandingAmount`, `collectedThisWeek`, `lastTransactionDate`, `lastTransactionSummary`, `dueInfo`, `status` (`'Overdue' | 'Pending' | 'Settled'`).
  - `CustomerLedgerEntry` expects `id`, `customerId`, `date`, `description`, `transactionType`, `debit`, `credit`, `balance`.

### Unresolved Decisions

| Item | Decision Required | Impact if Undecided | Recommendation / Status |
| :--- | :--- | :--- | :--- |
| **`businessType` and `city` fields** | Choose whether to (a) add `business_type` and `city` columns to `public.customers`, (b) encode them in `notes`, or (c) replace them in UI with `notes`. | Add/Edit Customer modal fields (`businessType`, `city`) have no matching columns on `public.customers`. | **Team decision required** |
| **Ledger & balance calculation API** | Confirm the backend view or RPC(s) returning per-customer `outstandingAmount`, `collectedThisWeek`, `lastTransaction*`, and chronological `CustomerLedgerEntry[]` with running balance. | Frontend cannot compute real balances or party ledger statements from `public.customers` alone. | **Recommended** (supported by RLS & indexes): expose read-only SQL views/RPCs (e.g., `get_customer_summaries(p_shop_id)` and `get_customer_ledger(p_shop_id, p_customer_id)`) computing balances server-side from `public.transactions`. |
| **Authoritative balance & overdue rules** | Confirm that `outstandingAmount`, `collectedThisWeek`, and running `balance` are computed server-side from `transactions` (debit = `CREDIT`, credit = `PAYMENT`), and decide how `Overdue` / `dueInfo` is determined (`transactions` has no `due_date` column yet). | Client-side balance or overdue derivation risks drift and cannot detect overdue invoices without due dates. | **Recommended**: compute all balances/totals server-side as authoritative; **team decision required** on whether to add `due_date` or simplify status to `Due` / `Settled`. |
| **Customer ID & archive support** | Confirm switching frontend `CustomerRecord.id` from `CUST-XXX` to backend `uuid`, and whether `archived_at` filtering/archiving is needed in Phase 2. | Demo string IDs do not match `uuid` FKs required by `public.transactions`. | **Recommended** (supported by schema): use `uuid` internally and filter `archived_at is null` by default. |

---

## 3. Transactions

### Confirmed Implementation
- **Backend (`origin/backend-dinesh`)**:
  - `public.transactions` columns: `id uuid`, `shop_id uuid`, `customer_id uuid` (required by CHECK constraint when `transaction_type in ('CREDIT', 'PAYMENT')`, nullable for `'SALE' | 'EXPENSE'`), `transaction_type` in `'CREDIT' | 'PAYMENT' | 'SALE' | 'EXPENSE'`, `amount_paise bigint` (`> 0`), `description` (≤ 1000 chars), `occurred_at`, `entry_method` in `'manual' | 'voice' | 'import'`, `idempotency_key uuid` (`unique (shop_id, idempotency_key)`), `created_by`, `created_at`.
  - Grants & RLS: `select` only for shop members; migration explicitly notes `"Writes will be performed through validated database functions."`
- **Frontend (`anand-changes`)**:
  - `TransactionsService.listTransactions()` in `src/types/transactions.ts` and `src/services/transactionsService.ts`.
  - `TransactionRecord` uses `id` (`VV-XXXX`), `date`, `time`, `partyName`, `type` (`'Sale' | 'Credit Sale' | 'Payment' | 'Expense'`), `description`, `paymentMethod?`, `amount` (INR rupees), `status` (`'Paid' | 'Pending' | 'Recorded'`).

### Unresolved Decisions

| Item | Decision Required | Impact if Undecided | Recommendation / Status |
| :--- | :--- | :--- | :--- |
| **Money unit & ID mapping** | Confirm adapter conversion between `amount_paise` (`bigint`, `₹500 = 50000`) and frontend INR rupees, plus `uuid` vs. optional human-readable receipt number. | Displaying raw paise as rupees would overstate amounts by 100×. | **Recommended** (supported by schema): convert `amount_paise / 100` on read and `Math.round(amountInr * 100)` on write in the service adapter; use `uuid` as `id`. |
| **Transaction type mapping** | Confirm 1-to-1 mapping: `'SALE' ↔ 'Sale'`, `'CREDIT' ↔ 'Credit Sale'`, `'PAYMENT' ↔ 'Payment'`, `'EXPENSE' ↔ 'Expense'`. | Filter tabs and badge colors break if backend/AI emit mismatched strings. | **Recommended** (matches DB CHECK constraint). |
| **Write & reversal RPCs** | Define Dinesh’s validated RPC signatures for inserting transactions (e.g., `record_transaction(...)`) and reversing/voiding erroneous entries (`reverse_transaction(...)` or compensating entry, since direct `UPDATE`/`DELETE` are revoked). | Voice Counter confirmation and manual entry/reversal cannot persist to DB. | **Team decision required** |
| **`paymentMethod` & `status` fields** | Confirm whether to add a `payment_method` column (`'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CREDIT'`) on `public.transactions` and how `status` (`Paid` / `Pending` / `Recorded`) is derived. | Daybook `Method` column and Voice Counter payment selector (`Cash`, `UPI`, `Bank Transfer`, `Credit`) have nowhere to persist. | **Team decision required** |
| **Idempotent voice submission** | Confirm that confirmed voice drafts submit `entry_method: 'voice'` with a frontend-generated `idempotency_key` (`crypto.randomUUID()`) preserved across retries of the same draft. | Double-taps or network retries could create duplicate ledger charges. | **Recommended** (supported by `transactions_idempotency_unique (shop_id, idempotency_key)`). |

---

## 4. Dashboard and Settings

### Confirmed Implementation
- **Frontend (`anand-changes`)**:
  - `DashboardService.getDashboardData(period: 'today' | 'yesterday' | 'week')` expects `summaryMetrics` (Sales, Expenses, Collections, Outstanding Balance + previous-period comparison), `performanceSeries` (7-day Sales vs. Expenses), `recentTransactions`, and `pendingPayments`.
  - `SettingsService` (`getSettings`, `updateSettings`, `resetSettings`) manages `{ language: 'en' | 'hi' | 'hinglish' | 'kn', showInrReadback, maskPhoneInPreview, hideTranscriptInPreview }` in memory.
- **Backend (`origin/backend-dinesh`)**:
  - No Dashboard aggregate/pending-payment views or RPCs exist yet.
  - `public.profiles` stores only `display_name` and `phone`; no language or privacy preference storage exists.

### Unresolved Decisions

| Item | Decision Required | Impact if Undecided | Recommendation / Status |
| :--- | :--- | :--- | :--- |
| **Dashboard aggregate RPC(s)** | Confirm whether Dinesh will provide an aggregate RPC (e.g., `get_dashboard_summary(p_shop_id, p_period, p_tz)`) returning KPIs, previous-period deltas, 7-day daily totals, and pending dues—and confirm timezone (`Asia/Kolkata`) for `"Today"`/`"Yesterday"`. | Dashboard must otherwise fetch unbounded transaction rows client-side or stay on mock data. | **Recommended**: server-side RPC using `Asia/Kolkata` day boundaries for KPIs, 7-day buckets, and pending customer dues; **team decision required** on exact payload shape. |
| **Settings persistence scope** | Confirm which settings persist in DB (`public.profiles` or `public.shop_settings`, e.g., `preferred_language`) vs. remain browser-only UI preview toggles (`maskPhoneInPreview`, `hideTranscriptInPreview`). | Settings changes reset on reload until backend schema/rules are chosen. | **Team decision required** |

---

## 5. Voice and AI (Komal)

### Confirmed Implementation
- **Frontend (`anand-changes`)**:
  - `VoiceCounterService` (`parseTranscript`, `submitDemoTransaction`) in `src/types/voiceCounter.ts` and regex-based demo implementation in `src/services/voiceCounterService.ts`.
  - `VoiceDraftTransaction` currently holds `{ customerName, description, quantity, unitPrice, totalAmount, paymentMethod, transactionType }` (`'Sale' | 'Payment Received' | 'Expense' | 'Purchase'`).
- **Voice / AI Backend (`Komal`)**:
  - No code, endpoint contract, or branch is present in this repository yet.

### Unresolved Decisions (Komal + Dinesh + Anand)

| Item | Decision Required | Impact if Undecided | Recommendation / Status |
| :--- | :--- | :--- | :--- |
| **Audio capture & transport** | Confirm whether frontend records audio via `MediaRecorder` (`audio/webm` or `wav` uploaded to an STT/AI endpoint or Supabase Edge Function) or sends text from browser Web Speech API. | `VoiceRecordingCard` cannot replace simulated timer/waveform with real capture. | **Team decision required** |
| **Transcription & AI endpoint** | Confirm endpoint URL/Edge Function name, HTTP contract, auth header (Supabase user JWT), and how selected `language` (`en | hi | hinglish | kn`) is passed. | Frontend cannot call Komal’s service or forward authenticated shop context. | **Team decision required** |
| **Structured AI extraction schema** | Confirm exact JSON fields returned by Komal’s parser—including `transaction_type` mapping (`'CREDIT' | 'PAYMENT' | 'SALE' | 'EXPENSE'` vs. `'Purchase'`), `amount_paise` vs. INR, and `customerId` resolution (`public.transactions` requires `customer_id` uuid for `'CREDIT'` and `'PAYMENT'`). | Parsed drafts cannot pass `transactions_customer_requirement` DB constraint without a resolved `customer_id`. | **Team decision required** |
| **Confidence & clarification flow** | Define confidence threshold, ambiguity fields (e.g., `confidence`, `needsClarification`, `clarificationPrompt`, `candidateCustomers[]`), and fallback behavior when no customer matches. | Unclear speech could silently pre-fill wrong customers or amounts. | **Team decision required** |
| **Confirmation handoff** | Confirm whether Voice Counter confirmation calls Dinesh’s `record_transaction` RPC directly with `entry_method: 'voice'` + `idempotency_key`, or goes through Komal’s backend. | End-to-end "Speak → Preview → Confirm → Ledger Update" flow cannot be wired. | **Team decision required** |

---

## 6. Summary of Open Dependencies Before Live Wiring

1. **Dinesh**: Confirm Supabase login method + `.env.example` variable names (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), `businessType`/`city` vs. `notes`, transaction write/reversal RPCs, `payment_method` column, customer ledger/balance RPCs, and dashboard aggregate RPCs.
2. **Komal**: Confirm audio transport, STT/AI endpoint + auth, structured JSON response schema (including `customerId` matching and confidence/clarification fields), and confirmation handoff.
3. **Anand**: Ready to implement real Supabase/AI adapters behind `AuthService`, `CustomersService`, `TransactionsService`, `DashboardService`, `SettingsService`, and `VoiceCounterService` without rewriting UI components once contracts above are agreed.
