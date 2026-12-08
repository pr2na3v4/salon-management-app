import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { SalonProvider, useSalon } from '@/state/SalonProvider';
import { colors } from '@/theme';
import { refreshSalonReminders } from '@/services/notifications';

function NotificationNavigation() {
  const router = useRouter();
  const { data, isReady } = useSalon();
  useEffect(() => {
    const openRoute = (response: Notifications.NotificationResponse) => {
      const destination = response.notification.request.content.data?.destination;
      if (destination === '/(tabs)/balances') router.push('/(tabs)/balances');
      else if (destination === '/(tabs)/expenses') router.push('/(tabs)/expenses');
      else if (destination === '/(tabs)/index') router.push('/(tabs)');
      else if (destination === '/reports') router.push('/reports');
      else if (destination === '/settings') router.push('/settings');
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(openRoute);
    Notifications.getLastNotificationResponseAsync().then(async (response) => {
      if (response) {
        openRoute(response);
        await Notifications.clearLastNotificationResponseAsync();
      }
    }).catch(() => undefined);
    return () => subscription.remove();
  }, [router]);
  useEffect(() => {
    if (!isReady) return;
    void refreshSalonReminders(data).catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshSalonReminders(data).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [data, isReady]);
  return null;
}

export default function RootLayout() {
  return (
    <SalonProvider>
      <NotificationNavigation />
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

