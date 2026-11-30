# Selling Ngongole to Saile Financial Services

Research notes, a meeting plan and a proposal. Written 30 November 2026.

---

## 1. What I found about Saile Financial Services

**Treat these as leads to confirm in the meeting.** Saile's own website (sailefinancialservices.mw) could not be opened from the research environment, so these facts come from search-engine summaries of their pages and from the Lendsqr lender directory.

| | |
| --- | --- |
| **Who they are** | A Malawian microfinance institution, founded in **2004**, that lends to people with little or no access to bank credit. |
| **Regulator** | Reported to be licensed by the **Reserve Bank of Malawi** under the Microfinance Act. |
| **Branches** | You saw one in **Zomba**. A Lendsqr article mentions business loans offered in **Mzuzu, Lilongwe, Blantyre and Karonga**. |
| **Contact** | Phone 099 517 7768, email info@sailefinancialservices.mw, Facebook page "sailefinancials". |

### Their loan products

| Product | Amount | Term | What the client needs | Fee |
| --- | --- | --- | --- | --- |
| **Payday Loan** | K25,000 – K1,000,000 | 1 month | Bank statement, latest payslip, ID. **No guarantor.** Paid out **within 30 minutes**. | 8.5% admin fee |
| **Six Months Loan (SML)** | K30,000 – K2,000,000 | 6 months | Employees and small business owners. Household items or a third-party guarantor as security. | 8.5% |
| **Business Loan** | Lendsqr lists up to K4,500,000 | 12 months | Higher-earning public and private sector employees; entrepreneurs with collateral. | not found |
| **Three Months Loan** | not found | 3 months | Employees, pensioners and small business owners. | not found |

**Their interest rates are not public.** The app uses 5% a month only as a placeholder. Ask them for their real rates.

### What this tells us about their work (my reading, to check with them)

- **Speed is their selling point** ("paid out within 30 minutes"). Any system must make an application faster, not slower.
- **Most clients are salaried, many of them civil servants** (payslip-based lending). Repayment probably runs through **payroll deductions** plus walk-in, mobile money and bank payments.
- **They have several branches** (Zomba, Blantyre, Lilongwe, Mzuzu, Karonga), so head office needs combined figures: the total loan book, arrears by branch, and portfolio at risk.
- **As an RBM-licensed lender** they report regularly on their portfolio. Arrears ageing (PAR) and loan book exports save time.
- Many Malawian microlenders still work from **paper files, ledgers and Excel**. If Saile does too, the pitch is strong. If they already have a system, sell against its pain points (cost, internet dependence, no mobile app, no WhatsApp reminders).

---

## 2. The pitch in one paragraph

> **Ngongole** runs Saile's whole lending process on a phone, tablet or office PC: register the client, quote the loan with the affordability check, get the manager's approval, pay out, collect, and report, with every step recorded against the staff member who did it. Loan officers see each morning exactly who is late and can send a WhatsApp or SMS reminder in one tap. Head office sees the loan book, arrears and portfolio at risk for every branch at a glance and exports them to Excel. It's built in Malawi for Malawian lending: Kwacha, Airtel Money, TNM Mpamba, payroll deduction and Chichewa-friendly reminders.

---

## 3. How to run the meeting (15 minutes)

**Before you go:** install the APK on your Android phone (link in README) and load the demo loan book (Settings → Load demo loan book). Bring the link so you can install it on their phone in the meeting. iPhone support is on the roadmap.

1. **Ask first (5 min).** Use the discovery questions in section 5. Listen for pain: "we use books", "Excel", "we don't know who is late", "month-end reports take days", "staff mistakes or fraud".
2. **Show (7 min).** Follow their day:
   - *Morning:* sign in as **Mphatso (loan officer, PIN 2222)**, then open **Collect**. Show who is late and tap **WhatsApp**: the reminder is already written.
   - *Walk-in client:* tap the **calculator** for an instant quote. Register the client, then apply. Show the **affordability warning** when the amount is too high.
   - *Manager:* sign out, sign in as **Chikondi (branch manager, PIN 1111)**, and approve the loan from the dashboard. Point out that an officer can't approve their own application (the four-eyes rule, which helps against fraud).
   - *Payout and payment:* pay out by Airtel Money, record a repayment, and send the **receipt** by WhatsApp.
   - *Head office:* open **Reports**. Show PAR30, collection rate, figures by branch and officer, and **export to Excel**.
3. **Close (3 min).** Offer a **free 30-day pilot at the Zomba branch**. Agree who will be your contact and what "success" means (for example, all new loans entered in the system, and month-end report time cut in half).

---

## 4. Proposal and pricing (suggested starting point)

Adjust after the discovery questions: price on the value to them (loans managed and staff time saved), not on your hours.

| Item | Suggested price | What they get |
| --- | --- | --- |
| **Pilot** | Free, 30 days, one branch | Set-up with their real products and staff, training for officers |
| **Set-up and customisation** | K1,500,000 – K3,000,000 once | Their branding, rates, loan number format, report formats they need, data import from Excel |
| **Monthly service** | K150,000 – K250,000 per branch | Updates, support by phone and WhatsApp, backups, new features |
| *Or* **one-off licence** | Agree after the pilot | For lenders who prefer to pay once and host it themselves |

Ask for **50% of the set-up fee upfront** after the pilot is accepted.

---

## 5. Discovery questions to ask Saile

1. How do you record loans today: paper, Excel or software? What is the most annoying part?
2. How many active loans, branches and loan officers do you have?
3. What are your actual **interest rates** for each product? Is the 8.5% fee deducted from the payout or added to the repayment?
4. How do clients repay: payroll deduction (which employers, and through what arrangement), Airtel Money, Mpamba, bank or cash? What share comes through each?
5. What reports do you send to the **Reserve Bank** or to your board, and how long do they take?
6. Do you check clients with a **credit reference bureau** before lending?
7. Do your branches have reliable internet? Do officers use smartphones?
8. Who decides on buying a system like this, and is there a budget?

---

## 6. Roadmap: what to build before it goes live across all branches

| Priority | Feature | Why |
| --- | --- | --- |
| **1** | **Cloud sync and proper user accounts** (Supabase) | One shared loan book for all branches and devices, so head office sees everything live. **Required for a multi-branch rollout.** |
| 2 | Bulk SMS through an SMS gateway | Send all due-tomorrow reminders automatically each morning |
| 3 | Payroll deduction files | Monthly schedule per employer, then import the employer's statement to mark payments as received |
| 4 | Reserve Bank report formats | Generate their returns straight from the loan book |
| 5 | Document photos | Photograph the payslip, ID and bank statement at application |
| 6 | Credit bureau checks | Check the client before approval, if Saile uses a CRB |
| 7 | **iPhone version** | Same app on iOS through the App Store (no rewrite) |
| 8 | Customer app or USSD | Clients check their balance and apply themselves |

### Data protection

Client data (National IDs, salaries, phone numbers) is personal data under Malawi's data protection law. For a production rollout, agree in writing where the data is stored, who can access it and how backups are kept, and use encrypted cloud storage with proper staff accounts (roadmap item 1).

---

## Sources

- Saile Financial Services, Payday Loans page: https://sailefinancialservices.mw/payday-loans/
- Saile Financial Services, Six Months Loan (SML) Scheme page: https://sailefinancialservices.mw/six-months-loan-sml-scheme/
- Saile Financial Services, Business Loans page: https://sailefinancialservices.mw/business-loans/
- Lendsqr lender listing: https://lendsqr.com/lenders/saile-financial-services
- Lendsqr blog, "Top 5 loan apps for MWK100,000 in Malawi": https://blog.lendsqr.com/top-5-loan-apps-for-mwk100000-in-malawi/
- Saile Financial Services on Facebook: https://www.facebook.com/sailefinancials/
