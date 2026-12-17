# Salon Cashflow Project Report

## Problem Statement and Solution Overview

**Prepared:** 17 December 2026  
**Project status:** Version 3.0 branch; Android app version 1.2.1

## Executive Summary

Salon Cashflow is a phone-first app for recording salon work, payments, expenses, and customer balances in one place. It turns daily entries into a readable cashflow view, keeps unpaid amounts connected to the work that created them, and provides weekly closeout information. The project is designed around a practical constraint: the first versions keep business data on the owner’s phone and do not require a cloud database or account.

Version 3 adds daily and Saturday weekly dashboards, customer profiles and visit history, bill SMS drafts, reminder status, Excel reporting and backups, and an in-app APK update flow. The current Android release is built from the public `version-3.0` branch.

## Problem Statement

Salon income and spending are difficult to manage when work, cash receipts, online payments, expenses, and unpaid bills are written down in separate places or reviewed in a spreadsheet that does not clearly summarize the business day. A service entry can include more than one service, while a customer may pay part now and settle the rest later. If these details are not linked, the owner can lose track of the real amount received, the balance still due, or which customer should be contacted.

The owner also needs to review a week when the salon is closed on Saturday. A useful closeout should show cash and online receipts, payment counts, service value, expenses by category, and the trend across the week. Reminders and a dependable backup process are needed to support that routine.

The solution must be simple to use on a phone, understandable without accounting software, and useful without requiring internet access for ordinary record keeping. In the current scope, records remain on one phone. The app does not provide cloud sync or shared staff accounts.

## Solution Design

The app uses a single record flow: enter completed work and its services, record how the customer paid, record expenses, and review the resulting daily or weekly summary. Each work entry saves the selected service names and prices as a snapshot, so a later price change does not rewrite old records.

When payment is less than the work total, the unpaid portion remains as an open customer balance. Later payments are recorded as recoveries linked to the original work. Cash and online receipts are counted on the date money is received, while service value is counted on the date the work was performed.

### Daily workflow

1. Set up the salon’s services and current prices.
2. Add or select the customer, then select one or several services for the visit.
3. Record the total charge, cash received, and online received. The remaining amount becomes a balance when the bill is not fully paid.
4. Record business and other expenses with a date and category.
5. Review the day’s service value, receipts, expenses, and net cashflow. Record a recovery when a customer later pays an outstanding amount.

### Financial definitions

| Measure | How the app calculates it |
| --- | --- |
| Service value | Sum of work totals performed during the selected period, whether paid or unpaid |
| Cash received | Initial cash payments plus cash recoveries received during the period |
| Online received | Initial online payments plus online recoveries received during the period |
| Open balance | Work total minus initial payments and all linked recoveries |
| Net cashflow | Cash received plus online received minus recorded expenses |

## Version 3 Features

### Daily and Saturday reporting

On ordinary days, the home screen shows the selected day’s financial summary and a daily graph. On Saturday, it switches to a Sunday-through-Saturday closeout with cash and online payment totals and counts, weekly expenses, service value, expense categories, and a week graph.

### Customer and billing flow

Customer profiles store a name and phone number. Work can be attached to a saved profile, and the customer page shows visit and bill history. A bill can open a prepared SMS in the phone’s Messages app. The owner reviews and sends the message; the app does not send an SMS silently.

### Reminders and feedback

Local phone notifications support daily cashflow and closeout reminders, balance follow-up, and Saturday weekly totals and Excel backup reminders. The app reports notification permission and scheduled reminder counts, and provides a short-delay test notification. Vibration feedback can be changed in settings.

### Excel reports and backups

The app exports Excel workbooks (`.xlsx`) for readable reports and backups. Reports include summary views and visual data presentation. Backups contain the salon’s services, customers, work, selected services, recoveries, and expenses; restore checks the workbook before replacing the phone’s current ledger. Older supported JSON backups can also be restored.

## Technical Approach

The mobile app is built with React Native and Expo. It stores a versioned salon ledger using on-device AsyncStorage. The main record types are services, customers, work entries with multiple service items, expenses, and recoveries. Summary values are calculated from those saved records; no remote database or account service is configured.

For Android delivery, GitHub Actions builds an APK from the `version-3.0` branch. Build 16 completed successfully for app version 1.2.1 (Android version code 5). The workflow retains its standard build artifact and publishes a raw APK plus a small update manifest to a public GitHub release. On startup, V3 checks that manifest, offers a newer version when one exists, downloads the APK with progress, verifies its SHA-256 digest, and opens Android’s package installer. Android still requires the owner to approve installation. In-place updates depend on preserving the app’s package name and signing certificate.

## Scope and Limitations

- Salon records are stored on this phone only; there is no cloud backup, cross-device sync, or shared staff login.
- An uninstall, device reset, or lost phone can remove local records. Export and keep an Excel backup before changing phones or resetting the device.
- SMS is prepared in the phone’s messaging app and must be reviewed and sent by the owner.
- APK updates need an internet connection to check and download a release. Android can ask the owner to allow installs from Salon Cashflow and to confirm the update.
- Notification delivery depends on phone permission and Android’s battery and notification settings.
- The current project does not include appointments, inventory, payroll, payment processing, or tax filing.

## Next Steps

- Install the current V3 APK and confirm that existing salon records remain present after updating.
- Test a later APK release on the salon phone, including the update prompt, progress display, Android install confirmation, and record preservation.
- Keep a current Excel backup in a place separate from the phone.
- Before adding cloud sync or staff access, decide who may see and edit the salon’s data and how conflicting edits and recovery history should be handled.

## Success Measures

The system should let the owner find the day’s cash and online receipts, expenses, net cashflow, and remaining balances without manually reconciling separate lists. A weekly closeout should explain the week at a glance. Multi-service work should total correctly; recoveries should reduce the right customer balance; saved customer history and bill drafts should be easy to retrieve; Excel files should be readable and restorable; and updates should install over the current app without clearing its local records.
