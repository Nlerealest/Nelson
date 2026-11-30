import { Pressable } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useData } from '../../data';
import { BRAND, useTheme } from '../../theme';

const TABS = [
  ['index', 'Dashboard', 'grid'],
  ['clients', 'Clients', 'people'],
  ['loans', 'Loans', 'document-text'],
  ['collections', 'Collect', 'cash'],
  ['reports', 'Reports', 'bar-chart'],
];

function HeaderButtons() {
  const { openSheet } = useData();
  return (
    <>
      <Pressable onPress={() => openSheet('calculator')} hitSlop={10} style={{ marginRight: 18 }} accessibilityLabel="Loan calculator">
        <Ionicons name="calculator-outline" size={22} color="#fff" />
      </Pressable>
      <Pressable onPress={() => openSheet('settings')} hitSlop={10} style={{ marginRight: 16 }} accessibilityLabel="Settings">
        <Ionicons name="settings-outline" size={22} color="#fff" />
      </Pressable>
    </>
  );
}

export default function TabsLayout() {
  const t = useTheme();
  const { data } = useData();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: BRAND },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '800' },
        headerRight: () => <HeaderButtons />,
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line },
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      {TABS.map(([name, title, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            headerTitle: name === 'index' ? data.settings.company : title,
            tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? icon : `${icon}-outline`} size={size - 2} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
