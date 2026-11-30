import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { formatKwacha as K, loanState } from '../../logic';
import { useData } from '../../data';
import { Body, Card, Chip, Empty, Field, Row, Screen } from '../../components/ui';

export default function Clients() {
  const { data, today, openSheet } = useData();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = data.clients
    .filter((c) => !needle || [c.name, c.phone, c.nationalId, c.employer].some((v) => (v || '').toLowerCase().includes(needle)))
    .map((c) => {
      const loans = data.loans.filter((l) => l.clientId === c.id).map((l) => loanState(l, today));
      const running = loans.filter((s) => s.status === 'active' || s.status === 'overdue');
      return {
        c,
        balance: running.reduce((a, s) => a + s.outstanding, 0),
        late: running.some((s) => s.status === 'overdue'),
        count: running.length,
      };
    })
    .sort((a, b) => a.c.name.localeCompare(b.c.name));

  return (
    <Screen fab={{ label: 'Register a client', icon: 'person-add', onPress: () => openSheet('client') }}>
      <Field value={q} onChangeText={setQ} placeholder="Search name, phone, National ID or employer" style={{ marginBottom: 10 }} />
      <Body muted small style={{ marginBottom: 8 }}>
        {`${list.length} client${list.length === 1 ? '' : 's'}`}
      </Body>
      <Card>
        {list.length ? (
          list.map(({ c, balance, late, count }, i) => (
            <Row
              key={c.id}
              title={c.name}
              meta={`${c.phone} · ${c.employer || c.employmentType} · ${c.branch}`}
              right={
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  {count ? <Body bold>{K(balance)}</Body> : <Body muted small>No running loan</Body>}
                  {late && <Chip label="In arrears" tone="overdue" />}
                </View>
              }
              onPress={() => router.push(`/client/${c.id}`)}
              last={i === list.length - 1}
            />
          ))
        ) : (
          <Empty>{needle ? 'No client matches that search.' : 'No clients yet. Tap + to register the first one.'}</Empty>
        )}
      </Card>
    </Screen>
  );
}
