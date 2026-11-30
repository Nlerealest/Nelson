# Ngongole: loan management for Malawian microlenders

*Ngongole* means "loan" or "debt" in Chichewa. It is a loan management system for microfinance companies, built first as a demo for **Saile Financial Services** (Zomba and other branches). It is an **Android app (APK)** for phones and tablets. An **iPhone version** will follow from the same Expo / React Native codebase, with no rewrite needed.

The sales pitch and research notes are in **[PITCH.md](PITCH.md)**.

## What it does

| Area | What staff can do |
| --- | --- |
| **Staff sign-in** | Each staff member picks their name and enters a PIN. Every action is recorded against their name in an audit log. |
| **Roles** | *Loan officers* register clients, take applications, pay out approved loans and record payments. *Branch managers* also approve, reject and reverse payments. *Administrators* also manage products, staff, write-offs and data. |
| **Clients** | Register with National ID (duplicates are refused), phone, employer, net pay, next of kin and branch. Each client page shows their balance, loan history and whether they have ever paid late. |
| **Loan products** | Payday, Three Months, Six Months (SML) and Business loans come preloaded with Saile's published limits and the 8.5% admin fee. The term, limits, fee, interest rate and whether the fee is deducted or added can all be edited. |
| **Applications** | Live quote: what the client receives, the fee, the interest, the instalment and the true cost of credit. An affordability check flags any application where instalments, including those on the client's other loans, would go over a set share of net pay (40% by default). |
| **Approval** | Four-eyes rule: the person who entered an application cannot approve it, unless they are an administrator. A rejection needs a reason. |
| **Payout** | Records the date, method (bank, Airtel Money, TNM Mpamba or cash) and reference. The repayment schedule starts from the payout date. |
| **Repayments** | One-tap buttons for "arrears", "instalment" or "pay off". Every payment gets a receipt number and a receipt that can be shared by WhatsApp or SMS. A manager can reverse a payment, giving a reason. |
| **Collections** | Loans in arrears (longest overdue first), due today, and due this week. Call, SMS or WhatsApp opens with the reminder already written, including how to pay. |
| **Dashboard** | Loan book outstanding, collections, payouts, **PAR30** (portfolio at risk over 30 days), loans waiting for approval or payout, and recent activity. Can be filtered by branch. |
| **Reports** | Monthly payouts, collections, fees and collection rate, broken down by product, branch, loan officer and payment method. Also a PAR ageing table (1–30, 31–60, 61–90 and over 90 days). Exports the loan book and payments as **CSV for Excel**. |
| **Data** | Back up to a file (Google Drive, WhatsApp or email) and restore it. Works fully offline. |

## Install it

### Android (the product)

On the Android phone or tablet, open this link and install:
**https://github.com/Nlerealest/Nelson/releases/download/ngongole-latest/ngongole.apk**

Allow "install from this source" if Android asks. The **Ngongole APK** GitHub Action rebuilds this file on every change to `saile/`, so the link always serves the latest version.

### iPhone (coming later)

The code is already cross-platform. Releasing on iPhone needs an Apple Developer account (US$99 a year) and a build with `npx eas-cli@latest build --platform ios`, then App Store or TestFlight distribution.

### For development

`npx expo start` in `saile/`, then scan the QR code with Expo Go, or press `w` to preview it in a browser.

### First sign-in

1. Sign in as **Administrator** with PIN **1234**.
2. To demo: open **Settings** (the gear icon, top right), then **Load demo loan book**. This loads a Zomba-centred sample company with 12 clients, 17 loans and four staff:

   | Staff | Role | PIN |
   | --- | --- | --- |
   | Administrator | Administrator | 1234 |
   | Chikondi Banda | Branch manager | 1111 |
   | Mphatso Phiri | Loan officer | 2222 |
   | Thokozani Mwale | Loan officer | 3333 |

3. For real use: in Settings, set the company name, branches, the **real interest rates** (the 5% a month is a placeholder) and the staff with their own PINs, and change the administrator PIN.

All names, IDs and phone numbers in the demo data are invented.

## Project layout

```
saile/
  src/app/            screens (Expo Router)
    (tabs)/           Dashboard, Clients, Loans, Collect, Reports
    loan/[id].js      loan page: terms, schedule, payments, actions
    client/[id].js    client profile and loan history
    sign-in.js        staff PIN sign-in
  src/logic.js        lending maths: quotes, schedules, arrears, PAR, reports, CSV
  src/actions.js      every change to the loan book, with role checks and audit log
  src/demo.js         sample loan book
  src/components/     shared UI and the form sheets
  tests/              unit tests for the maths and the loan lifecycle (npm test)
```

## Checks

```bash
npm test          # 15 tests: quotes, schedules, arrears, PAR, roles, lifecycle, demo data
npx expo lint
```

## Current limits (before selling it as a production system)

- **Data stays on one device.** Each phone, tablet or PC keeps its own copy. To share one loan book across branches and staff, it needs a cloud database with sync. Supabase, already used by Twizzy and King Tonka, is the natural choice. This is the main item in the roadmap in PITCH.md.
- PINs are stored on the device in plain form. With cloud sync, sign-in should move to proper accounts.
- SMS reminders go out one at a time through the phone. Bulk SMS needs an SMS gateway account.
