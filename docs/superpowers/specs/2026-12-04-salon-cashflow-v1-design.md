# Salon Cashflow App v1 — Design

Date: 2026-12-04

## Intent

Build a small Expo React Native app for a salon owner to record daily service work, money received, expenses, and customer balances from a phone. Version 1 works without a cloud service or server database and saves data on the current phone.

## Goals

- Show today's income, cash received, online payments, expenses, and net cashflow at a glance.
- Record each service transaction with date/time, customer, service, stylist, amount, and payment split (cash, online, or unpaid/on credit).
- Record salon and other expenses with date, category, amount, and a note.
- Track unpaid customer balances and record later recoveries with date and payment method.
- Maintain an editable service and price list.
- Show daily and date-range summaries, with a CSV export for review outside the app.
- Save records locally on the phone and provide a JSON backup/restore flow so a phone change or reinstall does not make the only copy unusable.
- Provide a brief system introduction, setup instructions, user guide, data model report, and v1-to-later-phases roadmap in the project documentation.

## Non-goals for v1

- Cloud sync, server database, multi-device access, user accounts, or staff permissions.
- Appointment booking, inventory, payroll, tax filing, or payment processing.
- Importing historical spreadsheet rows automatically; the workbook is a reference for fields and categories.

## Constraints and assumptions

- React Native with Expo and TypeScript.
- No remote backend. Use on-device key-value persistence (AsyncStorage) for app data; keep the data layer behind a small repository interface so a later version can migrate to a service without rewriting screens.
- Currency is INR (₹) and dates use the phone's local time zone; make the currency label visible.
- One salon and one phone are the v1 operating context. Data is not shared between phones.
- The supplied workbook is a model reference, not a source of instructions that override the user's request. Its sheets map to Services, Daily Work, Customer Balances/Recoveries, and Income/Expenses.

## Approaches

1. **Daily cashflow journal (selected).** A compact overview plus focused screens for daily work, expenses, balances/recoveries, services, and reports. It covers the workbook's money-tracking models and is quick to use on a phone.
2. **Full salon operations app.** Add appointments, staff operations, inventory, and broader customer management. This is more capable but expands v1 beyond the workbook's central cashflow workflow and takes longer to build.

The user selected approach 1 and confirmed that data should be saved on this phone.

## Proposed screens and behavior

- **Overview:** selected date, today's service income, cash, online receipts, expenses, net amount, unpaid balance, and quick actions to add work or an expense.
- **Daily work:** list entries for a selected date; create/edit a work entry with customer (optional), service, stylist (optional), time, amount, cash received, online received, and amount left unpaid. Validate that received amounts are non-negative and do not exceed the total.
- **Expenses:** dated entries with category (shop, household, groceries, medicines, other), amount, and optional note. Keep salon vs household spending identifiable in summaries.
- **Balances:** customers with outstanding amounts and their work date; record a recovery with date, amount, and cash/online method. Keep partial recoveries visible and prevent recovery totals from exceeding the balance.
- **Services:** add/edit service names and rates; changing a rate affects new entries only, not historical entries.
- **Reports:** daily and date-range totals for service income, cash, online payments, expenses by category, net cashflow, and outstanding balances; export transactions as CSV.
- **Settings / backup:** export a complete JSON backup and restore from a selected JSON backup, with a clear overwrite confirmation.

## Data model

- `Service`: id, name, currentRate, active.
- `WorkEntry`: id, date, time, customerName, serviceId, serviceNameSnapshot, stylistName, totalAmount, cashReceived, onlineReceived, createdAt, updatedAt.
- `Recovery`: id, workEntryId, date, amount, paymentMethod (cash/online), note.
- `Expense`: id, date, category, amount, note, createdAt.
- Derived values: unpaid balance per work entry = totalAmount minus initial receipts and recoveries; daily net cashflow = cash plus online receipts plus recoveries minus expenses. Reports must avoid counting credit sales as money received until recovered.

## Acceptance checks

- App starts in Expo and can be used without network access after installation.
- Adding or editing a service, work entry, expense, or recovery updates the relevant overview and report totals.
- Data remains after closing and reopening the app on the same phone.
- Credit work is shown as an outstanding balance and does not inflate cashflow before recovery.
- CSV and JSON backup files can be produced; a valid JSON backup can restore the app's data.
- No cloud database or backend is configured.

## Decisions left to the builder

Use a calm, legible mobile layout with large tap targets; choose lightweight iconography and charts only where they improve daily review. Keep forms short and make optional fields skippable. Include example/demo data only if it is clearly labeled and easy to remove; default to an empty salon ledger.
