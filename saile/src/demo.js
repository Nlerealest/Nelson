// A realistic sample loan book for demonstrations: a Zomba-centred lender
// with branches across Malawi, staff with different roles, and loans that
// are on time, in arrears, fully repaid, pending and rejected.
// Every name, ID and phone number here is invented.

import { addDays, addMonthsToDate, defaultProducts, toDateKey } from './logic.js';
import { applyForLoan, approveLoan, disburseLoan, recordRepayment, rejectLoan, saveClient } from './actions.js';
import { emptyData } from './model.js';

export const DEMO_STAFF = [
  { id: 'admin', name: 'Administrator', role: 'Administrator', pin: '1234' },
  { id: 'mgr', name: 'Chikondi Banda', role: 'Branch manager', pin: '1111' },
  { id: 'lo1', name: 'Mphatso Phiri', role: 'Loan officer', pin: '2222' },
  { id: 'lo2', name: 'Thokozani Mwale', role: 'Loan officer', pin: '3333' },
];

const CLIENTS = [
  ['Grace Chirwa', 'Civil servant', 'Ministry of Education – Zomba Urban', 420000, 'Zomba'],
  ['James Kalua', 'Civil servant', 'Zomba Central Hospital', 380000, 'Zomba'],
  ['Esther Nyirenda', 'Civil servant', 'Malawi Police Service – Zomba', 350000, 'Zomba'],
  ['Patrick Mbewe', 'Business owner', 'Grocery shop, Zomba market', 600000, 'Zomba'],
  ['Mercy Gondwe', 'Private sector employee', 'Zomba City Council contractor', 300000, 'Zomba'],
  ['Wongani Phiri', 'Civil servant', 'University of Malawi – Chancellor College', 520000, 'Zomba'],
  ['Loveness Banda', 'Pensioner', 'Government pension', 180000, 'Zomba'],
  ['Kondwani Tembo', 'Business owner', 'Tailoring, Chinamwali', 450000, 'Zomba'],
  ['Alinafe Kamanga', 'Civil servant', 'Ministry of Health – Blantyre', 400000, 'Blantyre'],
  ['Yamikani Chisale', 'Private sector employee', 'Illovo Sugar', 480000, 'Blantyre'],
  ['Chimwemwe Lungu', 'Civil servant', 'Ministry of Agriculture', 360000, 'Lilongwe'],
  ['Tiwonge Msiska', 'Business owner', 'Hardware shop, Mzuzu', 700000, 'Mzuzu'],
];

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function demoData(today = toDateKey(new Date())) {
  const d = emptyData();
  d.staff = DEMO_STAFF.map((s) => ({ ...s }));
  d.settings = {
    ...d.settings,
    company: 'Saile Financial Services',
    branch: 'Zomba',
    branches: ['Zomba', 'Blantyre', 'Lilongwe', 'Mzuzu', 'Karonga'],
    loanPrefix: 'SFS',
    payInstructions: 'Pay at the branch, by Airtel Money or TNM Mpamba, or by bank transfer.',
    products: defaultProducts(),
  };
  const [admin, mgr, lo1, lo2] = d.staff;
  const rand = rng(7);
  const phone = (i) => `0${i % 2 ? '99' : '88'}${String(1000000 + Math.floor(rand() * 8999999)).slice(0, 7)}`;

  const ids = CLIENTS.map(([name, employmentType, employer, netPay, branch], i) => {
    const res = saveClient(d, i % 2 ? lo1 : lo2, addDays(today, -200 + i), {
      name,
      employmentType,
      employer,
      netPay,
      branch,
      phone: phone(i),
      nationalId: `M${String(Math.floor(rand() * 1e7)).padStart(7, '0')}X${i}`,
      address: branch === 'Zomba' ? ['Chinamwali', 'Mpondabwino', 'Matiya', 'Sadzi', 'Old Town'][i % 5] : branch,
      gender: i % 3 === 0 ? 'Male' : 'Female',
    });
    return res.id;
  });

  // [client, product, amount, monthsAgo paid out, behaviour]
  // behaviour: 'ontime' | 'late' | 'stopped' | 'paidoff'
  const book = [
    [0, 'sml', 600000, 4, 'ontime'],
    [1, 'payday', 250000, 2, 'paidoff'],
    [2, 'three', 400000, 2, 'late'],
    [3, 'business', 2500000, 5, 'ontime'],
    [4, 'sml', 300000, 4, 'stopped'],
    [5, 'business', 1800000, 3, 'ontime'],
    [6, 'three', 150000, 4, 'paidoff'],
    [7, 'sml', 800000, 2, 'late'],
    [8, 'sml', 500000, 1, 'ontime'],
    [9, 'payday', 300000, 0.5, 'ontime'],
    [10, 'three', 350000, 5, 'stopped'],
    [11, 'business', 3000000, 1, 'ontime'],
    [0, 'payday', 200000, 7, 'paidoff'],
  ];

  book.forEach(([ci, productId, amount, monthsAgo, behaviour], k) => {
    const officer = k % 2 ? lo1 : lo2;
    // Spread payout days so instalments fall due on different days: some
    // today, some this week, some already past.
    const offset = [0, -9, -14, 3, -20, 5, -6, -11, 2, 0, -25, 0, -4][k];
    const paidOut =
      monthsAgo < 1 ? addDays(today, -Math.round(monthsAgo * 30)) : addDays(addMonthsToDate(today, -monthsAgo), Math.min(offset, 0) || offset);
    const appliedOn = addDays(paidOut, -2);
    const { id } = applyForLoan(d, officer, appliedOn, { clientId: ids[ci], productId, principal: amount, purpose: 'Demo' });
    const loan = d.loans.find((l) => l.id === id);
    loan.purpose = { payday: 'School fees', three: 'Household needs', sml: 'Home improvement', business: 'Restock business' }[productId];
    approveLoan(d, mgr, addDays(paidOut, -1), id, '');
    disburseLoan(d, officer, paidOut, id, {
      date: paidOut,
      method: ['Bank transfer', 'Airtel Money', 'TNM Mpamba'][k % 3],
    });
    const methods = ['Payroll deduction', 'Airtel Money', 'TNM Mpamba', 'Cash', 'Bank transfer'];
    loan.schedule.forEach((row, n) => {
      // On-time clients pay on the due date; anything due today is still open.
      if (row.dueDate >= today) return;
      let amt = row.amount;
      let on = row.dueDate;
      if (behaviour === 'late') {
        if (n === loan.schedule.length - 1 || addDays(row.dueDate, 20) > today) return;
        on = addDays(row.dueDate, 12);
        amt = Math.round(row.amount * 0.6);
      }
      if (behaviour === 'stopped' && n >= 1) return;
      if (on > today) return;
      recordRepayment(d, n % 2 ? lo1 : lo2, today, id, {
        amount: amt,
        date: on,
        method: methods[(k + n) % methods.length],
        ref: `TX${Math.floor(rand() * 1e8)}`,
      });
    });
    if (behaviour === 'paidoff' && loan.status === 'active') {
      const rest = loan.totalRepayable - loan.repayments.reduce((a, r) => a + r.amount, 0);
      if (rest > 0) recordRepayment(d, officer, today, id, { amount: rest, date: addDays(paidOut, 20), method: 'Cash' });
    }
  });

  // Fresh pipeline: two waiting for approval, one approved for payout, one rejected.
  applyForLoan(d, lo1, today, { clientId: ids[5], productId: 'payday', principal: 300000, purpose: 'Medical bills' });
  applyForLoan(d, lo2, addDays(today, -1), { clientId: ids[9], productId: 'sml', principal: 900000, purpose: 'Building materials', guarantor: 'Yohane Chisale' });
  const ap = applyForLoan(d, lo1, addDays(today, -2), { clientId: ids[1], productId: 'three', principal: 450000, purpose: 'Farming inputs' });
  approveLoan(d, mgr, addDays(today, -1), ap.id, 'Good repayment history');
  const rj = applyForLoan(d, lo2, addDays(today, -5), { clientId: ids[4], productId: 'sml', principal: 1200000, purpose: 'Car purchase' });
  rejectLoan(d, mgr, addDays(today, -4), rj.id, 'Existing loan in arrears; instalment above 40% of net pay');

  d.log.unshift({ id: 'demo', at: today, time: new Date().toISOString(), by: admin.name, text: 'Loaded the demonstration loan book' });
  return d;
}
