import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SalonProvider } from '@/state/SalonProvider';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <SalonProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="services" />
        <Stack.Screen name="reports" />
        <Stack.Screen name="settings" />
      </Stack>
    </SalonProvider>
  );
}

