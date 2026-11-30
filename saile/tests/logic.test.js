import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonthsToDate,
  affordability,
  collections,
  defaultProducts,
  formatKwacha,
  intlPhone,
  lateInstalments,
  loanBookCSV,
  loanState,
  monthReport,
  portfolio,
  quote,
  reminderText,
  toCSV,
  validateAmount,
} from '../src/logic.js';
import {
  applyForLoan,
  approveLoan,
  disburseLoan,
  recordRepayment,
  rejectLoan,
  reverseRepayment,
  saveClient,
  writeOffLoan,
} from '../src/actions.js';
import { emptyData, parseBackup } from '../src/model.js';
import { demoData, DEMO_STAFF } from '../src/demo.js';

const [ADMIN, MGR, LO] = DEMO_STAFF;
const product = (id) => defaultProducts().find((p) => p.id === id);

test('formats Kwacha', () => {
  assert.equal(formatKwacha(1234567), 'K1,234,567');
  assert.equal(formatKwacha(0), 'K0');
  assert.equal(formatKwacha(-5000.4), '-K5,000');
});

test('adds months, clamping to the end of short months', () => {
  assert.equal(addMonthsToDate('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsToDate('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonthsToDate('2026-11-15', 2), '2027-01-15');
});

test('quotes a six-month loan with the fee deducted from the payout', () => {
  const q = quote({ months: 6, adminFeePct: 8.5, interestPct: 5, feeMode: 'deduct' }, 600000, '2026-06-10');
  assert.equal(q.adminFee, 51000);
  assert.equal(q.interest, 180000);
  assert.equal(q.totalRepayable, 780000);
  assert.equal(q.netDisbursed, 549000);
  assert.equal(q.schedule.length, 6);
  assert.equal(q.schedule[0].dueDate, '2026-07-10');
  assert.equal(q.schedule.reduce((a, r) => a + r.amount, 0), 780000);
});

test('instalments always add up to the total, with any remainder on the last', () => {
  const q = quote({ months: 3, adminFeePct: 0, interestPct: 0, feeMode: 'deduct' }, 100000, '2026-01-01');
  assert.deepEqual(
    q.schedule.map((r) => r.amount),
    [33333, 33333, 33334],
  );
});

test('quotes with the fee added to the repayment', () => {
  const q = quote({ months: 1, adminFeePct: 10, interestPct: 0, feeMode: 'add' }, 100000);
  assert.equal(q.netDisbursed, 100000);
  assert.equal(q.totalRepayable, 110000);
});

test('validates product limits', () => {
  assert.match(validateAmount(product('payday'), 10000), /starts at K25,000/);
  assert.match(validateAmount(product('payday'), 2000000), /up to K1,000,000/);
  assert.equal(validateAmount(product('payday'), 500000), '');
});

test('checks affordability against take-home pay', () => {
  assert.equal(affordability(300000, 100000, 0, 40).ok, true);
  const a = affordability(300000, 100000, 50000, 40);
  assert.equal(a.ok, false);
  assert.equal(a.maxInstalment, 70000);
  assert.equal(affordability(0, 100000).known, false);
});

test('Malawian phone numbers become international for WhatsApp', () => {
  assert.equal(intlPhone('0991 234 567'), '265991234567');
  assert.equal(intlPhone('+265 881234567'), '265881234567');
  assert.equal(intlPhone('991234567'), '265991234567');
});

function setup() {
  const d = emptyData();
  d.staff = DEMO_STAFF.map((s) => ({ ...s }));
  const { id: clientId } = saveClient(d, LO, '2026-01-01', { name: 'Grace Chirwa', phone: '0991234567', netPay: 400000, nationalId: 'ab123' });
  return { d, clientId };
}

test('a loan goes from application to fully repaid', () => {
  const { d, clientId } = setup();
  const { id } = applyForLoan(d, LO, '2026-02-01', { clientId, productId: 'three', principal: 300000 });
  const loan = d.loans[0];
  assert.equal(loan.number, 'LN-00001');
  assert.equal(loan.status, 'pending');

  assert.match(approveLoan(d, LO, '2026-02-01', id), /Only a branch manager/);
  assert.equal(approveLoan(d, MGR, '2026-02-02', id), '');
  assert.equal(disburseLoan(d, LO, '2026-02-03', id, { date: '2026-02-03', method: 'Airtel Money' }), '');
  assert.equal(loan.status, 'active');
  assert.equal(loan.schedule[0].dueDate, '2026-03-03');
  assert.equal(loan.totalRepayable, 300000 + 45000);

  let st = loanState(loan, '2026-03-10');
  assert.equal(st.status, 'overdue');
  assert.equal(st.daysOverdue, 7);
  assert.equal(st.arrears, 115000);

  const r1 = recordRepayment(d, LO, '2026-03-10', id, { amount: 115000, date: '2026-03-10', method: 'Cash' });
  assert.equal(r1.closed, false);
  assert.equal(lateInstalments(loan, '2026-03-10'), 1);
  st = loanState(loan, '2026-03-10');
  assert.equal(st.status, 'active');
  assert.equal(st.outstanding, 230000);
  assert.equal(st.nextDue.date, '2026-04-03');

  assert.match(recordRepayment(d, LO, '2026-03-10', id, { amount: 999999, method: 'Cash' }), /more than the balance/);
  const r2 = recordRepayment(d, LO, '2026-03-11', id, { amount: 230000, date: '2026-03-11', method: 'Cash' });
  assert.equal(r2.closed, true);
  assert.equal(loan.status, 'closed');
  assert.equal(loanState(loan, '2026-06-01').status, 'closed');
  assert.equal(loan.repayments[1].receipt, 'RC-000002');

  // Reversing a payment reopens the loan.
  assert.equal(reverseRepayment(d, MGR, '2026-03-12', id, loan.repayments[1].id, 'Bounced'), '');
  assert.equal(loan.status, 'active');
  assert.equal(loanState(loan, '2026-03-12').outstanding, 230000);
  assert.ok(d.log.length >= 6);
});

test('an officer cannot approve their own application unless administrator', () => {
  const { d, clientId } = setup();
  const { id } = applyForLoan(d, MGR, '2026-02-01', { clientId, productId: 'payday', principal: 100000 });
  assert.match(approveLoan(d, MGR, '2026-02-01', id), /four-eyes/);
  assert.equal(approveLoan(d, ADMIN, '2026-02-01', id), '');
});

test('rejection needs a reason; duplicate national IDs are refused', () => {
  const { d, clientId } = setup();
  const { id } = applyForLoan(d, LO, '2026-02-01', { clientId, productId: 'payday', principal: 100000 });
  assert.match(rejectLoan(d, MGR, '2026-02-01', id, ''), /reason/);
  assert.equal(rejectLoan(d, MGR, '2026-02-01', id, 'Low income'), '');
  assert.match(saveClient(d, LO, '2026-02-01', { name: 'X', phone: '1', nationalId: 'AB123' }), /already registered/);
});

test('write-off is administrator only and leaves the portfolio', () => {
  const { d, clientId } = setup();
  const { id } = applyForLoan(d, LO, '2026-01-01', { clientId, productId: 'payday', principal: 100000 });
  approveLoan(d, MGR, '2026-01-01', id);
  disburseLoan(d, LO, '2026-01-01', id, { date: '2026-01-01' });
  assert.equal(portfolio(d, '2026-06-01').activeCount, 1);
  assert.match(writeOffLoan(d, MGR, '2026-06-01', id, 'Absconded'), /administrator/);
  assert.equal(writeOffLoan(d, ADMIN, '2026-06-01', id, 'Absconded'), '');
  assert.equal(portfolio(d, '2026-06-01').activeCount, 0);
});

test('portfolio at risk counts principal more than 30 days overdue', () => {
  const { d, clientId } = setup();
  const a = applyForLoan(d, LO, '2026-01-01', { clientId, productId: 'payday', principal: 100000 }).id;
  const b = applyForLoan(d, LO, '2026-01-01', { clientId, productId: 'payday', principal: 300000 }).id;
  [a, b].forEach((id) => approveLoan(d, MGR, '2026-01-01', id));
  disburseLoan(d, LO, '2026-01-01', a, { date: '2026-01-01' }); // due 1 Feb
  disburseLoan(d, LO, '2026-03-01', b, { date: '2026-03-01' }); // due 1 Apr
  const p = portfolio(d, '2026-03-15'); // a is 42 days late, b not due
  assert.equal(p.activeCount, 2);
  assert.equal(p.overdueCount, 1);
  assert.equal(p.outstandingPrincipal, 400000);
  assert.equal(p.par30.toFixed(2), '0.25');
  assert.equal(p.buckets['31–60 days'].count, 1);
});

test('the demo book is consistent', () => {
  const today = '2026-11-30';
  const d = demoData(today);
  assert.equal(d.clients.length, 12);
  assert.ok(d.loans.length >= 15);
  assert.ok(d.loans.some((l) => l.status === 'pending'));
  assert.ok(d.loans.some((l) => l.status === 'approved'));
  assert.ok(d.loans.some((l) => l.status === 'rejected'));
  assert.ok(d.loans.some((l) => l.status === 'closed'));
  d.loans.forEach((l) => {
    const st = loanState(l, today);
    assert.ok(st.outstanding >= 0, l.number);
    if (l.schedule.length) assert.equal(l.schedule.reduce((a, r) => a + r.amount, 0), l.totalRepayable);
  });
  const p = portfolio(d, today);
  assert.ok(p.overdueCount > 0);
  assert.ok(p.par30 > 0 && p.par30 < 1);
  const c = collections(d, today);
  assert.ok(c.overdue.length > 0);
  const rep = monthReport(d, '2026-11', today);
  assert.ok(rep.collected > 0);
  assert.match(reminderText(c.overdue[0].loan, c.overdue[0].client, c.overdue[0].st, d.settings, today), /overdue/);
  const csv = loanBookCSV(d, today);
  assert.equal(csv.split('\n').length, d.loans.length + 1);
  assert.deepEqual(parseBackup(JSON.stringify(d)).loans.length, d.loans.length);
});

test('CSV escapes commas and quotes', () => {
  assert.equal(toCSV(['a', 'b'], [['x,y', 'say "hi"']]), 'a,b\n"x,y","say ""hi"""');
});
