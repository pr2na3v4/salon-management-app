# Customer Billing SMS — Short Design

## Intent

Let the salon keep a reusable customer list and prepare a clear bill by SMS from a saved work entry. The app remains offline-first: customer details stay on the phone, and the salon reviews and sends the message in the phone’s Messages app.

## Goals

- Add and edit customer names and phone numbers in a reusable list.
- Select a saved customer when recording or editing work.
- Prepare a bill message with the visit date, selected services, total, amount paid so far (including recoveries), and balance due.
- Include customer records in Excel backups and restore them from newer backups.
- Continue opening older local data and Excel/JSON backups that do not contain customers.

## Non-goals

- Send SMS silently or automatically. The user must review and tap Send in the system message composer.
- Use SMTP, a cloud database, an SMS gateway, or a paid messaging provider.
- Automatically match old work entries to customers using names alone.

## Approaches

1. **Phone number on every work entry.** Simple to build, but repeats the number for returning customers. Not selected.
2. **Reusable customer list.** Save each customer once and select them when recording work. Selected because it supports repeat visits and matches the user’s choice.
3. **SMS gateway/provider.** Could send without opening Messages, but needs provider credentials, internet, server-side secrets, and per-message charges. Not selected.

## Design

- Add `Customer` records (`id`, `name`, `phoneNumber`) to the phone’s existing local salon data.
- Add a Customers page under **More**, with search, add, and edit actions.
- Add an optional customer selector to the work form. Work entries keep their customer-name snapshot and gain an optional customer ID so historic reports remain readable if a profile is edited later.
- Do not auto-link existing name-only work entries: two people can share a name. A user can link an old entry by editing it.
- Add **Send bill SMS** to linked work entries. Build the text from the saved visit and ledger totals, then use Expo SMS to open the system composer with the customer number and message filled in. If SMS is unavailable or the entry has no linked customer, show a clear message.
- Add customers to Excel backup and restore. The restore parser treats a missing customer list/sheet and missing customer IDs as empty/unlinked, preserving compatibility with existing files.
- Keep all records local through the existing AsyncStorage repository. No contact permission is needed because numbers are entered in the app.

## Constraints and calls

- Expo SDK 58 and the current React Native app architecture remain in use.
- The bill shows total service value, total paid to date (cash, online, and recoveries), and the current balance. It does not claim Android confirmed delivery; Android reports the composer result as unknown.
- Expo’s SMS API opens the system UI with a draft; the user remains responsible for reviewing and sending it. See [Expo SMS SDK 58 documentation](https://docs.expo.dev/versions/v58.0.0/sdk/sms/).

## Approval

This design reflects the user’s choices: SMS through the phone’s Messages app and a reusable customer list. Implementation begins after the user approves this short design.
