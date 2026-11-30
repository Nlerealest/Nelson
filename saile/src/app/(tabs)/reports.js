import { useState } from 'react';
import { View } from 'react-native';
import {
  PAR_BUCKETS,
  addMonths,
  formatKwacha as K,
  loanBookCSV,
  monthLabel,
  monthOf,
  monthReport,
  pct,
  portfolio,
  repaymentsCSV,
} from '../../logic';
import { useData } from '../../data';
import { exportCSV } from '../../files';
import { BranchFilter } from '../../components/rows';
import { Actions, Bar, Body, Button, Card, Empty, H2, Row, Screen, Section, Tiles } from '../../components/ui';

function Breakdown({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <>
      <Section>{title}</Section>
      <Card>
        {rows.length ? (
          rows.map((r) => (
            <View key={r.name} style={{ paddingVertical: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Body>{`${r.name} (${r.count})`}</Body>
                <Body bold>{K(r.amount)}</Body>
              </View>
              <Bar fraction={r.amount / max} />
            </View>
          ))
        ) : (
          <Empty>Nothing this month.</Empty>
        )}
      </Card>
    </>
  );
}

export default function Reports() {
  const { data, today } = useData();
  const [month, setMonth] = useState(monthOf(today));
  const [branch, setBranch] = useState(null);
  const r = monthReport(data, month, today, branch);
  const p = portfolio(data, today, branch);
  const isCurrent = month === monthOf(today);

  return (
    <Screen>
      <BranchFilter value={branch} onChange={setBranch} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Button small kind="secondary" icon="chevron-back" title="" onPress={() => setMonth(addMonths(month, -1))} />
        <H2>{monthLabel(month)}</H2>
        <Button small kind="secondary" icon="chevron-forward" title="" disabled={isCurrent} onPress={() => setMonth(addMonths(month, 1))} />
      </View>

      <Tiles
        items={[
          { label: 'Paid out', value: K(r.disbursedAmount), sub: `${r.disbursedCount} loans` },
          { label: 'Collected', value: K(r.collected), tone: 'ok' },
          { label: 'Fees earned', value: K(r.feesEarned) },
          {
            label: 'Collection rate',
            value: r.collectionRate == null ? '–' : pct(r.collectionRate, 0),
            tone: r.collectionRate == null ? undefined : r.collectionRate >= 0.95 ? 'ok' : r.collectionRate >= 0.8 ? 'warn' : 'danger',
            sub: r.dueInMonth ? `of ${K(r.dueInMonth)} due${isCurrent ? ' so far' : ''}` : 'nothing due',
          },
        ]}
      />
      <Card>
        <Row title="Applications received" right={<Body bold>{r.applications}</Body>} />
        <Row title="Approved or paid out" right={<Body bold>{r.approved}</Body>} />
        <Row title="Rejected" right={<Body bold>{r.rejected}</Body>} last />
      </Card>

      <Breakdown title="Paid out by product" rows={r.byProduct} />
      {!branch && <Breakdown title="Paid out by branch" rows={r.byBranch} />}
      <Breakdown title="Paid out by loan officer" rows={r.byOfficer} />
      <Breakdown title="Collected by payment method" rows={r.byMethod} />

      <Section>Portfolio at risk (today)</Section>
      <Card>
        {PAR_BUCKETS.map((b, i) => {
          const v = p.buckets[b];
          const share = p.outstandingPrincipal ? v.amount / p.outstandingPrincipal : 0;
          return (
            <View key={b} style={{ paddingVertical: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Body>{`${b} (${v.count})`}</Body>
                <Body bold>{`${K(v.amount)} · ${pct(share, 0)}`}</Body>
              </View>
              <Bar fraction={share} tone={i === 0 ? undefined : i === 1 ? 'warn' : 'danger'} />
            </View>
          );
        })}
        <Body muted small style={{ marginTop: 6 }}>
          {`Outstanding principal by days overdue. PAR30 is ${pct(p.par30)}; microfinance lenders usually aim to stay under 5%.`}
        </Body>
      </Card>

      <Section>Export for Excel</Section>
      <Actions>
        <Button kind="secondary" icon="download-outline" title="Loan book (CSV)" style={{ flex: 1 }} onPress={() => exportCSV(`loan-book-${today}.csv`, loanBookCSV(data, today))} />
        <Button kind="secondary" icon="download-outline" title="Payments (CSV)" style={{ flex: 1 }} onPress={() => exportCSV(`payments-${today}.csv`, repaymentsCSV(data))} />
      </Actions>
    </Screen>
  );
}
