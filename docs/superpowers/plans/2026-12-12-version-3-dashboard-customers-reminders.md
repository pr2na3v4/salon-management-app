# Version 3 Dashboard, Customers, and Reminders Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Build the approved V3 Saturday dashboard, customer-first bill history, and visible reminder health on the existing local salon ledger.

**Architecture:** Reuse the existing summaries, customer IDs, SMS draft builder, AsyncStorage, Expo Router, and Expo Notifications. Add a small native-view chart, a customer detail route, shared SMS composer handling, and notification status methods. Keep all records and preferences on-device.

**Tech Stack:** Expo SDK 58, React Native 0.88, Expo Router, AsyncStorage, Expo Notifications, Expo SMS.

**Spec:** `docs/superpowers/specs/2026-12-12-version-3-dashboard-customers-reminders-design.md`

## Global Constraints

- Keep data on this phone; do not add a database, sync, SMTP, or SMS gateway.
- Keep existing work, customer profiles, Excel backup/restore, and reminder preferences compatible.
- Saturday uses the phone's local calendar and the Sunday-through-Saturday week.
- Customer details stay profile-first; do not match old work to profiles by name.
- SMS opens the phone composer for the user to review and send.
- Do not request exact-alarm permission; Android may deliver reminders approximately.
- Preserve unrelated working-tree files and stage only V3 files.

## Review Focus

- Saturday local date and week boundaries around month/year changes; show the current Sunday-through-Saturday interval.
- Payment counts with zero-value channels and recoveries; count each nonzero work receipt or recovery once under its method.
- Customer profile with no visits; show zero totals and an empty history state.
- Linked work with partial/full recoveries; details and SMS show the same current balance and paid-to-date.
- Notification permission denied or scheduling failure; show a useful state/error and keep the Settings screen usable.

## Implementation Tasks

### Task 1: Add daily and Saturday home dashboards

**Files:**
- Modify: `src/domain/ledger.ts`
- Create: `src/components/FinanceChart.tsx`
- Modify: `src/screens/OverviewScreen.tsx`

**Interfaces:**
- Add `getPaymentCountsInRange(data: SalonData, startDate: string, endDate: string): { cash: number; online: number }` to the ledger. Count a work entry once for each payment method with a positive amount and each recovery once using its payment method.
- `FinanceChart` accepts a title, labeled series, and dated values; it renders a compact accessible chart without a third-party chart package.

- [x] Implement `getPaymentCountsInRange` using inclusive ISO-date boundaries.
- [x] Create the native-view chart with clear date/series labels and zero/empty states.
- [x] Keep the selected-day dashboard on non-Saturdays and place its cash, online, service-value, and expense graph at the bottom.
- [x] Replace the home content on local Saturdays with current-week amounts/counts, service value, total and category expenses, and the Sunday-through-Saturday graph.
- [x] Show an empty weekly report with zero totals when the current week has no entries.

### Task 2: Add customer details and bill history

**Files:**
- Create: `src/screens/CustomerDetailScreen.tsx`
- Create: `src/app/customer/[id].tsx`
- Modify: `src/app/_layout.tsx`
- Modify: `src/screens/CustomersScreen.tsx`
- Modify: `src/screens/WorkScreen.tsx`
- Create: `src/services/billingSms.ts`

**Interfaces:**
- `CustomerDetailScreen` reads the profile by route ID and filters work using `entry.customerId === customer.id`.
- Add `openBillSmsComposer(entry: WorkEntry, customer: Customer, recoveries: Recovery[]): Promise<void>`; it checks SMS availability and opens the existing message with the profile phone number.

- [x] Add a clear Add customer action before the directory list and make each customer card open its detail route.
- [x] Show saved contact details, visit count, service value, received payments, outstanding balance, and chronological bills on the detail page.
- [x] Reuse the shared SMS composer action from both the work list and customer bill history.
- [x] Keep customer selection profile-first in the work form and provide an Add customer route when no matching profile exists.
- [x] Show an empty history state for profiles with no linked visits; preserve name-only historical entries without auto-linking.

### Task 3: Make reminder state and failures visible

**Files:**
- Modify: `src/services/notifications.ts`
- Modify: `src/screens/SettingsScreen.tsx`
- Modify: `src/app/_layout.tsx`

**Interfaces:**
- Add `getReminderStatus(): Promise<ReminderStatus>` returning notification permission, scheduled counts by reminder kind, and the latest refresh failure if any.
- Add `sendTestReminder(): Promise<void>` to schedule a one-off test notification a few seconds later.

- [x] Track the latest reconciliation error in the reminder service and clear it after a successful refresh.
- [x] Continue catching startup refresh failures so the app opens, while retaining the error for Settings to display.
- [x] Refresh the displayed status after enabling, saving, manual refresh, and returning to Settings.
- [x] Add the test reminder action and present a clear result or error.
- [x] Show permission and scheduled counts for daily summary, daily close, unpaid balances, Saturday totals, and backup reminders.
- [x] Preserve existing preference keys and notification ownership so V2 schedules remain replaceable.

### Task 4: Document V3, build, and publish the branch

**Files:**
- Modify: `README.md`
- Modify: `docs/user-guide.md`
- Modify: `docs/roadmap.md`
- Modify: `.github/workflows/android-apk.yml`

- [ ] Describe the Saturday dashboard, customer detail/bill flow, and reminder status/test in the project docs.
- [ ] Add `version-3` to the Android APK workflow branch filter.
- [ ] Run `npx tsc --noEmit`, `npx expo lint --no-cache`, and `npx expo export --platform android`.
- [ ] Review the staged diff and keep unrelated files out of the commit.
- [ ] Commit the V3 changes and push to `origin/version-3` so the APK workflow starts.

## Verification Note

No tests will be added or run for this task because the user did not ask for tests. Typecheck, lint, and Android bundle export are the required checks; this leaves behavioral edge cases dependent on review and device use.

## Self-Review

- Spec coverage: daily and Saturday dashboards are Task 1; customer directory, detail, and bills are Task 2; reminder reliability is Task 3; docs, V3 APK workflow, and branch publication are Task 4.
- Type consistency: payment count, SMS composer, and reminder status interfaces are defined above and consumed by their screens.
- Review focus covers date boundaries, payment counting, empty customer history, recovery totals, and permission/scheduler failures.
- No schema change or additional dependency is planned.
