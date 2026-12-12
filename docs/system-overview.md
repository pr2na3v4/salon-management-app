# System overview

## Introduction

Salon Cashflow is a phone-first salon work and cashflow ledger. The owner can record what service was performed, what amount was charged, what money arrived as cash or online, what amount remains due, and which expenses were paid. A daily overview shows received money minus expenses, while the balance view keeps credit work visible for later recovery.

## Main areas

- **Today:** daily service value, cash and online receipts, expenses, net cashflow, and all open balances.
- **Work:** dated service records with customer and stylist names when known.
- **Expenses:** dated spending with separate salon, household, grocery, medicine, and other categories.
- **Balances:** outstanding work grouped by customer, with partial or full recovery entry.
- **Services & prices:** editable list used to start new work entries.
- **Reports:** day or date-range summaries and a shareable Excel workbook.
- **Backup & settings:** Excel export and restore, with support for older JSON backups.

## Financial definitions

- **Service value** is the sum of work-entry totals for the selected work date or range. It includes work paid later.
- **Cash received** and **online received** include initial receipts and recoveries received through those methods during the selected receipt date or range.
- **Open balance** is the work total minus initial cash/online receipts and all later recoveries.
- **Net cashflow** is cash received plus online received minus recorded expenses. Credit work does not enter cashflow before payment arrives.

## Data flow and limits

The Expo app stores a versioned `SalonData` value in on-device AsyncStorage. Screens update this value through the SalonProvider and repository; calculations for balances and reports are derived from the saved work, recovery, and expense records. No app account, remote API, cloud database, or cross-phone sync is configured. An Excel backup is an explicit workbook the owner chooses to share or restore; the app also accepts supported legacy JSON backups.

An app uninstall, device reset, or device loss may remove local records unless the owner has exported a backup. Backup restore replaces the phone’s current ledger after the selected file is parsed and validated.
