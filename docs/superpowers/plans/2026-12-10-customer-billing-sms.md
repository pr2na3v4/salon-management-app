# Customer Billing SMS Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add a reusable local customer list and prepare customer bills in the phone’s SMS composer from saved work entries.

**Architecture:** Extend the existing AsyncStorage-backed `SalonData` with customer profiles and optional work-to-customer references. Keep the work name snapshot for history, save customer data in Excel backups, and use Expo SMS to open a prefilled draft that the user reviews and sends.

**Tech Stack:** Expo SDK 58, React Native 0.88, Expo Router, AsyncStorage, SheetJS Community Edition, Expo SMS.

**Spec:** `docs/superpowers/specs/2026-12-10-customer-billing-sms-design.md`

## Global Constraints

- Keep customer and work data on the phone; do not add a database, SMTP, or SMS gateway.
- SMS must open the system composer; the salon reviews and taps Send.
- Existing work records and older JSON/Excel backups without customers must continue to load.
- Do not link historical work entries to profiles by matching names alone.
- Include customer profiles and linked work IDs in new Excel backups and restores.
- Preserve existing uncommitted `eas.json`, documentation, and APK artifacts; stage only this feature’s files.

## Review Focus

- Old AsyncStorage data without `customers`: normalize to an empty customer list during load.
- Old Excel backups without a Customers sheet or Work Customer ID column: restore records as unlinked.
- Two customers with the same name: keep profiles separate by ID and leave old entries unlinked.
- Work with later recoveries: calculate paid-to-date and due from cash, online, and recoveries without double counting.
- Device without SMS availability and Android’s unknown send result: report composer availability honestly and do not claim delivery.

## Implementation Tasks

### Task 1: Extend the local salon data model compatibly

**Files:**
- Modify: `src/domain/models.ts`
- Modify: `src/domain/backupValidation.ts`
- Modify: `src/state/SalonProvider.tsx`

**Interfaces:**
- Add `Customer = { id: string; name: string; phoneNumber: string }`.
- Add `customers: Customer[]` to `SalonData` and initialize it in `emptySalonData()`.
- Add optional `customerId?: string` to `WorkEntry` while preserving `customerName` as the historical snapshot.
- Add `saveCustomer(input: { id?: string; name: string; phoneNumber: string }): Promise<void>` to salon state.

- [x] Add a parser path that normalizes missing `customers` to `[]`, validates customer IDs/names/numbers, and accepts missing work `customerId` for existing local and backup data. Accept a phone number with an optional leading `+`, separators/spaces, and 7–15 digits; store its normalized form.
- [x] Add customer upsert state logic that creates IDs for new profiles, edits existing profiles, and rejects empty names or phone numbers outside that format.
- [x] When saving a work entry with a customer ID, verify the customer exists and capture the current profile name in the work entry; preserve name-only entries unchanged.
- [x] Run `npx tsc --noEmit` and confirm the data model and state provider typecheck.

### Task 2: Add the reusable customer directory and work picker

**Files:**
- Create: `src/screens/CustomersScreen.tsx`
- Create: `src/app/(tabs)/customers.tsx`
- Modify: `src/app/(tabs)/_layout.tsx`
- Modify: `src/app/(tabs)/more.tsx`
- Modify: `src/screens/WorkScreen.tsx`

**Interfaces:**
- `CustomersScreen` reads `data.customers` and `saveCustomer` from `useSalon()`.
- Add a hidden tab route for `/customers`, linked from More.
- Work form stores the selected profile ID and passes it through `saveWorkEntry`.

- [x] Build a searchable Customers page with add/edit forms for a name and phone number; allow duplicate names because IDs define identity.
- [x] Add the Customers route under More without adding a sixth bottom tab.
- [x] Replace the free-text-only work customer field with an optional saved-customer picker; keep existing name snapshots visible on historical cards.
- [x] Ensure new and edited work entries can select or clear a saved customer.
- [x] Run `npx tsc --noEmit` and `npx expo lint --no-cache` to check the customer page and work form.

### Task 3: Prepare bill messages in the system SMS composer

**Files:**
- Create: `src/services/billingMessage.ts`
- Modify: `src/screens/WorkScreen.tsx`
- Modify: `package.json` and `package-lock.json` via `npx expo install expo-sms`

**Interfaces:**
- `buildBillMessage(entry: WorkEntry, customer: Customer, recoveries: Recovery[]): string` returns a bill with visit date, service names, total, paid-to-date, and balance due.
- Expo SMS receives the linked profile’s `phoneNumber` and the message from `buildBillMessage`.

- [x] Build the bill text using cash + online + recoveries for paid-to-date, and use `getOutstandingForEntry` for the current balance.
- [x] Add a Bill SMS action to work entries linked to a customer.
- [x] Check SMS availability, open the composer with recipient and message prefilled, and show an error if unavailable or opening fails.
- [x] Do not interpret Android’s `unknown` composer result as confirmation of message delivery.
- [x] Run `npx tsc --noEmit` and `npx expo lint --no-cache` after adding the Expo SDK package and action.

### Task 4: Preserve customer profiles in Excel backups and restores

**Files:**
- Modify: `src/services/excel.ts`

**Interfaces:**
- New backup workbooks add a `Customers` sheet with `Customer ID`, `Name`, and `Phone number`.
- Work exports append an optional `Customer ID` column; restore accepts work sheets that lack that column.
- Excel restore returns `customers: []` when a `Customers` sheet is absent.

- [x] Add a Customers sheet to backups and append each work entry’s customer ID to the Work sheet.
- [x] Parse the optional Customers sheet and customer ID column while preserving support for older workbook headings.
- [x] Run `npx tsc --noEmit` and `npx expo lint --no-cache` to check backup creation and restore parsing.

### Task 5: Verify, document, and publish `version-2`

**Files:**
- Modify: `README.md` if needed to describe the customer list and billing SMS flow.
- Commit feature files only on branch `version-2`.

- [x] Run `npx tsc --noEmit` and `npx expo lint --no-cache`.
- [x] Run `npx expo export --platform android` to confirm Expo can bundle the Android app.
- [ ] Review the diff to confirm no existing local records, exports, or unrelated user files were changed.
- [ ] Commit the feature and push to `origin/version-2`, which starts the Android APK workflow.
