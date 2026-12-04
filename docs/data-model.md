# Data model

All records are stored together in `SalonData` with `schemaVersion: 1`.

| Record | Main fields | Purpose |
| --- | --- | --- |
| `Service` | id, name, currentRate, active | Current selectable salon services and prices. Archiving hides a service from new work while preserving history. |
| `WorkEntry` | id, date, time, customerName, serviceId, serviceNameSnapshot, stylistName, totalAmount, cashReceived, onlineReceived, createdAt, updatedAt | One completed service and its original charge and initial payment split. |
| `Recovery` | id, workEntryId, date, amount, paymentMethod, note | Later cash or online payment tied to the work that created the balance. |
| `Expense` | id, date, category, amount, note, createdAt | Money spent, categorized as salon, household, groceries, medicines, or other. |

## Derived values

- `openBalance(workEntry) = totalAmount − cashReceived − onlineReceived − sum(recoveries for workEntry)`.
- `serviceValue(period) = sum(totalAmount for work entries in period)`.
- `cashReceived(period) = sum(initial cash in work entries dated in period) + sum(cash recoveries dated in period)`.
- `onlineReceived(period) = sum(initial online in work entries dated in period) + sum(online recoveries dated in period)`.
- `netCashflow(period) = cashReceived(period) + onlineReceived(period) − expenses(period)`.

A range report’s open-balance figure is the current outstanding balance across all dates. The CSV includes work dated in the range, recoveries received in the range, and expenses dated in the range.

## Local storage and backups

AsyncStorage key: `salon.cashflow.v1`. JSON backup files contain a `format` marker, `backupVersion`, export timestamp, and the versioned salon data. Restore validates schema version, record fields, dates, payment totals, and recovery links before replacing the current value.
