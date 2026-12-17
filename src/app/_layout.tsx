import { Stack, usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Keyboard, Platform } from 'react-native';
import { NavigationBar } from 'expo-navigation-bar';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { SalonProvider, useSalon } from '@/state/SalonProvider';
import { colors } from '@/theme';
import { refreshSalonReminders } from '@/services/notifications';
import { AppUpdatePrompt } from '@/components/AppUpdatePrompt';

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

function SystemNavigationBarAutoHide() {
  const pathname = usePathname();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const clearHideTimer = () => {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = undefined;
    };
    const hideSoon = () => {
      clearHideTimer();
      hideTimer = setTimeout(() => NavigationBar.setHidden(true), 1500);
    };

    NavigationBar.setHidden(false);
    hideSoon();
    const keyboardShown = Keyboard.addListener('keyboardDidShow', () => {
      clearHideTimer();
      NavigationBar.setHidden(false);
    });
    const keyboardHidden = Keyboard.addListener('keyboardDidHide', hideSoon);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        NavigationBar.setHidden(false);
        hideSoon();
      } else {
        clearHideTimer();
      }
    });
    return () => {
      clearHideTimer();
      keyboardShown.remove();
      keyboardHidden.remove();
      appState.remove();
    };
  }, [pathname]);
  return null;
}

export default function RootLayout() {
  return (
    <SalonProvider>
      <NotificationNavigation />
      <AppUpdatePrompt />
      <SystemNavigationBarAutoHide />
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="services" />
        <Stack.Screen name="reports" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="customers" />
        <Stack.Screen name="customer/[id]" />
      </Stack>
    </SalonProvider>
  );
}

