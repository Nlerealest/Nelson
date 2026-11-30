// List rows shared by several screens.

import { View } from 'react-native';
import { router } from 'expo-router';
import { STATUS_LABEL, formatKwacha as K, loanState, shortDate } from '../logic';
import { useData } from '../data';
import { Amount, Body, Chip, FilterChips, Row } from './ui';

export function StatusChip({ status, daysOverdue }) {
  const label = status === 'overdue' ? `${daysOverdue} day${daysOverdue === 1 ? '' : 's'} late` : STATUS_LABEL[status] || status;
  return <Chip label={label} tone={status} />;
}

export function LoanRow({ loan, showClient = true, last }) {
  const { data, today } = useData();
  const st = loanState(loan, today);
  const client = data.clients.find((c) => c.id === loan.clientId);
  let detail = `${loan.productName} · applied ${shortDate(loan.appliedOn, today)}`;
  if (st.status === 'active' && st.nextDue) detail = `${loan.productName} · next ${K(st.nextDue.amount)} ${shortDate(st.nextDue.date, today)}`;
  if (st.status === 'overdue') detail = `${loan.productName} · ${K(st.arrears)} in arrears`;
  if (st.status === 'closed') detail = `${loan.productName} · repaid ${shortDate(loan.closedOn, today)}`;
  return (
    <Row
      title={showClient ? client?.name || 'Unknown client' : loan.number}
      meta={
        <View style={{ marginTop: 3, gap: 4 }}>
          <Body muted small>
            {showClient ? `${loan.number} · ` : ''}
            {detail}
          </Body>
          <StatusChip status={st.status} daysOverdue={st.daysOverdue} />
        </View>
      }
      right={
        <View style={{ alignItems: 'flex-end' }}>
          <Amount value={['active', 'overdue'].includes(st.status) ? st.outstanding : loan.principal} />
          <Body muted small>{['active', 'overdue'].includes(st.status) ? 'balance' : 'amount'}</Body>
        </View>
      }
      onPress={() => router.push(`/loan/${loan.id}`)}
      last={last}
    />
  );
}

export function BranchFilter({ value, onChange }) {
  const { data } = useData();
  if (data.settings.branches.length < 2) return null;
  return <FilterChips value={value || ''} onChange={(v) => onChange(v || null)} options={[['', 'All branches'], ...data.settings.branches.map((b) => [b, b])]} />;
}
