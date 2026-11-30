// Every form the app shows, presented in one bottom sheet. Screens open a form
// by name with openSheet('repay', { loanId }) and the host renders it here.

import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  DISBURSE_METHODS,
  EMPLOYMENT_TYPES,
  PAYMENT_METHODS,
  ROLES,
  affordability,
  formatKwacha as K,
  loanState,
  otherInstalments,
  pct,
  quote,
  receiptText,
  validateAmount,
} from '../logic';
import {
  applyForLoan,
  approveLoan,
  canAdmin,
  canApprove,
  disburseLoan,
  recordRepayment,
  rejectLoan,
  reverseRepayment,
  saveClient,
  writeOffLoan,
} from '../actions';
import { emptyData, newId } from '../storage';
import { demoData } from '../demo';
import { exportBackup, importBackup } from '../files';
import { shareText } from '../contact';
import { useData } from '../data';
import { useTheme } from '../theme';
import {
  Actions,
  Alert,
  AmountField,
  Body,
  Button,
  DateField,
  Facts,
  Field,
  Grid2,
  Row,
  Section,
  Segmented,
  Select,
  amountValue,
} from './ui';

const asDate = (key) => new Date(`${key}T12:00:00`);

// ---------- clients ----------

function ClientForm({ clientId, close }) {
  const { data, run } = useData();
  const existing = clientId ? data.clients.find((c) => c.id === clientId) : null;
  const [f, setF] = useState({
    name: '',
    phone: '',
    nationalId: '',
    gender: 'Female',
    employmentType: EMPLOYMENT_TYPES[0],
    employer: '',
    netPay: '',
    address: '',
    nextOfKin: '',
    nextOfKinPhone: '',
    branch: data.settings.branch,
    notes: '',
    ...existing,
    ...(existing ? { netPay: existing.netPay ? String(existing.netPay) : '' } : {}),
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const submit = () => {
    const res = run(saveClient, { ...f, name: f.name.trim(), netPay: amountValue(f.netPay) });
    if (!res) return;
    close();
    if (!existing && res.id) router.push(`/client/${res.id}`);
  };
  return (
    <>
      <Field label="Full name" value={f.name} onChangeText={set('name')} placeholder="e.g. Grace Chirwa" autoFocus={!existing} />
      <Grid2>
        <Field label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="0991 234 567" />
        <Field label="National ID" value={f.nationalId} onChangeText={set('nationalId')} autoCapitalize="characters" placeholder="e.g. AB12CD34" />
      </Grid2>
      <Section>Employment & income</Section>
      <Select label="Employment" value={f.employmentType} options={EMPLOYMENT_TYPES} onChange={set('employmentType')} />
      <Field label="Employer or business" value={f.employer} onChangeText={set('employer')} placeholder="e.g. Ministry of Education – Zomba" />
      <AmountField label="Net monthly pay / income (MWK)" value={f.netPay} onChangeText={set('netPay')} />
      <Section>Contact & next of kin</Section>
      <Grid2>
        <Select label="Gender" value={f.gender} options={['Female', 'Male']} onChange={set('gender')} />
        <Select label="Branch" value={f.branch} options={data.settings.branches} onChange={set('branch')} />
      </Grid2>
      <Field label="Physical address" value={f.address} onChangeText={set('address')} placeholder="Area, village or street" />
      <Grid2>
        <Field label="Next of kin" value={f.nextOfKin} onChangeText={set('nextOfKin')} />
        <Field label="Their phone" value={f.nextOfKinPhone} onChangeText={set('nextOfKinPhone')} keyboardType="phone-pad" />
      </Grid2>
      <Field label="Notes (optional)" value={f.notes} onChangeText={set('notes')} multiline />
      <Actions>
        <Button block title={existing ? 'Save changes' : 'Register client'} onPress={submit} style={{ flex: 1 }} />
      </Actions>
    </>
  );
}

function ClientPicker({ value, onChange }) {
  const { data } = useData();
  const t = useTheme();
  const [q, setQ] = useState('');
  const chosen = data.clients.find((c) => c.id === value);
  if (chosen) {
    return (
      <View style={[styles.picked, { borderColor: t.line, backgroundColor: t.bg }]}>
        <View style={{ flex: 1 }}>
          <Body bold>{chosen.name}</Body>
          <Body muted small>
            {chosen.employer || chosen.employmentType} · net {K(chosen.netPay)}
          </Body>
        </View>
        <Button small kind="ghost" title="Change" onPress={() => onChange(null)} />
      </View>
    );
  }
  const needle = q.trim().toLowerCase();
  const matches = data.clients
    .filter((c) => !needle || [c.name, c.phone, c.nationalId].some((v) => (v || '').toLowerCase().includes(needle)))
    .slice(0, 6);
  return (
    <>
      <Field label="Client" value={q} onChangeText={setQ} placeholder="Search name, phone or National ID" />
      {matches.map((c, i) => (
        <Row key={c.id} title={c.name} meta={`${c.phone} · ${c.nationalId || 'no ID'}`} onPress={() => onChange(c.id)} last={i === matches.length - 1} />
      ))}
      {!matches.length && <Body muted small style={{ marginTop: 8 }}>No client found. Register the client first.</Body>}
    </>
  );
}

// ---------- loans ----------

function QuoteSummary({ q, client, others, maxPct }) {
  const a = affordability(client?.netPay, q.instalment, others, maxPct);
  return (
    <>
      <Section>Quote</Section>
      <Facts
        items={[
          ['Client receives', K(q.netDisbursed)],
          ['Admin fee', K(q.adminFee)],
          ['Interest', K(q.interest)],
          ['Total to repay', K(q.totalRepayable)],
          [q.months === 1 ? 'Single repayment' : `${q.months} monthly instalments`, K(q.instalment)],
          ['Cost of credit', `${K(q.costOfCredit)} (${pct(q.costPct)})`],
        ]}
      />
      {client && a.known && (
        <Alert level={a.ok ? 'tip' : 'warning'}>
          {a.ok
            ? `Affordable: instalments take ${pct(a.ratio, 0)} of ${client.name.split(' ')[0]}’s net pay (limit ${maxPct}%).`
            : `Above the ${maxPct}% limit: instalments would take ${pct(a.ratio, 0)} of net pay${others ? `, including ${K(others)} on other loans` : ''}. The most this client can carry is ${K(a.maxInstalment)} a month.`}
        </Alert>
      )}
      {client && !a.known && <Alert level="warning">Add the client’s net pay to check affordability.</Alert>}
    </>
  );
}

function LoanForm({ clientId: initialClient, close }) {
  const { data, today, run } = useData();
  const products = data.settings.products;
  const [clientId, setClientId] = useState(initialClient || null);
  const [productName, setProductName] = useState(products[0]?.name);
  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('');
  const [security, setSecurity] = useState('');
  const [guarantor, setGuarantor] = useState('');
  const product = products.find((p) => p.name === productName) || products[0];
  const client = data.clients.find((c) => c.id === clientId);
  const principal = amountValue(amount);
  const err = product ? validateAmount(product, principal) : 'Add a loan product in Settings first';
  const q = product && principal > 0 ? quote(product, principal, today) : null;
  const others = clientId ? otherInstalments(data, clientId, today) : 0;

  const submit = () => {
    const res = run(applyForLoan, { clientId, productId: product?.id, principal, purpose, security: security || product?.security, guarantor });
    if (!res) return;
    close();
    router.push(`/loan/${res.id}`);
  };

  return (
    <>
      <ClientPicker value={clientId} onChange={setClientId} />
      <Select label="Loan product" value={productName} options={products.map((p) => p.name)} onChange={setProductName} />
      {product && (
        <Body muted small style={{ marginTop: 4 }}>
          {K(product.min)} – {K(product.max)} · {product.months} month{product.months > 1 ? 's' : ''} · fee {product.adminFeePct}% · interest {product.interestPct}% a month
        </Body>
      )}
      <AmountField label="Amount requested (MWK)" value={amount} onChangeText={setAmount} />
      {principal > 0 && err ? <Body color="#c62828" small style={{ marginTop: 4 }}>{err}</Body> : null}
      {q && !err && <QuoteSummary q={q} client={client} others={others} maxPct={data.settings.maxInstalmentPct} />}
      <Section>Details</Section>
      <Field label="Purpose" value={purpose} onChangeText={setPurpose} placeholder="e.g. School fees, restock shop" />
      <Field label="Security / collateral" value={security} onChangeText={setSecurity} placeholder={product?.security} />
      <Field label="Guarantor (name and phone)" value={guarantor} onChangeText={setGuarantor} placeholder="Optional" />
      <Actions>
        <Button block title="Submit for approval" onPress={submit} disabled={!client || !!err} style={{ flex: 1 }} />
      </Actions>
    </>
  );
}

// Quick price check for walk-in customers, without registering anyone.
function CalculatorForm() {
  const { data, today } = useData();
  const products = data.settings.products;
  const [productName, setProductName] = useState(products[0]?.name);
  const [amount, setAmount] = useState('');
  const [netPay, setNetPay] = useState('');
  const product = products.find((p) => p.name === productName) || products[0];
  const principal = amountValue(amount);
  const err = product && principal > 0 ? validateAmount(product, principal) : '';
  const q = product && principal > 0 && !err ? quote(product, principal, today) : null;
  const pay = amountValue(netPay);
  return (
    <>
      <Select label="Loan product" value={productName} options={products.map((p) => p.name)} onChange={setProductName} />
      <Grid2>
        <AmountField label="Amount (MWK)" value={amount} onChangeText={setAmount} autoFocus />
        <AmountField label="Net pay (optional)" value={netPay} onChangeText={setNetPay} />
      </Grid2>
      {err ? <Body color="#c62828" small style={{ marginTop: 6 }}>{err}</Body> : null}
      {q && <QuoteSummary q={q} client={pay ? { name: 'Customer', netPay: pay } : null} others={0} maxPct={data.settings.maxInstalmentPct} />}
      {q && (
        <Actions>
          <Button
            kind="secondary"
            icon="share-social-outline"
            title="Send quote"
            style={{ flex: 1 }}
            onPress={() =>
              shareText(
                `${data.settings.company} – ${product.name} quote\nAmount: ${K(q.principal)}\nYou receive: ${K(q.netDisbursed)}\nRepay: ${q.months} × ${K(q.instalment)} = ${K(q.totalRepayable)}\nBring: ${product.security}`,
              )
            }
          />
        </Actions>
      )}
    </>
  );
}

function DecideForm({ loanId, decision, close }) {
  const { data, run, staff } = useData();
  const loan = data.loans.find((l) => l.id === loanId);
  const client = data.clients.find((c) => c.id === loan?.clientId);
  const [note, setNote] = useState('');
  if (!loan) return null;
  const approve = decision === 'approve';
  return (
    <>
      <Body>
        {loan.number} · {client?.name} · {K(loan.principal)} {loan.productName}
      </Body>
      {!canApprove(staff) && <Alert level="warning">Only a branch manager or administrator can decide on loans.</Alert>}
      <Field
        label={approve ? 'Comment (optional)' : 'Reason for rejecting'}
        value={note}
        onChangeText={setNote}
        multiline
        placeholder={approve ? 'e.g. Verified payslip and employer' : 'e.g. Instalment above 40% of net pay'}
      />
      <Actions>
        <Button
          block
          kind={approve ? 'ok' : 'danger'}
          title={approve ? 'Approve loan' : 'Reject loan'}
          style={{ flex: 1 }}
          onPress={() => {
            if (run(approve ? approveLoan : rejectLoan, loanId, note) !== null) close();
          }}
        />
      </Actions>
    </>
  );
}

function DisburseForm({ loanId, close }) {
  const { data, today, run, toast } = useData();
  const loan = data.loans.find((l) => l.id === loanId);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState(DISBURSE_METHODS[0]);
  const [ref, setRef] = useState('');
  if (!loan) return null;
  return (
    <>
      <Alert level="info">
        {`Pay ${K(loan.netDisbursed)} to the client (${K(loan.principal)} less the ${K(loan.adminFee)} fee${loan.feeMode === 'add' ? ', which is added to the repayment instead' : ''}). The repayment schedule starts from the payout date.`}
      </Alert>
      <Grid2>
        <DateField label="Payout date" value={date} onChange={setDate} maximumDate={asDate(today)} />
        <Select label="Paid by" value={method} options={DISBURSE_METHODS} onChange={setMethod} />
      </Grid2>
      <Field label="Transaction reference" value={ref} onChangeText={setRef} placeholder="Bank or mobile money reference" />
      <Actions>
        <Button
          block
          title="Confirm payout"
          style={{ flex: 1 }}
          onPress={() => {
            if (run(disburseLoan, loanId, { date, method, ref }) !== null) {
              toast(`${loan.number} paid out`);
              close();
            }
          }}
        />
      </Actions>
    </>
  );
}

function RepayForm({ loanId, close }) {
  const { data, today, run, toast } = useData();
  const loan = data.loans.find((l) => l.id === loanId);
  const st = loan ? loanState(loan, today) : null;
  const suggested = st ? (st.arrears > 0 ? st.arrears : st.nextDue?.amount || st.outstanding) : 0;
  const [amount, setAmount] = useState(suggested ? String(suggested) : '');
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState(PAYMENT_METHODS[1]);
  const [ref, setRef] = useState('');
  if (!loan) return null;
  const client = data.clients.find((c) => c.id === loan.clientId);
  return (
    <>
      <Facts
        items={[
          ['Balance', K(st.outstanding)],
          ['In arrears', st.arrears ? K(st.arrears) : 'None'],
        ]}
      />
      <AmountField label="Amount received (MWK)" value={amount} onChangeText={setAmount} autoFocus />
      <Actions style={{ marginTop: 6 }}>
        {st.arrears > 0 && <Button small kind="secondary" title={`Arrears ${K(st.arrears)}`} onPress={() => setAmount(String(st.arrears))} />}
        {st.nextDue && <Button small kind="secondary" title={`Instalment ${K(st.nextDue.amount)}`} onPress={() => setAmount(String(st.nextDue.amount))} />}
        <Button small kind="secondary" title={`Pay off ${K(st.outstanding)}`} onPress={() => setAmount(String(st.outstanding))} />
      </Actions>
      <Grid2>
        <DateField value={date} onChange={setDate} maximumDate={asDate(today)} />
        <Select label="Paid by" value={method} options={PAYMENT_METHODS} onChange={setMethod} />
      </Grid2>
      <Field label="Reference (optional)" value={ref} onChangeText={setRef} placeholder="Mobile money or bank reference" />
      <Actions>
        <Button
          block
          title="Record payment"
          style={{ flex: 1 }}
          onPress={() => {
            const res = run(recordRepayment, loanId, { amount: amountValue(amount), date, method, ref });
            if (!res) return;
            close();
            toast(res.closed ? `${loan.number} is fully repaid` : 'Payment recorded');
          }}
        />
      </Actions>
      <Body muted small style={{ marginTop: 10 }}>
        After saving, open the payment on the loan page to send {client?.name?.split(' ')[0] || 'the client'} a receipt.
      </Body>
    </>
  );
}

function ReceiptForm({ loanId, repaymentId, close }) {
  const { data, today, staff, openSheet } = useData();
  const t = useTheme();
  const loan = data.loans.find((l) => l.id === loanId);
  const r = loan?.repayments?.find((x) => x.id === repaymentId);
  if (!loan || !r) return <Body muted>This payment no longer exists.</Body>;
  const client = data.clients.find((c) => c.id === loan.clientId);
  const text = receiptText(loan, client, r, loanState(loan, today), data.settings);
  return (
    <>
      <View style={[styles.receipt, { borderColor: t.line, backgroundColor: t.bg }]}>
        <Text style={{ color: t.text, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 13, lineHeight: 20 }}>
          {text}
        </Text>
      </View>
      <Actions>
        <Button icon="share-social-outline" title="Send receipt" style={{ flex: 1 }} onPress={() => shareText(text, 'Payment receipt')} />
      </Actions>
      {canApprove(staff) && (
        <Actions>
          <Button
            kind="danger"
            title="Reverse this payment"
            style={{ flex: 1 }}
            onPress={() => openSheet('reverse', { loanId, repaymentId })}
          />
        </Actions>
      )}
      {!canApprove(staff) && <Body muted small style={{ marginTop: 8 }}>Only a manager can reverse a payment.</Body>}
      <Button kind="ghost" title="Done" onPress={close} />
    </>
  );
}

function ReasonForm({ loanId, repaymentId, kind, close }) {
  const { run } = useData();
  const [reason, setReason] = useState('');
  const writeOff = kind === 'writeoff';
  return (
    <>
      <Alert level="warning">
        {writeOff
          ? 'Writing off removes the loan from the active portfolio. The client’s record and history are kept. Only do this once recovery has failed.'
          : 'The payment will be removed from the loan balance. It stays in the audit log.'}
      </Alert>
      <Field label="Reason" value={reason} onChangeText={setReason} multiline autoFocus placeholder={writeOff ? 'e.g. Client relocated, no contact for 180 days' : 'e.g. Mobile money transfer reversed'} />
      <Actions>
        <Button
          block
          kind="danger"
          title={writeOff ? 'Write off loan' : 'Reverse payment'}
          style={{ flex: 1 }}
          onPress={() => {
            const res = writeOff ? run(writeOffLoan, loanId, reason) : run(reverseRepayment, loanId, repaymentId, reason);
            if (res !== null) close();
          }}
        />
      </Actions>
    </>
  );
}

function WriteOffForm(props) {
  return <ReasonForm {...props} kind="writeoff" />;
}

// ---------- settings ----------

function SettingsForm({ close }) {
  const { data, today, staff, update, replace, signOut, openSheet, toast } = useData();
  const s = data.settings;
  const admin = canAdmin(staff);
  const [f, setF] = useState({
    company: s.company,
    branch: s.branch,
    branches: s.branches.join(', '),
    loanPrefix: s.loanPrefix,
    maxInstalmentPct: String(s.maxInstalmentPct),
    payInstructions: s.payInstructions,
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const unconfirmed = s.products.filter((p) => !p.ratesConfirmed);

  const saveGeneral = () => {
    const branches = f.branches.split(',').map((b) => b.trim()).filter(Boolean);
    if (!branches.length) return toast('Add at least one branch');
    update((d) => {
      Object.assign(d.settings, {
        company: f.company.trim() || 'Your lending company',
        branches,
        branch: branches.includes(f.branch) ? f.branch : branches[0],
        loanPrefix: (f.loanPrefix || 'LN').trim().toUpperCase().slice(0, 6),
        maxInstalmentPct: Math.min(100, Math.max(5, Number(f.maxInstalmentPct) || 40)),
        payInstructions: f.payInstructions.trim(),
      });
    }, 'Settings saved');
  };

  return (
    <>
      <Body muted small>
        Signed in as {staff?.name} ({staff?.role})
      </Body>
      <Actions>
        <Button kind="secondary" icon="log-out-outline" title="Sign out" style={{ flex: 1 }} onPress={signOut} />
      </Actions>

      {!admin && <Alert level="info">Only an administrator can change company settings, products and staff.</Alert>}

      {admin && (
        <>
          <Section>Company</Section>
          <Field label="Company name" value={f.company} onChangeText={set('company')} />
          <Field label="Branches (comma separated)" value={f.branches} onChangeText={set('branches')} />
          <Grid2>
            <Select
              label="This device’s branch"
              value={f.branch}
              options={f.branches.split(',').map((b) => b.trim()).filter(Boolean)}
              onChange={set('branch')}
            />
            <Field label="Loan number prefix" value={f.loanPrefix} onChangeText={set('loanPrefix')} autoCapitalize="characters" maxLength={6} />
          </Grid2>
          <Field
            label="Affordability limit (% of net pay)"
            value={f.maxInstalmentPct}
            onChangeText={(v) => set('maxInstalmentPct')(v.replace(/[^0-9]/g, ''))}
            keyboardType="numeric"
          />
          <Field label="How clients can pay (added to SMS reminders)" value={f.payInstructions} onChangeText={set('payInstructions')} multiline />
          <Actions>
            <Button title="Save company settings" style={{ flex: 1 }} onPress={saveGeneral} />
          </Actions>

          <Section>Loan products</Section>
          {unconfirmed.length > 0 && (
            <Alert level="warning">
              {`${unconfirmed.map((p) => p.name).join(', ')}: the interest rate is a placeholder. Set your real rates and tick “Rates confirmed”.`}
            </Alert>
          )}
          {s.products.map((p, i) => (
            <Row
              key={p.id}
              title={p.name}
              meta={`${p.months} mo · ${K(p.min)}–${K(p.max)} · fee ${p.adminFeePct}% · ${p.interestPct}%/mo`}
              right={<Ionicons name="chevron-forward" size={18} color="#888" />}
              onPress={() => openSheet('product', { productId: p.id })}
              last={i === s.products.length - 1}
            />
          ))}
          <Button kind="ghost" icon="add" title="Add product" onPress={() => openSheet('product', {})} />

          <Section>Staff</Section>
          {data.staff.map((m, i) => (
            <Row
              key={m.id}
              title={m.name}
              meta={m.role}
              right={<Ionicons name="chevron-forward" size={18} color="#888" />}
              onPress={() => openSheet('staff', { staffId: m.id })}
              last={i === data.staff.length - 1}
            />
          ))}
          <Button kind="ghost" icon="person-add-outline" title="Add staff member" onPress={() => openSheet('staff', {})} />

          <Section>Data</Section>
          <Actions>
            <Button kind="secondary" icon="cloud-upload-outline" title="Back up" style={{ flex: 1 }} onPress={() => exportBackup(data, today)} />
            <Button
              kind="secondary"
              icon="cloud-download-outline"
              title="Restore"
              style={{ flex: 1 }}
              onPress={async () => {
                try {
                  const restored = await importBackup();
                  if (restored) {
                    replace(restored, 'Backup restored');
                    signOut();
                  }
                } catch (e) {
                  toast(e.message || 'Could not read that file');
                }
              }}
            />
          </Actions>
          <Actions>
            <Button
              kind="secondary"
              icon="sparkles-outline"
              title="Load demo loan book"
              style={{ flex: 1 }}
              onPress={() =>
                openSheet('confirm', {
                  title: 'Load demo data?',
                  message: 'This replaces everything on this device with a sample loan book (12 clients, 17 loans, 4 staff). Back up first if you have real data.',
                  action: 'demo',
                })
              }
            />
          </Actions>
          <Actions>
            <Button
              kind="danger"
              title="Erase all data"
              style={{ flex: 1 }}
              onPress={() =>
                openSheet('confirm', {
                  title: 'Erase all data?',
                  message: 'Every client, loan, payment and staff member on this device will be deleted. Sign in again with PIN 1234.',
                  action: 'reset',
                })
              }
            />
          </Actions>
        </>
      )}
      <Button kind="ghost" title="Close" onPress={close} />
    </>
  );
}

function ProductForm({ productId, close }) {
  const { data, update, toast } = useData();
  const existing = data.settings.products.find((p) => p.id === productId);
  const [f, setF] = useState(() => {
    const p = existing || { name: '', months: 3, min: 25000, max: 1000000, adminFeePct: 8.5, interestPct: 5, feeMode: 'deduct', security: '', ratesConfirmed: false };
    return { ...p, months: String(p.months), min: String(p.min), max: String(p.max), adminFeePct: String(p.adminFeePct), interestPct: String(p.interestPct) };
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const num = (k) => (v) => set(k)(v.replace(/[^0-9.]/g, ''));
  const used = existing && data.loans.some((l) => l.productId === existing.id);
  const save = () => {
    const p = {
      id: existing?.id || newId(),
      name: f.name.trim(),
      months: Math.max(1, Math.round(Number(f.months) || 1)),
      min: amountValue(f.min),
      max: amountValue(f.max),
      adminFeePct: Number(f.adminFeePct) || 0,
      interestPct: Number(f.interestPct) || 0,
      feeMode: f.feeMode,
      security: f.security.trim(),
      ratesConfirmed: !!f.ratesConfirmed,
    };
    if (!p.name) return toast('Give the product a name');
    if (p.max && p.min > p.max) return toast('The minimum is above the maximum');
    update((d) => {
      d.settings.products = existing ? d.settings.products.map((x) => (x.id === p.id ? p : x)) : [...d.settings.products, p];
    }, 'Product saved. New applications use the new terms.');
    close();
  };
  return (
    <>
      <Field label="Product name" value={f.name} onChangeText={set('name')} placeholder="e.g. Payday Loan" />
      <Grid2>
        <Field label="Term (months)" value={f.months} onChangeText={num('months')} keyboardType="numeric" />
        <Field label="Interest % per month (flat)" value={f.interestPct} onChangeText={num('interestPct')} keyboardType="numeric" />
      </Grid2>
      <Grid2>
        <AmountField label="Minimum (MWK)" value={f.min} onChangeText={set('min')} />
        <AmountField label="Maximum (MWK)" value={f.max} onChangeText={set('max')} />
      </Grid2>
      <Field label="Admin fee %" value={f.adminFeePct} onChangeText={num('adminFeePct')} keyboardType="numeric" />
      <View style={{ marginTop: 10 }}>
        <Segmented
          value={f.feeMode}
          onChange={set('feeMode')}
          options={[
            ['deduct', 'Fee deducted from payout'],
            ['add', 'Fee added to repayment'],
          ]}
        />
      </View>
      <Field label="Security / requirements" value={f.security} onChangeText={set('security')} multiline />
      <Pressable onPress={() => set('ratesConfirmed')(!f.ratesConfirmed)} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: !!f.ratesConfirmed }}>
        <Ionicons name={f.ratesConfirmed ? 'checkbox' : 'square-outline'} size={22} color={f.ratesConfirmed ? '#1d7a46' : '#888'} />
        <Body style={{ flex: 1 }}>Rates confirmed (these are the real rates)</Body>
      </Pressable>
      <Body muted small style={{ marginTop: 8 }}>Changes apply to new applications only. Existing loans keep the terms they were given.</Body>
      <Actions>
        <Button block title="Save product" style={{ flex: 1 }} onPress={save} />
      </Actions>
      {existing && !used && (
        <Button
          kind="ghost"
          title="Delete product"
          onPress={() => {
            update((d) => {
              d.settings.products = d.settings.products.filter((x) => x.id !== existing.id);
            }, 'Product deleted');
            close();
          }}
        />
      )}
    </>
  );
}

function StaffForm({ staffId, close }) {
  const { data, update, toast, staff: me } = useData();
  const existing = data.staff.find((s) => s.id === staffId);
  const [f, setF] = useState({ name: existing?.name || '', role: existing?.role || ROLES[0], pin: existing?.pin || '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => {
    if (!f.name.trim()) return toast('Enter the staff member’s name');
    if (!/^\d{4,6}$/.test(f.pin)) return toast('The PIN must be 4 to 6 digits');
    if (data.staff.some((s) => s.id !== staffId && s.name.toLowerCase() === f.name.trim().toLowerCase())) return toast('Someone already has that name');
    const admins = data.staff.filter((s) => s.role === 'Administrator' && s.id !== staffId).length;
    if (existing?.role === 'Administrator' && f.role !== 'Administrator' && !admins) return toast('Keep at least one administrator');
    const entry = { id: existing?.id || newId(), name: f.name.trim(), role: f.role, pin: f.pin };
    update((d) => {
      d.staff = existing ? d.staff.map((s) => (s.id === entry.id ? entry : s)) : [...d.staff, entry];
    }, 'Staff saved');
    close();
  };
  return (
    <>
      <Field label="Name" value={f.name} onChangeText={set('name')} autoFocus={!existing} />
      <Select label="Role" value={f.role} options={ROLES} onChange={set('role')} />
      <Body muted small style={{ marginTop: 6 }}>
        Loan officers register clients, take applications and record payments. Branch managers also approve, reject and reverse. Administrators also manage products, staff, write-offs and data.
      </Body>
      <Field label="PIN (4–6 digits)" value={f.pin} onChangeText={(v) => set('pin')(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" secureTextEntry />
      <Actions>
        <Button block title="Save" style={{ flex: 1 }} onPress={save} />
      </Actions>
      {existing && existing.id !== me?.id && (
        <Button
          kind="ghost"
          title="Remove staff member"
          onPress={() => {
            if (existing.role === 'Administrator' && data.staff.filter((s) => s.role === 'Administrator').length < 2) return toast('Keep at least one administrator');
            update((d) => {
              d.staff = d.staff.filter((s) => s.id !== existing.id);
            }, 'Staff member removed. Their past actions stay in the log.');
            close();
          }}
        />
      )}
    </>
  );
}

function ConfirmForm({ message, action, close }) {
  const { today, replace, signOut } = useData();
  return (
    <>
      <Body>{message}</Body>
      <Actions>
        <Button kind="ghost" title="Cancel" style={{ flex: 1 }} onPress={close} />
        <Button
          kind="danger"
          title="Yes, continue"
          style={{ flex: 1 }}
          onPress={() => {
            if (action === 'demo') replace(demoData(today), 'Demo loan book loaded. Sign in again.');
            if (action === 'reset') replace(emptyData(), 'All data erased');
            close();
            signOut();
          }}
        />
      </Actions>
    </>
  );
}

const FORMS = {
  client: [ClientForm, (p) => (p.clientId ? 'Edit client' : 'Register a client')],
  loan: [LoanForm, () => 'New loan application'],
  calculator: [CalculatorForm, () => 'Loan calculator'],
  decide: [DecideForm, (p) => (p.decision === 'approve' ? 'Approve loan' : 'Reject loan')],
  disburse: [DisburseForm, () => 'Pay out loan'],
  repay: [RepayForm, () => 'Record a payment'],
  receipt: [ReceiptForm, () => 'Payment receipt'],
  reverse: [ReasonForm, () => 'Reverse payment'],
  writeoff: [WriteOffForm, () => 'Write off loan'],
  settings: [SettingsForm, () => 'Settings'],
  product: [ProductForm, (p) => (p.productId ? 'Edit product' : 'New product')],
  staff: [StaffForm, (p) => (p.staffId ? 'Edit staff member' : 'Add staff member')],
  confirm: [ConfirmForm, (p) => p.title || 'Are you sure?'],
};

export function SheetHost() {
  const { sheet, closeSheet } = useData();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  // Keep the last form mounted while the sheet slides away.
  const [shown, setShown] = useState(sheet);
  if (sheet && sheet !== shown) setShown(sheet);
  const entry = shown && FORMS[shown.name];
  const Form = entry?.[0];

  return (
    <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={closeSheet}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: t.card, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.head}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', flex: 1 }}>{entry ? entry[1](shown.props) : ''}</Text>
            <Pressable onPress={closeSheet} hitSlop={12} accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={t.muted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
            {Form ? <Form key={JSON.stringify(shown)} {...shown.props} close={closeSheet} /> : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
    maxHeight: '92%',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  picked: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 12 },
  receipt: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 4 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
});
