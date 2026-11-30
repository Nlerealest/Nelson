import { View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { STATUS_LABEL, formatKwacha as K, affordability, loanState, otherInstalments, pct, quote, reminderText, shortDate, statementText } from '../../logic';
import { canAdmin, canApprove } from '../../actions';
import { useData } from '../../data';
import { call, shareText, sms, whatsapp } from '../../contact';
import { useTheme } from '../../theme';
import { StatusChip } from '../../components/rows';
import { Actions, Alert, Amount, Bar, Body, Button, Card, Empty, Facts, H2, Row, Screen, Section } from '../../components/ui';

export default function LoanScreen() {
  const { id } = useLocalSearchParams();
  const { data, today, staff, openSheet } = useData();
  const t = useTheme();
  const loan = data.loans.find((l) => l.id === id);
  if (!loan) {
    return (
      <Screen>
        <Empty>This loan no longer exists.</Empty>
      </Screen>
    );
  }
  const client = data.clients.find((c) => c.id === loan.clientId);
  const st = loanState(loan, today);
  const booked = ['active', 'overdue', 'closed', 'written_off'].includes(st.status);
  const preview = !booked ? quote(loan, loan.principal, today) : null;
  const others = otherInstalments(data, loan.clientId, today, loan.id);
  const a = affordability(client?.netPay, loan.instalment, others, data.settings.maxInstalmentPct);
  const msg = reminderText(loan, client, st, data.settings, today);

  return (
    <Screen>
      <Stack.Screen options={{ title: loan.number }} />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <H2 onPress={() => client && router.push(`/client/${client.id}`)}>{client?.name || 'Unknown client'}</H2>
            <Body muted small>{`${loan.productName} · ${loan.branch} branch`}</Body>
            <View style={{ marginTop: 6 }}>
              <StatusChip status={st.status} daysOverdue={st.daysOverdue} />
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Amount value={booked ? st.outstanding : loan.principal} size={22} tone={st.status === 'overdue' ? 'danger' : undefined} />
            <Body muted small>{booked ? 'balance' : 'requested'}</Body>
          </View>
        </View>
        {booked && <Bar fraction={loan.totalRepayable ? st.repaid / loan.totalRepayable : 0} tone={st.status === 'overdue' ? 'danger' : undefined} />}
        {booked && <Body muted small>{`${K(st.repaid)} repaid of ${K(loan.totalRepayable)}`}</Body>}
      </Card>

      {st.status === 'overdue' && (
        <Alert level="danger">{`${K(st.arrears)} is ${st.daysOverdue} days overdue. Contact the client today.`}</Alert>
      )}
      {st.status === 'rejected' && <Alert level="danger">{`Rejected by ${loan.decidedBy} on ${shortDate(loan.decidedOn)}: ${loan.decisionNote}`}</Alert>}
      {st.status === 'written_off' && (
        <Alert level="warning">{`Written off by ${loan.writtenOffBy} on ${shortDate(loan.writtenOffOn)} (${K(loan.writeOffAmount)}): ${loan.writeOffReason}`}</Alert>
      )}
      {st.status === 'pending' && client && a.known && !a.ok && (
        <Alert level="warning">{`Affordability: instalments would take ${pct(a.ratio, 0)} of net pay, above the ${data.settings.maxInstalmentPct}% limit.`}</Alert>
      )}

      {/* What staff can do next depends on the stage and their role. */}
      <Actions style={{ marginTop: 0, marginBottom: 6 }}>
        {st.status === 'pending' && canApprove(staff) && (
          <>
            <Button kind="ok" icon="checkmark" title="Approve" style={{ flex: 1 }} onPress={() => openSheet('decide', { loanId: loan.id, decision: 'approve' })} />
            <Button kind="danger" icon="close" title="Reject" style={{ flex: 1 }} onPress={() => openSheet('decide', { loanId: loan.id, decision: 'reject' })} />
          </>
        )}
        {st.status === 'pending' && !canApprove(staff) && <Body muted small>Waiting for a branch manager to approve.</Body>}
        {st.status === 'approved' && (
          <>
            <Button icon="send-outline" title={`Pay out ${K(loan.netDisbursed)}`} style={{ flex: 1 }} onPress={() => openSheet('disburse', { loanId: loan.id })} />
            {canApprove(staff) && <Button kind="danger" title="Cancel" onPress={() => openSheet('decide', { loanId: loan.id, decision: 'reject' })} />}
          </>
        )}
        {(st.status === 'active' || st.status === 'overdue') && (
          <Button icon="cash-outline" title="Record payment" style={{ flex: 1 }} onPress={() => openSheet('repay', { loanId: loan.id })} />
        )}
      </Actions>
      {(st.status === 'active' || st.status === 'overdue') && client?.phone && (
        <Actions style={{ marginTop: 0 }}>
          <Button small kind="secondary" icon="call-outline" title="Call" onPress={() => call(client.phone)} />
          <Button small kind="secondary" icon="chatbox-outline" title="SMS reminder" onPress={() => sms(client.phone, msg)} />
          <Button small kind="secondary" icon="logo-whatsapp" title="WhatsApp" onPress={() => whatsapp(client.phone, msg)} />
          <Button small kind="secondary" icon="document-text-outline" title="Statement" onPress={() => shareText(statementText(loan, client, st, data.settings, today), 'Loan statement')} />
        </Actions>
      )}

      <Section>Terms</Section>
      <Card>
        <Facts
          items={[
            ['Amount', K(loan.principal)],
            ['Client receives', K(loan.netDisbursed)],
            [`Admin fee (${loan.adminFeePct}%)`, `${K(loan.adminFee)}${loan.feeMode === 'add' ? ' added' : ' deducted'}`],
            [`Interest (${loan.interestPct}%/mo flat)`, K(loan.interest)],
            ['Total to repay', K(loan.totalRepayable)],
            [loan.months === 1 ? 'Repayment' : `${loan.months} instalments of`, K(loan.instalment)],
            ['Purpose', loan.purpose],
            ['Security', loan.security],
            ['Guarantor', loan.guarantor],
          ]}
        />
      </Card>

      <Section>{booked ? 'Repayment schedule' : 'Schedule if paid out today'}</Section>
      <Card>
        {(booked ? st.rows : preview.schedule.map((r) => ({ ...r, paid: 0, remaining: r.amount }))).map((r, i, arr) => {
          const late = booked && r.remaining > 0 && r.dueDate < today;
          const label = !booked ? 'Planned' : r.remaining === 0 ? 'Paid' : r.paid > 0 ? `Part paid ${K(r.paid)}` : late ? 'Overdue' : 'Due';
          return (
            <Row
              key={r.n}
              title={`${r.n}. ${shortDate(r.dueDate, today)}`}
              meta={label}
              right={<Body bold color={late ? t.danger : r.remaining === 0 && booked ? t.ok : undefined}>{K(r.amount)}</Body>}
              last={i === arr.length - 1}
            />
          );
        })}
      </Card>

      {booked && (
        <>
          <Section>{`Payments (${(loan.repayments || []).length})`}</Section>
          <Card>
            {(loan.repayments || []).length ? (
              [...loan.repayments].reverse().map((r, i, arr) => (
                <Row
                  key={r.id}
                  title={`${K(r.amount)} · ${r.method}`}
                  meta={`${shortDate(r.date, today)} · ${r.receipt}${r.ref ? ` · ref ${r.ref}` : ''} · ${r.by}`}
                  right={<Body muted small>Receipt ›</Body>}
                  onPress={() => openSheet('receipt', { loanId: loan.id, repaymentId: r.id })}
                  last={i === arr.length - 1}
                />
              ))
            ) : (
              <Empty>No payments yet.</Empty>
            )}
          </Card>
        </>
      )}

      <Section>History</Section>
      <Card>
        <Facts
          items={[
            ['Applied', `${shortDate(loan.appliedOn, today)} · ${loan.appliedBy}`],
            ['Decision', loan.decidedOn ? `${STATUS_LABEL[loan.status === 'rejected' ? 'rejected' : 'approved'].split(' –')[0]} ${shortDate(loan.decidedOn, today)} · ${loan.decidedBy}` : ''],
            ['Paid out', loan.disbursedOn ? `${shortDate(loan.disbursedOn, today)} · ${loan.disburseMethod}${loan.disburseRef ? ` (${loan.disburseRef})` : ''}` : ''],
            ['Paid out by', loan.disbursedBy],
            ['Fully repaid', loan.closedOn ? shortDate(loan.closedOn, today) : ''],
            ['Approval note', loan.status !== 'rejected' ? loan.decisionNote : ''],
          ]}
        />
        {(loan.reversals || []).map((r) => (
          <Body key={r.id} muted small>{`Reversed ${r.receipt} (${K(r.amount)}) on ${shortDate(r.reversedOn)} by ${r.reversedBy}: ${r.reason}`}</Body>
        ))}
      </Card>

      {(st.status === 'active' || st.status === 'overdue') && canAdmin(staff) && (
        <Button kind="ghost" title="Write off this loan" onPress={() => openSheet('writeoff', { loanId: loan.id })} />
      )}
    </Screen>
  );
}
