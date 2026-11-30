// Every change to the loan book. Each action takes a draft copy of the data
// (which it mutates), the staff member doing it and today's date, and adds a
// line to the audit log. Actions return an error message string when the
// change isn't allowed, or '' on success.

import { loanState, nextLoanNumber, quote, validateAmount } from './logic.js';
import { newId } from './model.js';

export const canApprove = (staff) => staff && (staff.role === 'Branch manager' || staff.role === 'Administrator');
export const canAdmin = (staff) => staff && staff.role === 'Administrator';

function log(d, staff, today, text, ref) {
  d.log = [{ id: newId(), at: today, time: new Date().toISOString(), by: staff?.name || 'System', text, ref }, ...(d.log || [])].slice(
    0,
    500,
  );
}

export function saveClient(d, staff, today, client) {
  if (!client.name?.trim()) return 'Enter the client’s full name';
  if (!client.phone?.trim()) return 'Enter a phone number so the client can be reached';
  const nid = client.nationalId?.trim().toUpperCase();
  if (nid && d.clients.some((c) => c.id !== client.id && (c.nationalId || '').toUpperCase() === nid)) {
    return 'A client with this National ID is already registered';
  }
  const existing = client.id && d.clients.find((c) => c.id === client.id);
  if (existing) {
    Object.assign(existing, { ...client, nationalId: nid || '' });
    log(d, staff, today, `Updated client ${client.name}`, { clientId: client.id });
  } else {
    const c = {
      ...client,
      id: newId(),
      nationalId: nid || '',
      branch: client.branch || d.settings.branch,
      createdOn: today,
      createdBy: staff?.name,
    };
    d.clients.push(c);
    log(d, staff, today, `Registered client ${c.name}`, { clientId: c.id });
    return { id: c.id };
  }
  return '';
}

export function applyForLoan(d, staff, today, { clientId, productId, principal, purpose, security, guarantor, note }) {
  const client = d.clients.find((c) => c.id === clientId);
  const product = d.settings.products.find((p) => p.id === productId);
  if (!client) return 'Choose a client';
  if (!product) return 'Choose a loan product';
  const err = validateAmount(product, principal);
  if (err) return err;
  const q = quote(product, principal);
  const { number, counter } = nextLoanNumber(d);
  d.settings.loanCounter = counter;
  const loan = {
    id: newId(),
    number,
    clientId,
    productId,
    productName: product.name,
    months: q.months,
    adminFeePct: product.adminFeePct,
    interestPct: product.interestPct,
    feeMode: product.feeMode,
    principal: q.principal,
    adminFee: q.adminFee,
    interest: q.interest,
    totalRepayable: q.totalRepayable,
    netDisbursed: q.netDisbursed,
    instalment: q.instalment,
    purpose: purpose || '',
    security: security || '',
    guarantor: guarantor || '',
    note: note || '',
    branch: client.branch || d.settings.branch,
    status: 'pending',
    appliedOn: today,
    appliedBy: staff?.name,
    schedule: [],
    repayments: [],
  };
  d.loans.push(loan);
  log(d, staff, today, `New application ${number}: ${client.name}, ${product.name}`, { loanId: loan.id });
  return { id: loan.id };
}

export function approveLoan(d, staff, today, loanId, comment) {
  if (!canApprove(staff)) return 'Only a branch manager or administrator can approve loans';
  const loan = d.loans.find((l) => l.id === loanId);
  if (!loan || loan.status !== 'pending') return 'This loan is not awaiting approval';
  if (loan.appliedBy === staff.name && staff.role !== 'Administrator') {
    return 'You entered this application. Another manager must approve it (four-eyes rule).';
  }
  Object.assign(loan, { status: 'approved', decidedOn: today, decidedBy: staff.name, decisionNote: comment || '' });
  log(d, staff, today, `Approved ${loan.number}`, { loanId });
  return '';
}

export function rejectLoan(d, staff, today, loanId, reason) {
  if (!canApprove(staff)) return 'Only a branch manager or administrator can reject loans';
  const loan = d.loans.find((l) => l.id === loanId);
  if (!loan || !['pending', 'approved'].includes(loan.status)) return 'This loan can no longer be rejected';
  if (!reason?.trim()) return 'Give a reason so the officer can tell the client';
  Object.assign(loan, { status: 'rejected', decidedOn: today, decidedBy: staff.name, decisionNote: reason.trim() });
  log(d, staff, today, `Rejected ${loan.number}: ${reason.trim()}`, { loanId });
  return '';
}

// Pays out an approved loan. The repayment schedule starts from the payout date.
export function disburseLoan(d, staff, today, loanId, { date, method, ref }) {
  const loan = d.loans.find((l) => l.id === loanId);
  if (!loan || loan.status !== 'approved') return 'Only approved loans can be paid out';
  const on = date || today;
  if (on > today) return 'The payout date cannot be in the future';
  const product = {
    months: loan.months,
    adminFeePct: loan.adminFeePct,
    interestPct: loan.interestPct,
    feeMode: loan.feeMode,
  };
  const q = quote(product, loan.principal, on);
  Object.assign(loan, {
    status: 'active',
    disbursedOn: on,
    disbursedBy: staff?.name,
    disburseMethod: method || 'Cash',
    disburseRef: ref || '',
    schedule: q.schedule,
  });
  log(d, staff, today, `Paid out ${loan.number}: ${q.netDisbursed.toLocaleString()} by ${method}`, { loanId });
  return '';
}

export function recordRepayment(d, staff, today, loanId, { amount, date, method, ref }) {
  const loan = d.loans.find((l) => l.id === loanId);
  if (!loan || loan.status !== 'active') return 'Repayments can only be recorded on active loans';
  const amt = Math.round(Number(amount) || 0);
  if (amt <= 0) return 'Enter the amount received';
  const on = date || today;
  if (on > today) return 'The payment date cannot be in the future';
  if (on < loan.disbursedOn) return 'The payment date is before the loan was paid out';
  const st = loanState(loan, today);
  if (amt > st.outstanding) return `That is more than the balance of ${st.outstanding.toLocaleString()}`;
  const counter = (d.settings.receiptCounter || 0) + 1;
  d.settings.receiptCounter = counter;
  const repayment = {
    id: newId(),
    receipt: `RC-${String(counter).padStart(6, '0')}`,
    amount: amt,
    date: on,
    method: method || 'Cash',
    ref: ref || '',
    by: staff?.name,
  };
  loan.repayments = [...(loan.repayments || []), repayment];
  const after = loanState(loan, today);
  if (after.status === 'closed') Object.assign(loan, { status: 'closed', closedOn: on });
  log(d, staff, today, `Received ${amt.toLocaleString()} on ${loan.number} (${repayment.receipt})`, { loanId });
  return { id: repayment.id, closed: after.status === 'closed' };
}

export function reverseRepayment(d, staff, today, loanId, repaymentId, reason) {
  if (!canApprove(staff)) return 'Only a branch manager or administrator can reverse a payment';
  const loan = d.loans.find((l) => l.id === loanId);
  const r = loan?.repayments?.find((x) => x.id === repaymentId);
  if (!r) return 'Payment not found';
  loan.repayments = loan.repayments.filter((x) => x.id !== repaymentId);
  loan.reversals = [...(loan.reversals || []), { ...r, reversedOn: today, reversedBy: staff.name, reason: reason || '' }];
  if (loan.status === 'closed') {
    loan.status = 'active';
    delete loan.closedOn;
  }
  log(d, staff, today, `Reversed ${r.receipt} on ${loan.number}${reason ? `: ${reason}` : ''}`, { loanId });
  return '';
}

export function writeOffLoan(d, staff, today, loanId, reason) {
  if (!canAdmin(staff)) return 'Only an administrator can write off a loan';
  const loan = d.loans.find((l) => l.id === loanId);
  if (!loan || loan.status !== 'active') return 'Only active loans can be written off';
  if (!reason?.trim()) return 'Give a reason for the write-off';
  const st = loanState(loan, today);
  Object.assign(loan, { status: 'written_off', writtenOffOn: today, writtenOffBy: staff.name, writeOffAmount: st.outstanding, writeOffReason: reason.trim() });
  log(d, staff, today, `Wrote off ${loan.number} (${st.outstanding.toLocaleString()}): ${reason.trim()}`, { loanId });
  return '';
}
