import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DataProvider, useData } from '../data';
import { SheetHost } from '../components/forms';
import { BRAND } from '../theme';

function Toast() {
  const { toastMessage } = useData();
  if (!toastMessage) return null;
  return (
    <View pointerEvents="none" style={styles.toastWrap}>
      <Text style={styles.toast}>{toastMessage}</Text>
    </View>
  );
}

function Root() {
  const { loaded, staff } = useData();
  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: BRAND }}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }
  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: BRAND },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '800' },
        }}
      >
        {/* Every screen needs a signed-in staff member, so each action is logged against a name. */}
        <Stack.Protected guard={!!staff}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="loan/[id]" options={{ title: 'Loan' }} />
          <Stack.Screen name="client/[id]" options={{ title: 'Client' }} />
        </Stack.Protected>
        <Stack.Protected guard={!staff}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
      <SheetHost />
      <Toast />
      <StatusBar style="light" />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <DataProvider>
        <Root />
      </DataProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 16, right: 16, bottom: 100, alignItems: 'center' },
  toast: {
    backgroundColor: '#222',
    color: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    overflow: 'hidden',
    fontSize: 14,
    maxWidth: 520,
    textAlign: 'center',
  },
});
