import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing } from '@/theme';

const items = [
  { title: 'Customers', hint: 'Save customer names and phone numbers', href: '/(tabs)/customers' as const },
  { title: 'Services & prices', hint: 'Keep your service list up to date', href: '/services' as const },
  { title: 'Reports', hint: 'Review a day or date range', href: '/reports' as const },
  { title: 'Backup & settings', hint: 'Export or restore your salon data', href: '/settings' as const },
];

export default function MoreScreen() {
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>SALON CASHFLOW</Text>
      <Text style={styles.title}>More</Text>
      {items.map((item) => (
        <Link key={item.title} href={item.href} asChild>
          <Pressable style={styles.item} accessibilityRole="button">
            <Text style={styles.itemTitle}>{item.title}</Text>
            <Text style={styles.hint}>{item.hint}</Text>
          </Pressable>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.md },
  eyebrow: { color: colors.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: colors.ink, fontSize: 30, fontWeight: '700', marginBottom: spacing.sm },
  item: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.lg, minHeight: 80, justifyContent: 'center', gap: spacing.xs },
  itemTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 13 },
});

