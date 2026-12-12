# Version 3 Dashboard, Customers, and Reminders — Design

## Goal

Make the home screen useful for daily work and Saturday closeout, make saved customer records the starting point for billable visits, and make daily reminders verifiable and dependable.

## Decisions

- Create a separate `version-3` branch from published `version-2`; keep V2 unchanged.
- Keep all salon data and reminder settings on this phone. Add no database or account sync.
- Customer profiles are created first in **Customers**. The work form searches and selects a saved profile before a bill SMS can be opened. A work entry may still be recorded without a customer, but it will not offer customer billing SMS.
- Saturday means the device's local calendar day. The Saturday home screen replaces the daily dashboard with the current Sunday-through-Saturday report. Other days keep the selected-day dashboard.
- Show both collected amounts and transaction counts for cash and online payments. A transaction is a nonzero cash/online amount on a work entry or a recovery recorded by that payment method.
- Use the current ledger rules: service value comes from work entries; cash/online totals include recovery payments on the dates they were received; expenses are grouped by category.
- Build lightweight charts with native React Native views; add no chart dependency.
- Keep the existing daily cashflow summary, daily close/expense reminder, unpaid-balance reminder, and Saturday weekly reminders. Show notification permission and pending schedule counts, surface scheduling failures, and provide a short-delay test reminder. Do not claim precise delivery where Android reports best-effort timing.

## Home screen

- On non-Saturdays, show the existing selected-date income and expense metrics, with a compact daily chart at the bottom comparing service value, cash received, online received, and expenses.
- On Saturdays, show the current week's date range; cash and online amounts plus transaction counts; service value; total expenses; expenses by category; and a seven-day cash, online, and expense chart.
- For an empty week, show zero totals and an empty chart state instead of hiding the weekly dashboard.

## Customer workflow

- The Customers page has a prominent **Add customer** action, search, and customer cards.
- Selecting a card opens a detail page with the saved name and number, visit/bill history, total service value, payments received, and open balance.
- Each saved work entry on the customer detail page can prepare its bill SMS using the existing Messages composer.
- Work captures an optional saved customer ID and a name snapshot. Old name-only entries stay unlinked; do not guess profile matches by name.
- Customer SMS contains the visit date, selected services, total, paid-to-date (cash, online, and recoveries), and remaining due. The user reviews and sends it.

## Reminder reliability

- Reconcile the configured reminder types after enabling reminders, saving reminder settings, startup, app resume, and ledger changes.
- Keep startup scheduling errors visible in Settings instead of dropping them.
- Settings shows permission state, pending counts for daily and Saturday reminders, and upcoming schedule times where available.
- A test action schedules a one-off notification a few seconds later so the owner can verify that the phone displays Salon Cashflow notifications.
- Preserve existing V2 reminder preferences and notification identifiers so upgrades do not orphan or duplicate previously scheduled reminders.

## Compatibility

- Existing local work, customer records, Excel backups, and V2 notification settings remain compatible.
- Existing Excel customer backup and restore format remains unchanged.
- SMS remains a user-reviewed phone composer flow; Android's composer result is not delivery confirmation.

## Android scheduling note

Expo SDK 58 documents daily, weekly, and date triggers as supported on Android. Without exact-alarm permission, Android may deliver at an approximate time; this design reports this limit and does not request an additional exact-alarm permission. See [Expo Notifications SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/).

## User choice

The user selected profile-first customer management: add the customer before searching/selecting them for a billable work entry.
