import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { formatKwacha as K, lateInstalments, loanState, shortDate } from '../../logic';
import { useData } from '../../data';
import { call, whatsapp } from '../../contact';
import { LoanRow } from '../../components/rows';
import { Actions, Body, Button, Card, Empty, Facts, H2, Screen, Section, Tiles } from '../../components/ui';

export default function ClientScreen() {
  const { id } = useLocalSearchParams();
  const { data, today, openSheet } = useData();
  const client = data.clients.find((c) => c.id === id);
  if (!client) {
    return (
      <Screen>
        <Empty>This client no longer exists.</Empty>
      </Screen>
    );
  }
  const loans = data.loans
    .filter((l) => l.clientId === id)
    .sort((a, b) => (b.appliedOn || '').localeCompare(a.appliedOn || ''));
  const states = loans.map((l) => loanState(l, today));
  const running = states.filter((s) => s.status === 'active' || s.status === 'overdue');
  const repaidLoans = states.filter((s) => s.status === 'closed').length;
  const everLate = loans.some((l) => lateInstalments(l, today) > 0);

  return (
    <Screen fab={{ label: 'New loan for this client', onPress: () => openSheet('loan', { clientId: id }) }}>
      <Stack.Screen options={{ title: client.name }} />
      <Card>
        <H2>{client.name}</H2>
        <Body muted small>{`Client since ${shortDate(client.createdOn)} · registered by ${client.createdBy || '—'}`}</Body>
        <Actions>
          {client.phone ? <Button small kind="secondary" icon="call-outline" title={client.phone} onPress={() => call(client.phone)} /> : null}
          {client.phone ? <Button small kind="secondary" icon="logo-whatsapp" title="WhatsApp" onPress={() => whatsapp(client.phone, `Dear ${client.name.split(' ')[0]}, `)} /> : null}
          <Button small kind="ghost" icon="create-outline" title="Edit" onPress={() => openSheet('client', { clientId: id })} />
        </Actions>
      </Card>

      <Tiles
        items={[
          { label: 'Owes now', value: K(running.reduce((a, s) => a + s.outstanding, 0)), tone: running.some((s) => s.status === 'overdue') ? 'danger' : undefined },
          { label: 'Loans repaid', value: String(repaidLoans), tone: repaidLoans ? 'ok' : undefined },
          { label: 'Track record', value: !loans.length ? 'New' : everLate ? 'Has paid late' : 'Always on time', tone: everLate ? 'warn' : 'ok' },
        ]}
      />

      <Section>Details</Section>
      <Card>
        <Facts
          items={[
            ['National ID', client.nationalId || 'Not recorded'],
            ['Branch', client.branch],
            ['Employment', client.employmentType],
            ['Employer / business', client.employer],
            ['Net monthly pay', client.netPay ? K(client.netPay) : 'Not recorded'],
            ['Gender', client.gender],
            ['Address', client.address],
            ['Next of kin', [client.nextOfKin, client.nextOfKinPhone].filter(Boolean).join(' · ')],
          ]}
        />
        {client.notes ? <Body muted small style={{ marginTop: 6 }}>{client.notes}</Body> : null}
      </Card>

      <Section>{`Loans (${loans.length})`}</Section>
      <Card>
        {loans.length ? loans.map((l, i) => <LoanRow key={l.id} loan={l} showClient={false} last={i === loans.length - 1} />) : <Empty>No loans yet. Tap + to start an application.</Empty>}
      </Card>
      <View style={{ height: 10 }} />
    </Screen>
  );
}
