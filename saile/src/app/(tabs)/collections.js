import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { formatKwacha as K, collections, reminderText, shortDate } from '../../logic';
import { useData } from '../../data';
import { call, sms, whatsapp } from '../../contact';
import { BranchFilter } from '../../components/rows';
import { Actions, Amount, Body, Button, Card, Empty, H2, Screen, Section, Tiles } from '../../components/ui';

function Item({ item, tone }) {
  const { data, today, openSheet } = useData();
  const { loan, client, st } = item;
  const msg = reminderText(loan, client, st, data.settings, today);
  const amount = st.arrears > 0 ? st.arrears : st.nextDue?.amount;
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <H2 onPress={() => router.push(`/loan/${loan.id}`)}>{client?.name}</H2>
          <Body muted small>
            {`${loan.number} · ${loan.productName} · ${client?.phone || 'no phone'}`}
          </Body>
          <Body small color={tone === 'danger' ? '#c62828' : undefined} style={{ marginTop: 2 }}>
            {st.daysOverdue > 0 ? `${st.daysOverdue} days overdue` : `Due ${shortDate(st.nextDue.date, today)}`}
            {client?.employer ? ` · ${client.employer}` : ''}
          </Body>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Amount value={amount} tone={tone} size={17} />
          <Body muted small>{`of ${K(st.outstanding)}`}</Body>
        </View>
      </View>
      <Actions>
        <Button small icon="cash-outline" title="Payment" onPress={() => openSheet('repay', { loanId: loan.id })} />
        {client?.phone ? (
          <>
            <Button small kind="secondary" icon="call-outline" title="Call" onPress={() => call(client.phone)} />
            <Button small kind="secondary" icon="chatbox-outline" title="SMS" onPress={() => sms(client.phone, msg)} />
            <Button small kind="secondary" icon="logo-whatsapp" title="WhatsApp" onPress={() => whatsapp(client.phone, msg)} />
          </>
        ) : null}
      </Actions>
    </Card>
  );
}

export default function Collections() {
  const { data, today } = useData();
  const [branch, setBranch] = useState(null);
  const c = collections(data, today, 7, branch);
  const total = (list, f) => list.reduce((a, x) => a + f(x), 0);
  return (
    <Screen>
      <BranchFilter value={branch} onChange={setBranch} />
      <Tiles
        items={[
          { label: 'In arrears', value: K(total(c.overdue, (x) => x.st.arrears)), tone: c.overdue.length ? 'danger' : undefined, sub: `${c.overdue.length} loans` },
          { label: 'Due today', value: K(total(c.today, (x) => x.st.nextDue.amount)), sub: `${c.today.length} loans` },
          { label: 'Next 7 days', value: K(total(c.upcoming, (x) => x.st.nextDue.amount)), sub: `${c.upcoming.length} loans` },
        ]}
      />
      <Body muted small>
        SMS and WhatsApp open on this phone with a reminder already written, including how to pay. Nothing is sent until you press send.
      </Body>
      <Section>{`In arrears · longest first (${c.overdue.length})`}</Section>
      {c.overdue.length ? c.overdue.map((x) => <Item key={x.loan.id} item={x} tone="danger" />) : <Card><Empty>No loans in arrears. Well done.</Empty></Card>}
      <Section>{`Due today (${c.today.length})`}</Section>
      {c.today.length ? c.today.map((x) => <Item key={x.loan.id} item={x} />) : <Card><Empty>Nothing due today.</Empty></Card>}
      <Section>{`Due in the next 7 days (${c.upcoming.length})`}</Section>
      {c.upcoming.length ? c.upcoming.map((x) => <Item key={x.loan.id} item={x} />) : <Card><Empty>Nothing due this week.</Empty></Card>}
    </Screen>
  );
}
