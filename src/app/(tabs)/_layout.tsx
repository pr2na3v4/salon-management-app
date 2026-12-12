import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/theme';

const symbols: Record<string, string> = { index: '⌂', work: '✂', expenses: '↗', balances: '₹', more: '•••' };

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      tabBarHideOnKeyboard: true,
      tabBarStyle: {
        height: 68 + Math.max(insets.bottom, spacing.xs),
        paddingTop: spacing.xs,
        paddingBottom: Math.max(insets.bottom, spacing.xs),
        paddingHorizontal: spacing.sm,
        backgroundColor: colors.surface,
        borderTopWidth: 0,
        elevation: 12,
        shadowColor: colors.shadow,
        shadowOpacity: 0.08,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: -4 },
      },
      tabBarLabelStyle: { fontSize: 10, fontWeight: '700', marginTop: 0 },
      tabBarItemStyle: { paddingTop: spacing.xs },
      tabBarIcon: ({ color, focused }) => (
        <View style={[styles.iconCircle, focused && styles.iconCircleActive]}>
          <Text style={{ color, fontSize: 18, fontWeight: '700', lineHeight: 22 }}>{symbols[route.name] ?? '•'}</Text>
        </View>
      ),
    })}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="work" options={{ title: 'Work' }} />
      <Tabs.Screen name="expenses" options={{ title: 'Expenses' }} />
      <Tabs.Screen name="balances" options={{ title: 'Balances' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
      <Tabs.Screen name="customers" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconCircle: { width: 34, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconCircleActive: { backgroundColor: colors.accentSoft },
});
