// Pure lending calculations. No React or storage here, so everything can be
// unit tested in Node and reused by every screen.
//
// Conventions:
//   - Dates are local "YYYY-MM-DD" strings, months are "YYYY-MM" strings.
//   - Amounts are whole Malawi Kwacha (MWK).
//   - Functions that depend on "now" take a `today` date string argument.
//   - Interest is flat: principal x monthly rate x months, which is how most
//     Malawian microlenders quote. The admin fee is a one-off percentage that
//     is either deducted from the payout or added to the amount repaid.

export const EMPLOYMENT_TYPES = ['Civil servant', 'Private sector employee', 'Business owner', 'Pensioner', 'Other'];
export const PAYMENT_METHODS = ['Cash', 'Airtel Money', 'TNM Mpamba', 'Bank transfer', 'Payroll deduction'];
export const DISBURSE_METHODS = ['Bank transfer', 'Airtel Money', 'TNM Mpamba', 'Cash'];
export const ROLES = ['Loan officer', 'Branch manager', 'Administrator'];

export const STATUS_LABEL = {
  pending: 'Awaiting approval',
  approved: 'Approved – not paid out',
  rejected: 'Rejected',
  active: 'Active',
  overdue: 'In arrears',
  closed: 'Fully repaid',
  written_off: 'Written off',
};

// ---------- dates & money ----------

export function toDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const asDate = (key) => new Date(`${key}T12:00:00`);

export function monthOf(dateKey) {
  return dateKey.slice(0, 7);
}

export function daysInMonth(year, month1) {
  return new Date(year, month1, 0).getDate();
}

export function addMonths(monthKey, n) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Same day of the month n months later, clamped to the month's last day
// (31 Jan + 1 month = 28/29 Feb).
export function addMonthsToDate(dateKey, n) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const target = new Date(y, m - 1 + n, 1);
  const day = Math.min(d, daysInMonth(target.getFullYear(), target.getMonth() + 1));
  return toDateKey(new Date(target.getFullYear(), target.getMonth(), day));
}

export function addDays(dateKey, n) {
  const d = asDate(dateKey);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

export function daysBetween(fromKey, toKey) {
  return Math.round((asDate(toKey) - asDate(fromKey)) / 86400000);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function shortDate(dateKey, today) {
  if (!dateKey) return '';
  if (today) {
    const diff = daysBetween(today, dateKey);
    if (diff === 0) return 'Today';
    if (diff === -1) return 'Yesterday';
    if (diff === 1) return 'Tomorrow';
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  const sameYear = today && today.slice(0, 4) === String(y);
  return `${d} ${MONTHS[m - 1]}${sameYear ? '' : ` ${y}`}`;
}

export function monthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function formatKwacha(n) {
  const v = Math.round(Number(n) || 0);
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${v < 0 ? '-' : ''}K${s}`;
}

export function pct(fraction, digits = 1) {
  return `${((fraction || 0) * 100).toFixed(digits)}%`;
}

const sum = (list, f = (x) => x) => list.reduce((a, x) => a + (Number(f(x)) || 0), 0);

// ---------- products & quotes ----------

// Saile Financial Services' published products (Nov 2026 web research).
// Amounts, terms and the 8.5% admin fee come from Saile's website and the
// Lendsqr lender listing; the monthly interest rate is NOT published, so it
// is a placeholder the lender must set (ratesConfirmed: false).
export function defaultProducts() {
  return [
    {
      id: 'payday',
      name: 'Payday Loan',
      months: 1,
      min: 25000,
      max: 1000000,
      adminFeePct: 8.5,
      interestPct: 5,
      feeMode: 'deduct',
      security: 'None. Bank statement, latest payslip and ID',
      ratesConfirmed: false,
    },
    {
      id: 'three',
      name: 'Three Months Loan',
      months: 3,
      min: 25000,
      max: 1500000,
      adminFeePct: 8.5,
      interestPct: 5,
      feeMode: 'deduct',
      security: 'Payslip and ID; guarantor for higher amounts',
      ratesConfirmed: false,
    },
    {
      id: 'sml',
      name: 'Six Months Loan (SML)',
      months: 6,
      min: 30000,
      max: 2000000,
      adminFeePct: 8.5,
      interestPct: 5,
      feeMode: 'deduct',
      security: 'Household items or a third-party guarantor',
      ratesConfirmed: false,
    },
    {
      id: 'business',
      name: 'Business Loan',
      months: 12,
      min: 100000,
      max: 4500000,
      adminFeePct: 8.5,
      interestPct: 5,
      feeMode: 'deduct',
      security: 'Collateral (title deed, vehicle logbook or business assets)',
      ratesConfirmed: false,
    },
  ];
}

// Price a loan. `startDate` is the payout date; instalments fall due on the
// same day of each following month.
export function quote(product, principal, startDate) {
  const p = Math.round(Number(principal) || 0);
  const months = Math.max(1, Math.round(product.months || 1));
  const adminFee = Math.round((p * (Number(product.adminFeePct) || 0)) / 100);
  const interest = Math.round((p * (Number(product.interestPct) || 0) * months) / 100);
  const addFee = product.feeMode === 'add';
  const totalRepayable = p + interest + (addFee ? adminFee : 0);
  const netDisbursed = addFee ? p : p - adminFee;
  const base = Math.floor(totalRepayable / months);
  const schedule = [];
  for (let n = 1; n <= months; n++) {
    const amount = n === months ? totalRepayable - base * (months - 1) : base;
    schedule.push({ n, dueDate: startDate ? addMonthsToDate(startDate, n) : '', amount });
  }
  // A flat-rate loan's effective cost, as a share of the cash the client
  // actually receives. Shown so officers can explain the real price.
  const costOfCredit = totalRepayable - netDisbursed;
  return {
    principal: p,
    months,
    adminFee,
    interest,
    totalRepayable,
    netDisbursed,
    instalment: schedule[0].amount,
    schedule,
    costOfCredit,
    costPct: netDisbursed > 0 ? costOfCredit / netDisbursed : 0,
  };
}

export function validateAmount(product, principal) {
  const p = Number(principal) || 0;
  if (p <= 0) return 'Enter the loan amount';
  if (product.min && p < product.min) return `${product.name} starts at ${formatKwacha(product.min)}`;
  if (product.max && p > product.max) return `${product.name} goes up to ${formatKwacha(product.max)}`;
  return '';
}

// Can the client's take-home pay carry the instalment, on top of the
// instalments of their other running loans with us?
export function affordability(netPay, instalment, otherInstalments = 0, maxPct = 40) {
  const pay = Number(netPay) || 0;
  const load = (Number(instalment) || 0) + (Number(otherInstalments) || 0);
  if (pay <= 0) return { known: false, ok: true, ratio: 0, maxInstalment: 0 };
  const ratio = load / pay;
  const maxInstalment = Math.max(0, Math.floor((pay * maxPct) / 100 - otherInstalments));
  return { known: true, ok: ratio <= maxPct / 100, ratio, maxInstalment };
}

// ---------- loan state ----------

export function repaidTotal(loan) {
  return sum(loan.repayments || [], (r) => r.amount);
}

// Repayments are applied to instalments oldest first.
export function scheduleWithPayments(loan) {
  let pool = repaidTotal(loan);
  return (loan.schedule || []).map((row) => {
    const paid = Math.min(row.amount, pool);
    pool -= paid;
    return { ...row, paid, remaining: row.amount - paid };
  });
}

export function loanState(loan, today) {
  const base = { status: loan.status, repaid: 0, outstanding: 0, arrears: 0, daysOverdue: 0, nextDue: null, dueToDate: 0 };
  if (['pending', 'approved', 'rejected'].includes(loan.status)) return base;
  const rows = scheduleWithPayments(loan);
  const repaid = repaidTotal(loan);
  const total = loan.totalRepayable || sum(rows, (r) => r.amount);
  const outstanding = Math.max(0, total - repaid);
  const due = rows.filter((r) => r.dueDate <= today);
  const dueToDate = sum(due, (r) => r.amount);
  const arrears = Math.max(0, dueToDate - repaid);
  const firstUnpaidDue = due.find((r) => r.remaining > 0);
  const daysOverdue = arrears > 0 && firstUnpaidDue ? daysBetween(firstUnpaidDue.dueDate, today) : 0;
  const nextRow = rows.find((r) => r.remaining > 0);
  let status = loan.status;
  if (loan.status === 'written_off') status = 'written_off';
  else if (outstanding <= 0) status = 'closed';
  else if (daysOverdue > 0) status = 'overdue';
  else status = 'active';
  // Share of the outstanding balance that is still principal: used for
  // portfolio-at-risk, which banks measure on principal, not interest.
  const principalShare = total > 0 ? (loan.principal || 0) / total : 0;
  return {
    status,
    repaid,
    outstanding,
    outstandingPrincipal: Math.round(outstanding * principalShare),
    arrears,
    daysOverdue,
    dueToDate,
    nextDue: nextRow ? { date: nextRow.dueDate, amount: nextRow.remaining } : null,
    rows,
  };
}

// How many instalments were (or still are) paid after their due date.
// Replays payments in date order to find the day each instalment was cleared.
export function lateInstalments(loan, today) {
  const pays = [...(loan.repayments || [])].sort((a, b) => a.date.localeCompare(b.date));
  let late = 0;
  let paidSoFar = 0;
  let k = 0;
  let needed = 0;
  for (const row of loan.schedule || []) {
    needed += row.amount;
    while (paidSoFar < needed && k < pays.length) paidSoFar += pays[k++].amount;
    const clearedOn = paidSoFar >= needed ? pays[k - 1]?.date : null;
    if (clearedOn ? clearedOn > row.dueDate : row.dueDate < today) late += 1;
  }
  return late;
}

export function parBucket(daysOverdue) {
  if (daysOverdue <= 0) return 'Current';
  if (daysOverdue <= 30) return '1–30 days';
  if (daysOverdue <= 60) return '31–60 days';
  if (daysOverdue <= 90) return '61–90 days';
  return 'Over 90 days';
}

export const PAR_BUCKETS = ['Current', '1–30 days', '31–60 days', '61–90 days', 'Over 90 days'];

// ---------- portfolio ----------

export function isBooked(loan) {
  return ['active', 'closed', 'written_off'].includes(loan.status);
}

export function portfolio(data, today, branch) {
  const loans = data.loans.filter((l) => !branch || l.branch === branch);
  const month = monthOf(today);
  const booked = loans.filter(isBooked).map((loan) => ({ loan, st: loanState(loan, today) }));
  const running = booked.filter(({ st }) => st.status === 'active' || st.status === 'overdue');
  const outstanding = sum(running, ({ st }) => st.outstanding);
  const outstandingPrincipal = sum(running, ({ st }) => st.outstandingPrincipal);
  const atRisk30 = sum(
    running.filter(({ st }) => st.daysOverdue > 30),
    ({ st }) => st.outstandingPrincipal,
  );
  const arrears = sum(running, ({ st }) => st.arrears);
  const repayments = booked.flatMap(({ loan }) => (loan.repayments || []).map((r) => ({ ...r, loan })));
  const buckets = Object.fromEntries(PAR_BUCKETS.map((b) => [b, { count: 0, amount: 0 }]));
  running.forEach(({ st }) => {
    const b = buckets[parBucket(st.daysOverdue)];
    b.count += 1;
    b.amount += st.outstandingPrincipal;
  });
  return {
    activeCount: running.length,
    overdueCount: running.filter(({ st }) => st.status === 'overdue').length,
    pendingCount: loans.filter((l) => l.status === 'pending').length,
    approvedCount: loans.filter((l) => l.status === 'approved').length,
    outstanding,
    outstandingPrincipal,
    arrears,
    par30: outstandingPrincipal > 0 ? atRisk30 / outstandingPrincipal : 0,
    collectedToday: sum(repayments.filter((r) => r.date === today), (r) => r.amount),
    collectedMonth: sum(repayments.filter((r) => monthOf(r.date) === month), (r) => r.amount),
    disbursedMonth: sum(
      booked.filter(({ loan }) => loan.disbursedOn && monthOf(loan.disbursedOn) === month),
      ({ loan }) => loan.principal,
    ),
    buckets,
  };
}

// Who to chase today: overdue first (longest overdue first), then due today,
// then due in the next `days` days.
export function collections(data, today, days = 7, branch) {
  const out = { overdue: [], today: [], upcoming: [] };
  data.loans
    .filter((l) => l.status === 'active' && (!branch || l.branch === branch))
    .forEach((loan) => {
      const st = loanState(loan, today);
      if (st.status === 'closed') return;
      const client = data.clients.find((c) => c.id === loan.clientId);
      const item = { loan, client, st };
      if (st.daysOverdue > 0) out.overdue.push(item);
      else if (st.nextDue && st.nextDue.date === today) out.today.push(item);
      else if (st.nextDue && daysBetween(today, st.nextDue.date) <= days) out.upcoming.push(item);
    });
  out.overdue.sort((a, b) => b.st.daysOverdue - a.st.daysOverdue);
  out.upcoming.sort((a, b) => a.st.nextDue.date.localeCompare(b.st.nextDue.date));
  return out;
}

export function monthReport(data, monthKey, today, branch) {
  const loans = data.loans.filter((l) => !branch || l.branch === branch);
  const inMonth = (d) => d && monthOf(d) === monthKey;
  const disbursed = loans.filter((l) => inMonth(l.disbursedOn));
  const repayments = loans.flatMap((l) => (l.repayments || []).filter((r) => inMonth(r.date)).map((r) => ({ ...r, loan: l })));
  const applied = loans.filter((l) => inMonth(l.appliedOn));
  const group = (list, key, value) => {
    const m = {};
    list.forEach((x) => {
      const k = key(x) || 'Unknown';
      m[k] = m[k] || { count: 0, amount: 0 };
      m[k].count += 1;
      m[k].amount += value(x);
    });
    return Object.entries(m)
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.amount - a.amount);
  };
  // What fell due this month and how much of it has been paid: the
  // collection rate every credit manager asks for.
  let dueInMonth = 0;
  let paidOfDue = 0;
  loans.filter(isBooked).forEach((loan) => {
    scheduleWithPayments(loan)
      .filter((r) => inMonth(r.dueDate) && r.dueDate <= today)
      .forEach((r) => {
        dueInMonth += r.amount;
        paidOfDue += r.paid;
      });
  });
  return {
    applications: applied.length,
    approved: applied.filter((l) => !['pending', 'rejected'].includes(l.status)).length,
    rejected: applied.filter((l) => l.status === 'rejected').length,
    disbursedCount: disbursed.length,
    disbursedAmount: sum(disbursed, (l) => l.principal),
    feesEarned: sum(disbursed, (l) => l.adminFee),
    collected: sum(repayments, (r) => r.amount),
    collectionRate: dueInMonth > 0 ? paidOfDue / dueInMonth : null,
    dueInMonth,
    byProduct: group(disbursed, (l) => l.productName, (l) => l.principal),
    byBranch: group(disbursed, (l) => l.branch, (l) => l.principal),
    byOfficer: group(disbursed, (l) => l.appliedBy, (l) => l.principal),
    byMethod: group(repayments, (r) => r.method, (r) => r.amount),
  };
}

// Instalments the client already pays us each month on other running loans.
export function otherInstalments(data, clientId, today, exceptLoanId) {
  return sum(
    data.loans.filter(
      (l) => l.clientId === clientId && l.id !== exceptLoanId && (l.status === 'active' || l.status === 'approved'),
    ),
    (l) => {
      if (l.status === 'approved') return l.instalment;
      const st = loanState(l, today);
      return st.status === 'closed' ? 0 : l.instalment;
    },
  );
}

// ---------- numbering, messages, export ----------

export function nextLoanNumber(data) {
  const prefix = (data.settings.loanPrefix || 'LN').toUpperCase();
  const n = (data.settings.loanCounter || 0) + 1;
  return { number: `${prefix}-${String(n).padStart(5, '0')}`, counter: n };
}

// Malawian numbers: 0991234567 / 991234567 / +265991234567 -> 265991234567
export function intlPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('265')) return digits;
  if (digits.startsWith('0')) return `265${digits.slice(1)}`;
  return `265${digits}`;
}

export function reminderText(loan, client, st, settings, today) {
  const company = settings.company || 'your lender';
  const first = (client?.name || '').split(' ')[0] || 'Customer';
  const pay = settings.payInstructions ? ` ${settings.payInstructions}` : '';
  if (st.daysOverdue > 0) {
    return `Dear ${first}, your ${company} loan ${loan.number} is ${st.daysOverdue} day${st.daysOverdue === 1 ? '' : 's'} overdue. Amount in arrears: ${formatKwacha(st.arrears)}. Please pay today to avoid further action.${pay} Thank you.`;
  }
  if (st.nextDue) {
    return `Dear ${first}, a reminder that ${formatKwacha(st.nextDue.amount)} on your ${company} loan ${loan.number} is due ${shortDate(st.nextDue.date, today).toLowerCase() === 'today' ? 'today' : `on ${shortDate(st.nextDue.date)}`}.${pay} Thank you.`;
  }
  return `Dear ${first}, thank you for banking with ${company}.`;
}

export function receiptText(loan, client, repayment, st, settings) {
  return [
    `${settings.company || 'Receipt'}${settings.branch ? ` – ${settings.branch}` : ''}`,
    'PAYMENT RECEIPT',
    `Receipt: ${repayment.receipt || repayment.id}`,
    `Date: ${shortDate(repayment.date)}`,
    `Client: ${client?.name || ''}`,
    `Loan: ${loan.number} (${loan.productName})`,
    `Amount paid: ${formatKwacha(repayment.amount)} by ${repayment.method}${repayment.ref ? ` (ref ${repayment.ref})` : ''}`,
    `Balance remaining: ${formatKwacha(st.outstanding)}`,
    `Received by: ${repayment.by || ''}`,
  ].join('\n');
}

export function statementText(loan, client, st, settings, today) {
  const lines = [
    `${settings.company || 'Loan statement'} – LOAN STATEMENT`,
    `Client: ${client?.name || ''} (${client?.nationalId || 'no ID'})`,
    `Loan: ${loan.number} · ${loan.productName}`,
    `Paid out: ${shortDate(loan.disbursedOn)} · Principal ${formatKwacha(loan.principal)}`,
    `Total repayable: ${formatKwacha(loan.totalRepayable)}`,
    '',
    'Schedule:',
    ...st.rows.map(
      (r) =>
        `  ${r.n}. ${shortDate(r.dueDate)}  ${formatKwacha(r.amount)}  ${r.remaining === 0 ? 'PAID' : r.paid > 0 ? `part paid (${formatKwacha(r.paid)})` : r.dueDate < today ? 'OVERDUE' : 'due'}`,
    ),
    '',
    `Repaid so far: ${formatKwacha(st.repaid)}`,
    `Balance: ${formatKwacha(st.outstanding)}`,
  ];
  if (st.arrears > 0) lines.push(`In arrears: ${formatKwacha(st.arrears)} (${st.daysOverdue} days)`);
  return lines.join('\n');
}

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(headers, rows) {
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function loanBookCSV(data, today) {
  const headers = [
    'Loan number',
    'Client',
    'National ID',
    'Phone',
    'Employer',
    'Branch',
    'Product',
    'Status',
    'Applied',
    'Paid out',
    'Principal',
    'Admin fee',
    'Interest',
    'Total repayable',
    'Repaid',
    'Outstanding',
    'Arrears',
    'Days overdue',
    'Loan officer',
  ];
  const rows = data.loans.map((l) => {
    const c = data.clients.find((x) => x.id === l.clientId) || {};
    const st = loanState(l, today);
    return [
      l.number,
      c.name,
      c.nationalId,
      c.phone,
      c.employer,
      l.branch,
      l.productName,
      STATUS_LABEL[st.status] || st.status,
      l.appliedOn,
      l.disbursedOn || '',
      l.principal,
      l.adminFee,
      l.interest,
      l.totalRepayable,
      st.repaid,
      st.outstanding,
      st.arrears,
      st.daysOverdue,
      l.appliedBy,
    ];
  });
  return toCSV(headers, rows);
}

export function repaymentsCSV(data) {
  const headers = ['Receipt', 'Date', 'Loan number', 'Client', 'Branch', 'Amount', 'Method', 'Reference', 'Received by'];
  const rows = data.loans.flatMap((l) => {
    const c = data.clients.find((x) => x.id === l.clientId) || {};
    return (l.repayments || []).map((r) => [r.receipt || r.id, r.date, l.number, c.name, l.branch, r.amount, r.method, r.ref, r.by]);
  });
  rows.sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  return toCSV(headers, rows);
}
