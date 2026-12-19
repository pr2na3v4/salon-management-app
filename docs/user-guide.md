# User guide

## First setup

1. Open **More → Services & prices** and add the services your salon offers with current prices.
2. Open **Work** whenever a service is done and tap **Add work**.
3. Select one or more services. The total is calculated from their saved prices. Enter the cash and online amounts received; any remaining amount becomes a balance automatically.
4. Add an expense in **Expenses**, choosing a category and date.

## Daily work

Use the date arrows in Work to review another day, or choose **All dates** to view your whole history. Search across the visible entries by customer, service, stylist, date, time, or amount. Enter time in 12-hour format, such as `9:30 AM` or `2:15 PM`; saved times continue to sort and export in the app’s compatible format. Add the customer and stylist names when useful. The app saves each service name and charged amount with the entry, so editing a service’s current price does not rewrite past work. You can edit a work record; work with recoveries cannot be deleted because the payment history needs to remain connected.

## Expenses

Select a date and add an amount. Choose **All dates** to review earlier expenses. Each expense shows its recorded date and local time. Search visible expenses by note, category, date, or amount. Choose Salon for business costs, or Household, Groceries, Medicines, or Other for the other spending tracked by the workbook. Add a note if you want to explain the expense.

## Home and navigation

Use the left and right arrows on **Daily cashflow** to choose the date to review. The home totals update to show that day’s service value, cash, online receipts, expenses, and net cashflow. Tap **Today** to return to the current date. Open balances remain a whole-ledger total.

On Saturdays, Home switches to the current Sunday-through-Saturday closeout report. It shows service value, cash and online totals with payment counts, expenses by category, and a seven-day chart. On other days, a daily pie chart shows cash received, online received, and expenses. Net cashflow and open balances are displayed separately above it.

The redesigned bottom tabs open Today, Work, Expenses, Balances, and More. On Android, the phone’s system navigation bar hides 1.5 seconds after opening the app, changing screens, or closing the keyboard; it can be revealed again with the phone’s usual swipe gesture.

## Customer balances

A service with some amount unpaid appears in **Balances**. Open the relevant work entry and tap **Recover** when money arrives. Enter the recovery date, amount, and whether it was cash or online. Partial payments reduce the amount still owed. Recovery cannot exceed the remaining balance.

## Customers and bills

Add a customer in **More → Customers** or enter the customer’s name and phone number directly in the **Add work** form. Phone fields show India’s `+91` country code automatically. The form checks saved profiles as you type and shows matching names with their phone numbers; select the right profile to reuse it. If the name is new, save the customer from the form before saving the work. If the same name exists with a different number, compare the suggestions and explicitly save a separate profile only when it is a different person. Leave both customer fields blank to record an unnamed walk-in visit. Open a customer card to see visit and bill history, amounts paid, and the current outstanding balance. **Prepare bill SMS** opens the phone’s message composer with the customer and bill text filled in. Review and send it there; the app does not send SMS directly or confirm delivery. Carrier charges may apply. Older name-only visits stay unlinked until you choose a profile when editing.

## Reports

Open **More → Reports**, choose a start and end date in `YYYY-MM-DD` format, and review service value, receipts, expenses by category, net cashflow, and open balances. **Export Excel report** creates an `.xlsx` workbook with a summary and detail sheets.

## Backups

Open **More → Backup & settings** and select **Export Excel backup**. Save or share the `.xlsx` workbook somewhere you can reach later. It includes services, work, selected services, recoveries, and expenses. To restore, choose an Excel backup or an older Salon Cashflow JSON backup. The app validates it first, then asks before replacing the current records.

The app stores data on this phone only and does not sync to other devices. Export a backup before changing or resetting phones.

## Reminders and vibration

Open **More → Backup & settings** and tap **Enable phone reminders** to allow local notifications. Daily cashflow and close reminders use your phone’s local time. The cashflow summary is scheduled for the next 14 days and is refreshed when the app opens or saved records change. Unpaid balances can be reminded once after a chosen 1–30 days while they remain open. On Saturdays, the app can remind you of the Sunday-to-Saturday cash and online totals (including recoveries) and to save an Excel backup. Adjust reminder times in 12-hour format and save the settings. Saturday amounts use the latest records available when the app last refreshed the reminder; open the app after adding records so the amount is current. Phone notification and battery settings may delay reminders.

Turn **Vibration feedback** on or off in the same settings screen. Vibration is used for important saves, errors, and confirmations rather than every tap.

V3 also shows whether notifications are allowed and how many reminders are currently scheduled. If daily reminders are missing, check the counts and any recent schedule error, then use **Send test notification in 5 seconds** to confirm the phone can display a Salon Cashflow notification. Android may deliver best-effort reminders later than the selected time.
