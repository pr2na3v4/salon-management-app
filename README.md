# Salon Cashflow

Salon Cashflow is a small Expo app for tracking a salon’s daily service work, money received, expenses, and customer balances. It gives the owner a quick view of daily cashflow and keeps unpaid service amounts separate until they are recovered.

Version 1 saves records on this phone with local storage. It has no cloud database or account sync. Use the Excel backup in the app before changing or resetting a phone.

## Version 1 features

- Daily overview of service value, cash and online receipts, expenses, net cashflow, and open balances.
- Service and price list.
- Work entries with date, time, customer, stylist, multiple services, a correctly tallied total, cash received, and online received.
- Expenses separated by salon, household, groceries, medicines, and other.
- Full or partial recovery of customer balances.
- Date-range reports and Excel workbook sharing.
- Full Excel backup and restore, with support for older JSON backups.
- All-dates views for work and expenses; records are saved locally and do not disappear when the selected day changes.

## Version 2 updates

- Work time is entered and shown in 12-hour format while existing records and Excel backups remain compatible.
- Optional on-device daily reminders, a configurable unpaid-balance reminder, and Saturday weekly cash/online totals plus Excel backup reminder.
- Adjustable reminder times follow the phone’s local time zone; reminder preferences remain on the phone.
- Haptic feedback for important saves, errors, and confirmations, with an off switch in settings.
- Search work and expenses by date and the details shown in each list.
- Choose a day on the home screen to review that day’s cash, online receipts, expenses, and net cashflow.
- Refreshed bottom tabs and Android system navigation controls that hide after a short delay, while staying available when the keyboard is open.
- Reusable, searchable customer profiles with phone numbers, selectable from new or existing work entries.
- Bill SMS drafts with visit date, services, total, paid-to-date, and balance; the phone’s Messages app opens for review and sending.
- Excel backups include customer profiles and work links, and older backups without those fields remain restorable.
- Android APK builds run when changes are pushed to `version-1`, `version-2`, `version-3`, or `version-3.0`.

Bill SMS uses the phone’s system message composer. The app prepares the recipient and bill text, but the salon must review and send it; the app does not confirm delivery.

## Version 3 updates

- Home shows a daily financial graph on regular days and switches to a Sunday-through-Saturday closeout report on Saturdays.
- Saturday reports show service value, cash and online amounts with payment counts, total expenses, category totals, and a seven-day chart.
- Customer profiles are created before billable visits; customer cards open visit history and bill SMS drafts.
- Reminder settings show phone permission and scheduled counts, retain schedule errors, and offer a five-second test notification.
- GitHub Actions builds an installable APK for this branch.

## Start the app

1. Install Node.js 22 or newer.
2. In this folder, run `npm install`.
3. Run `npx expo start`.
4. Open the QR code with Expo Go on an Android or iPhone on the same network.

The app uses the Expo SDK version listed in `package.json`. A production store build is not included in v1.

## Download an Android APK

Each code update pushed to the `version-1`, `version-2`, `version-3`, or `version-3.0` branch starts an Android APK build. On `version-3.0`, the workflow also publishes or refreshes the installable APK release. After the [Android APK workflow](https://github.com/pr2na3v4/salon-management-app/actions/workflows/android-apk.yml) finishes successfully, open the run and download the `salon-cashflow-android-apk` artifact. Extract `app-release.apk` and open it on the Android phone. GitHub keeps the build artifact for 30 days.

This APK is signed for direct installation on a phone. It is not a Google Play release build.

## Project reports

- [System overview](docs/system-overview.md)
- [User guide](docs/user-guide.md)
- [Data model](docs/data-model.md)
- [Version roadmap](docs/roadmap.md)

## Product decisions

The supplied workbook informed the service, daily work, customer balance/recovery, and income/expense fields. Historical spreadsheet rows are not imported automatically. The local ledger starts empty and can be filled on the phone.
