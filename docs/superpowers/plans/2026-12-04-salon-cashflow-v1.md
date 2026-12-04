# Salon Cashflow App v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Build an offline-first Expo app for recording salon work, cash/online payments, expenses, customer balances/recoveries, and daily or date-range cashflow reports.

**Architecture:** A single Expo TypeScript app uses a small screen router, shared salon context, pure ledger calculations, and a versioned AsyncStorage repository. Export/import is handled through Expo FileSystem, DocumentPicker, and Sharing; there is no network service or database.

**Tech Stack:** React Native, Expo blank TypeScript starter, TypeScript, AsyncStorage, Expo FileSystem, Expo DocumentPicker, Expo Sharing.

**Spec:** `docs/superpowers/specs/2026-12-04-salon-cashflow-v1-design.md`

## Global Constraints

- Expo React Native with TypeScript.
- Use current stable Expo SDK and install SDK packages with `npx expo install`.
- Store business data on this phone only in AsyncStorage; no cloud service, backend, or remote database.
- Currency is INR (₹); dates use the phone's local time zone.
- No appointments, inventory, payroll, staff permissions, payment processing, or automatic spreadsheet import in v1.
- Daily cashflow counts cash/online receipts and recoveries, then subtracts expenses. Credit sales are not cash received until recovered.
- Do not add or run tests unless requested. Verify with TypeScript and Expo export checks.
- Create and push app code only on `version-1`; never push code to `main`.

## Review Focus

- Partial recoveries: each recovery reduces the right work entry balance and only adds the received amount to cashflow. Verify this in ledger calculation and balance screens.
- Credit sales: unpaid work appears as a balance and contributes zero to cashflow until recovery. Verify in ledger calculations and report totals.
- Service rate changes: historical work retains the price and service name at entry time. Verify in the work-entry data and service editor flow.
- Invalid payment splits: negative values or cash plus online receipts greater than total are rejected. Verify in work-entry validation.
- Invalid backup data: malformed JSON or an unsupported backup version leaves existing phone data unchanged and shows a useful message. Verify in restore flow.

---

### Task 1: Scaffold the Expo app and navigation shell

**Files:**
- Create: Expo starter files and app configuration at project root.
- Create: `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/index.tsx`, `src/app/(tabs)/work.tsx`, `src/app/(tabs)/expenses.tsx`, `src/app/(tabs)/balances.tsx`, `src/app/(tabs)/more.tsx`, `src/app/services.tsx`, `src/app/reports.tsx`, `src/app/settings.tsx`, `src/theme.ts`.
- Modify: `package.json`, `app.json`, and `tsconfig.json`.

**Interfaces:**
- Expo Router owns navigation; `src/app/_layout.tsx` wraps the route tree in `SalonProvider`, and `src/app/(tabs)/_layout.tsx` defines Overview, Work, Expenses, Balances, and More tabs.
- The More route links to Services, Reports, and Settings.

- [x] Scaffold a blank TypeScript Expo app in a temporary subfolder inside the existing project, then move its app files into the project root while preserving `docs/`.
- [x] Install Expo Router and its SDK-compatible peers, AsyncStorage, FileSystem, DocumentPicker, and Sharing with `npx expo install`; set `main` to `expo-router/entry`, configure the router plugin, and use `src/app`.
- [x] Define a calm salon palette, readable type scale, spacing, cards, buttons, inputs, and empty states in `src/theme.ts`.
- [x] Implement the screen shell and placeholder screens with safe-area spacing and large touch targets.
- [x] Run `npx tsc --noEmit` and `npx expo export --platform android`; both must complete without errors.

### Task 2: Define ledger models and cashflow calculations

**Files:**
- Create: `src/domain/models.ts`, `src/domain/ledger.ts`, `src/domain/format.ts`.
- Create: `src/domain/validation.ts`.

**Interfaces:**
- `SalonData = { schemaVersion: 1; services: Service[]; workEntries: WorkEntry[]; recoveries: Recovery[]; expenses: Expense[] }`.
- `Service = { id: string; name: string; currentRate: number; active: boolean }`.
- `WorkEntry = { id: string; date: string; time: string; customerName: string; serviceId: string; serviceNameSnapshot: string; stylistName: string; totalAmount: number; cashReceived: number; onlineReceived: number; createdAt: string; updatedAt: string }`.
- `Recovery = { id: string; workEntryId: string; date: string; amount: number; paymentMethod: 'cash' | 'online'; note: string }`.
- `Expense = { id: string; date: string; category: 'salon' | 'household' | 'groceries' | 'medicines' | 'other'; amount: number; note: string; createdAt: string }`.
- `getOutstandingForEntry(entry, recoveries): number`, `getDailySummary(data, date)`, `getRangeSummary(data, startDate, endDate)`, `formatINR(amount): string`.
- `validateWorkEntry(input): ValidationResult`; `validateRecovery(input, currentOutstanding): ValidationResult`.

- [x] Implement the typed models and empty `SalonData` factory.
- [x] Implement pure balance and cashflow summaries; report service value separately from money actually received.
- [x] Implement validation for required service, finite non-negative amounts, payment split not exceeding total, and recovery not exceeding outstanding.
- [x] Run `npx tsc --noEmit`; resolve type errors before connecting screens.

### Task 3: Add phone storage and daily work, services, and expenses

**Files:**
- Create: `src/data/salonRepository.ts`, `src/state/SalonProvider.tsx`.
- Create: `src/screens/OverviewScreen.tsx`, `src/screens/WorkScreen.tsx`, `src/screens/ExpensesScreen.tsx`, `src/screens/ServicesScreen.tsx`; connect route wrappers under `src/app/`.
- Create: `src/components/WorkEntryForm.tsx`, `ExpenseForm.tsx`, `ServiceForm.tsx`, `SummaryCard.tsx`, `EmptyState.tsx`.
- Modify: `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/index.tsx`, `work.tsx`, `expenses.tsx`, and `more.tsx`.

**Interfaces:**
- `loadSalonData(): Promise<SalonData>`; `saveSalonData(data: SalonData): Promise<void>` use the key `salon.cashflow.v1`.
- `SalonProvider` exposes `data`, `isReady`, `saveService`, `saveWorkEntry`, `saveExpense`, and delete/update operations with typed inputs.

- [x] Keep the repository isolated behind `salonRepository.ts`; load an empty ledger on first launch and show an error/retry state if saved JSON cannot be read.
- [x] Add and edit services; snapshot the selected service name and rate on new work entries so later price edits do not change old records.
- [x] Add and edit daily work, including optional customer/stylist/time, cash and online amounts, and the derived unpaid remainder.
- [x] Add and edit expenses with the design's categories; keep household spending distinct in the reports.
- [x] Populate Overview with today totals, unpaid balance, and quick actions; ensure all screens update after saves.
- [x] Run `npx tsc --noEmit` and `npx expo export --platform android`.

### Task 4: Add customer balances and recoveries

**Files:**
- Create: `src/screens/BalancesScreen.tsx`, `src/components/RecoveryForm.tsx`; connect `src/app/(tabs)/balances.tsx`.
- Modify: `src/state/SalonProvider.tsx`, `src/app/(tabs)/balances.tsx`.

**Interfaces:**
- Provider adds `saveRecovery(input: Omit<Recovery, 'id'>): Promise<void>` and `getOutstandingForEntry` remains the single source for open balances.

- [x] Group outstanding work by customer, showing work date and remaining balance; label unnamed customers clearly.
- [x] Record full or partial recovery with date, amount, cash/online method, and optional note.
- [x] Reject recovery amounts above the current balance and keep fully recovered items out of the open list while retaining their history.
- [x] Run `npx tsc --noEmit` and `npx expo export --platform android`.

### Task 5: Add reports, CSV export, and JSON backup/restore

**Files:**
- Create: `src/screens/ReportsScreen.tsx`, `src/screens/SettingsScreen.tsx`, `src/services/fileExports.ts`, `src/services/backup.ts`; connect `src/app/reports.tsx` and `src/app/settings.tsx`.
- Modify: `src/app/(tabs)/more.tsx`, `src/app/reports.tsx`, `src/app/settings.tsx`, `src/data/salonRepository.ts`.

**Interfaces:**
- `createCsvReport(data, startDate, endDate): string`.
- `exportJsonBackup(data): Promise<void>` shares `salon-cashflow-backup-YYYY-MM-DD.json`.
- `restoreJsonBackup(uri): Promise<SalonData>` parses, validates schema version and record structure before replacing saved data.

- [x] Build report filters for a selected day and date range with service value, cash, online receipts, recoveries, expenses by category, net cashflow, and outstanding balances.
- [x] Create a CSV of work, recoveries, and expenses; quote fields safely and share it as a file.
- [x] Export JSON backups and restore selected JSON files using `copyToCacheDirectory: true`; show overwrite confirmation only after a file is parsed and validated.
- [x] Ensure failed restore never replaces the current ledger; show success/failure feedback.
- [x] Run `npx tsc --noEmit` and `npx expo export --platform android`.

### Task 6: Write project reports and prepare the version 1 branch

**Files:**
- Create: `README.md`, `docs/system-overview.md`, `docs/user-guide.md`, `docs/data-model.md`, `docs/roadmap.md`.
- Modify: Expo app config and package scripts if required.

- [x] Write the brief introduction, local-data limitation, setup/run instructions, daily workflows, backup guidance, data model, and later-phase roadmap.
- [x] Run `npx tsc --noEmit` and `npx expo export --platform android`; review the generated bundle for missing assets or incompatible packages.
- [ ] Initialize Git in `E:\salon app` on branch `version-1`, commit the project, create a public GitHub repository named `salon-management-app` under the connected account, set it up with the `version-1` branch, and push only that branch.
- [ ] Confirm local and remote branch names and report the repository URL and the Expo start command.

## Official Expo references

- [Expo TypeScript guide](https://docs.expo.dev/guides/typescript/)
- [create-expo-app templates](https://docs.expo.dev/more/create-expo/)
- [Expo FileSystem: writing and reading, DocumentPicker, and Sharing](https://docs.expo.dev/versions/latest/sdk/filesystem/)
- [Expo DocumentPicker](https://docs.expo.dev/versions/latest/sdk/document-picker/)





