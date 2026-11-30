import { useState } from 'react';
import { loanState } from '../../logic';
import { useData } from '../../data';
import { LoanRow } from '../../components/rows';
import { Body, Card, Empty, Field, FilterChips, Screen } from '../../components/ui';

const FILTERS = [
  ['running', 'Running'],
  ['overdue', 'In arrears'],
  ['pending', 'Awaiting approval'],
  ['approved', 'To pay out'],
  ['closed', 'Repaid'],
  ['rejected', 'Rejected'],
  ['written_off', 'Written off'],
  ['all', 'All'],
];

export default function Loans() {
  const { data, today, openSheet } = useData();
  const [filter, setFilter] = useState('running');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = data.loans
    .map((loan) => ({ loan, st: loanState(loan, today), client: data.clients.find((c) => c.id === loan.clientId) }))
    .filter(({ st }) => {
      if (filter === 'all') return true;
      if (filter === 'running') return st.status === 'active' || st.status === 'overdue';
      return st.status === filter;
    })
    .filter(({ loan, client }) => !needle || [loan.number, client?.name, client?.phone].some((v) => (v || '').toLowerCase().includes(needle)))
    .sort((a, b) => b.st.daysOverdue - a.st.daysOverdue || (b.loan.appliedOn || '').localeCompare(a.loan.appliedOn || ''));

  return (
    <Screen fab={{ label: 'New loan application', onPress: () => openSheet('loan') }}>
      <FilterChips options={FILTERS} value={filter} onChange={setFilter} />
      <Field value={q} onChangeText={setQ} placeholder="Search loan number, client or phone" style={{ marginBottom: 10 }} />
      <Body muted small style={{ marginBottom: 8 }}>{`${rows.length} loan${rows.length === 1 ? '' : 's'}`}</Body>
      <Card>
        {rows.length ? rows.map(({ loan }, i) => <LoanRow key={loan.id} loan={loan} last={i === rows.length - 1} />) : <Empty>No loans here.</Empty>}
      </Card>
    </Screen>
  );
}
