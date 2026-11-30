// Staff choose their name and enter their PIN. Every action afterwards is
// recorded against them in the audit log.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useData } from '../data';
import { ACCENT, BRAND } from '../theme';

export default function SignIn() {
  const { data, signIn, toast } = useData();
  const [chosen, setChosen] = useState(null);
  const [pin, setPin] = useState('');
  const member = data.staff.find((s) => s.id === chosen);
  const onlyDefaultAdmin = data.staff.length === 1 && data.staff[0].pin === '1234';

  const tryPin = (value) => {
    setPin(value);
    if (member && value.length >= member.pin.length) {
      if (value === member.pin) {
        signIn(member.id);
      } else {
        toast('Wrong PIN');
        setPin('');
      }
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BRAND }}>
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <View style={styles.logo}>
          <Text style={styles.logoN}>N</Text>
          <View style={styles.coin} />
        </View>
        <Text style={styles.title}>Ngongole</Text>
        <Text style={styles.company}>{data.settings.company}</Text>
        <Text style={styles.sub}>{data.settings.branch} branch</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Who is working?</Text>
          {data.staff.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => {
                setChosen(s.id);
                setPin('');
              }}
              style={[styles.person, chosen === s.id && styles.personOn]}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen === s.id }}
            >
              <Ionicons name="person-circle-outline" size={26} color={chosen === s.id ? BRAND : '#5b6877'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{s.name}</Text>
                <Text style={styles.role}>{s.role}</Text>
              </View>
              {chosen === s.id && <Ionicons name="checkmark-circle" size={22} color={BRAND} />}
            </Pressable>
          ))}

          {member && (
            <>
              <Text style={[styles.label, { marginTop: 16 }]}>PIN for {member.name}</Text>
              <TextInput
                value={pin}
                onChangeText={(v) => tryPin(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                secureTextEntry
                autoFocus
                maxLength={6}
                style={styles.pin}
                placeholder="••••"
                placeholderTextColor="#9aa6b2"
                accessibilityLabel="PIN"
              />
            </>
          )}
          {onlyDefaultAdmin && (
            <Text style={styles.hint}>
              First time? Sign in as Administrator with PIN 1234, then add your staff and change the PIN in Settings. To explore,
              load the demo loan book from Settings.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, alignItems: 'center', paddingTop: 40 },
  logo: { width: 72, height: 72, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  logoN: { color: '#fff', fontSize: 44, fontWeight: '900' },
  coin: { position: 'absolute', top: 10, right: 10, width: 14, height: 14, borderRadius: 7, backgroundColor: ACCENT },
  title: { color: '#fff', fontSize: 28, fontWeight: '900', marginTop: 12 },
  company: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 4, textAlign: 'center' },
  sub: { color: 'rgba(255,255,255,0.75)', fontSize: 14, marginTop: 2 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginTop: 24, width: '100%', maxWidth: 420 },
  label: { color: '#5b6877', fontSize: 13, fontWeight: '700', marginBottom: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#e3e8ee', marginBottom: 6 },
  personOn: { borderColor: BRAND, backgroundColor: '#e4eef7' },
  name: { color: '#16202b', fontWeight: '700', fontSize: 15 },
  role: { color: '#5b6877', fontSize: 12 },
  pin: { borderWidth: 1, borderColor: '#cfd8e2', borderRadius: 10, minHeight: 52, fontSize: 24, letterSpacing: 10, textAlign: 'center', color: '#16202b' },
  hint: { color: '#5b6877', fontSize: 13, lineHeight: 19, marginTop: 14 },
});
