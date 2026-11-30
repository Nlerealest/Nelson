import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { formatKwacha as K, collections, pct, portfolio, shortDate } from '../../logic';
import { canApprove } from '../../actions';
import { useData } from '../../data';
import { BranchFilter, LoanRow } from '../../components/rows';
import { Actions, Alert, Body, Button, Card, Empty, Row, Screen, Section, Tiles } from '../../components/ui';

export default function Dashboard() {
  const { data, today, staff, openSheet } = useData();
  const [branch, setBranch] = useState(null);
  const p = portfolio(data, today, branch);
  const c = collections(data, today, 7, branch);
  const pending = data.loans.filter((l) => l.status === 'pending' && (!branch || l.branch === branch));
  const approved = data.loans.filter((l) => l.status === 'approved' && (!branch || l.branch === branch));
  const unconfirmed = data.settings.products.some((x) => !x.ratesConfirmed);
  const empty = !data.clients.length;

  return (
    <Screen fab={{ label: 'New loan application', icon: 'add', onPress: () => openSheet('loan') }}>
      <Body muted small style={{ marginBottom: 8 }}>
        {`Hello ${staff?.name.split(' ')[0]} · ${shortDate(today)} · ${staff?.role}`}
      </Body>
      <BranchFilter value={branch} onChange={setBranch} />

      <Card hero>
        <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>Loan book outstanding</Text>
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 2 }}>{K(p.outstanding)}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 4 }}>
          {`${p.activeCount} running loan${p.activeCount === 1 ? '' : 's'} · ${K(p.outstandingPrincipal)} principal · ${K(p.arrears)} in arrears`}
        </Text>
      </Card>

      <Tiles
        items={[
          { label: 'Collected today', value: K(p.collectedToday), tone: 'ok' },
          { label: 'Collected this month', value: K(p.collectedMonth), tone: 'ok' },
          { label: 'Paid out this month', value: K(p.disbursedMonth) },
          {
            label: 'Portfolio at risk >30 days',
            value: pct(p.par30),
            tone: p.par30 > 0.1 ? 'danger' : p.par30 > 0.05 ? 'warn' : 'ok',
            sub: 'Target: under 5%',
            onPress: () => router.push('/reports'),
          },
        ]}
      />

      {empty && (
        <Alert level="tip">
          <Body bold>Welcome to Ngongole</Body>
          <Body small>
            Register your first client, or open Settings (top right) and load the demo loan book to see the system with sample data.
          </Body>
        </Alert>
      )}
      {unconfirmed && staff?.role === 'Administrator' && (
        <Alert level="warning">Interest rates are placeholders. Set your real rates in Settings → Loan products.</Alert>
      )}

      {canApprove(staff) && pending.length > 0 && (
        <>
          <Section>{`Waiting for your approval (${pending.length})`}</Section>
          <Card>
            {pending.map((l, i) => (
              <LoanRow key={l.id} loan={l} last={i === pending.length - 1} />
            ))}
          </Card>
        </>
      )}
      {approved.length > 0 && (
        <>
          <Section>{`Approved – ready to pay out (${approved.length})`}</Section>
          <Card>
            {approved.map((l, i) => (
              <LoanRow key={l.id} loan={l} last={i === approved.length - 1} />
            ))}
          </Card>
        </>
      )}

      <Section>Collections</Section>
      <Card>
        <Row
          title={`${c.overdue.length} in arrears`}
          meta={`${K(c.overdue.reduce((a, x) => a + x.st.arrears, 0))} overdue`}
          right={<Body color="#c62828" bold>Chase</Body>}
          onPress={() => router.push('/collections')}
        />
        <Row
          title={`${c.today.length} due today`}
          meta={K(c.today.reduce((a, x) => a + x.st.nextDue.amount, 0))}
          onPress={() => router.push('/collections')}
        />
        <Row
          title={`${c.upcoming.length} due in the next 7 days`}
          meta={K(c.upcoming.reduce((a, x) => a + x.st.nextDue.amount, 0))}
          onPress={() => router.push('/collections')}
          last
        />
      </Card>

      <Actions>
        <Button icon="person-add-outline" title="New client" style={{ flex: 1 }} onPress={() => openSheet('client')} />
        <Button kind="secondary" icon="calculator-outline" title="Calculator" style={{ flex: 1 }} onPress={() => openSheet('calculator')} />
      </Actions>

      <Section>Recent activity</Section>
      <Card>
        {data.log.length ? (
          data.log.slice(0, 8).map((e, i, arr) => (
            <View key={e.id}>
              <Row
                title={e.text}
                meta={`${e.by} · ${shortDate(e.at, today)}`}
                onPress={e.ref?.loanId ? () => router.push(`/loan/${e.ref.loanId}`) : e.ref?.clientId ? () => router.push(`/client/${e.ref.clientId}`) : undefined}
                last={i === arr.length - 1}
              />
            </View>
          ))
        ) : (
          <Empty>Nothing yet. Every action staff take appears here with their name.</Empty>
        )}
      </Card>
    </Screen>
  );
}
