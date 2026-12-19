import type { PropsWithChildren, ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/theme';

export function Page({ children }: PropsWithChildren) {
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'} contentContainerStyle={styles.pageContent}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Heading({ overline = 'SALON CASHFLOW', title, subtitle }: { overline?: string; title: string; subtitle?: string }) {
  return <View style={styles.heading}>
    <Text style={styles.overline}>{overline}</Text>
    <Text style={styles.title}>{title}</Text>
    {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
  </View>;
}

export function Card({ children, style }: PropsWithChildren<{ style?: object }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>{title}</Text>{action}</View>;
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'quiet';
const buttonVariantStyle: Record<ButtonVariant, ViewStyle> = { primary: { backgroundColor: colors.accent }, secondary: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.border }, danger: { backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.border }, quiet: { backgroundColor: 'transparent', paddingHorizontal: spacing.sm } };

export function Button({ title, onPress, variant = 'primary', disabled = false, compact = false }: {
  title: string; onPress: () => void; variant?: ButtonVariant; disabled?: boolean; compact?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={({ pressed }) => [styles.button, compact && styles.buttonCompact, buttonVariantStyle[variant], disabled && styles.disabled, pressed && !disabled && styles.pressed]}>
    <Text style={[styles.buttonText, variant === 'secondary' && styles.secondaryText, variant === 'quiet' && styles.quietText]}>{title}</Text>
  </Pressable>;
}

export function TextField({ label, value, onChangeText, placeholder, keyboardType = 'default', multiline = false, editable = true }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'phone-pad'; multiline?: boolean; editable?: boolean;
}) {
  return <View style={styles.fieldWrap}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder ?? label} placeholderTextColor={colors.muted}
      keyboardType={keyboardType} multiline={multiline} editable={editable} style={[styles.input, multiline && styles.inputMultiline, !editable && styles.disabled]}
      autoCapitalize="sentences" />
  </View>;
}

export function PhoneNumberField({ label, value, onChangeText }: { label: string; value: string; onChangeText: (value: string) => void }) {
  const digits = value.replace(/\D/g, '');
  const localNumber = digits.startsWith('91') && digits.length > 10 ? digits.slice(2) : digits;
  return <View style={styles.fieldWrap}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <View style={styles.phoneInputRow}>
      <View style={styles.countryCode}><Text style={styles.countryCodeText}>+91</Text></View>
      <TextInput value={localNumber} onChangeText={(next) => onChangeText(next ? `+91${next.replace(/\D/g, '').slice(0, 10)}` : '')}
        placeholder="98765 43210" placeholderTextColor={colors.muted} keyboardType="phone-pad" maxLength={10}
        style={styles.phoneInput} autoCapitalize="none" />
    </View>
    <Text style={styles.phoneHint}>India +91 is added automatically.</Text>
  </View>;
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (value: string) => void; placeholder: string }) {
  return <View style={styles.searchField}>
    <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.searchIcon}>⌕</Text>
    <TextInput
      accessibilityLabel={placeholder}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      returnKeyType="search"
      autoCorrect={false}
      style={styles.searchInput}
    />
    {value ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => onChangeText('')} style={styles.clearSearch}>
      <Text style={styles.clearSearchText}>×</Text>
    </Pressable> : null}
  </View>;
}

export function ChoiceChips<T extends string>({ label, value, options, onChange }: {
  label?: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return <View style={styles.fieldWrap}>
    {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
    <View style={styles.chips}>{options.map((option) => <Pressable key={option.value} onPress={() => onChange(option.value)}
      accessibilityRole="button" style={[styles.chip, value === option.value && styles.chipSelected]}>
      <Text style={[styles.chipText, value === option.value && styles.chipTextSelected]}>{option.label}</Text>
    </Pressable>)}</View>
  </View>;
}

export function MultiChoiceChips<T extends string>({ label, values, options, onChange }: {
  label?: string; values: T[]; options: { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return <View style={styles.fieldWrap}>
    {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
    <View style={styles.chips}>{options.map((option) => <Pressable key={option.value} onPress={() => onChange(option.value)}
      accessibilityRole="checkbox" accessibilityState={{ checked: values.includes(option.value) }} style={[styles.chip, values.includes(option.value) && styles.chipSelected]}>
      <Text style={[styles.chipText, values.includes(option.value) && styles.chipTextSelected]}>{option.label}</Text>
    </Pressable>)}</View>
  </View>;
}

export function Badge({ children, tone = 'sage' }: PropsWithChildren<{ tone?: 'sage' | 'warning' | 'neutral' }>) {
  return <View style={[styles.badge, styles[`badge_${tone}`]]}><Text style={[styles.badgeText, tone === 'warning' && styles.badgeWarningText]}>{children}</Text></View>;
}

export function Notice({ children, tone = 'warning' }: PropsWithChildren<{ tone?: 'warning' | 'sage' }>) {
  return <View style={[styles.notice, tone === 'sage' ? styles.noticeSage : styles.noticeWarning]}><Text style={styles.noticeText}>{children}</Text></View>;
}

export function FormSheet({ visible, title, onClose, children }: PropsWithChildren<{ visible: boolean; title: string; onClose: () => void }>) {
  return <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <KeyboardAvoidingView style={styles.modalShade} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.sheet}>
        <View style={styles.sheetTop}><Text style={styles.sheetTitle}>{title}</Text><Pressable onPress={onClose} hitSlop={12}><Text style={styles.close}>Close</Text></Pressable></View>
        <ScrollView style={styles.sheetScroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'} contentContainerStyle={styles.sheetContent}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return <Card style={styles.empty}><Text style={styles.emptyMark}>✦</Text><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.subtitle}>{message}</Text></Card>;
}

export function Divider() { return <View style={styles.divider} />; }

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  pageContent: { padding: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  heading: { gap: spacing.xs, marginBottom: spacing.xs },
  overline: { color: colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: colors.ink, fontSize: 30, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  sectionHeading: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  button: { minHeight: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  buttonCompact: { minHeight: 40, paddingHorizontal: spacing.md },
  button_primary: { backgroundColor: colors.accent },
  button_secondary: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.border },
  button_danger: { backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.border },
  button_quiet: { backgroundColor: 'transparent', paddingHorizontal: spacing.sm },
  buttonText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  secondaryText: { color: colors.accentDark },
  quietText: { color: colors.accentDark },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.82 },
  fieldWrap: { gap: spacing.xs },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  input: { minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, color: colors.ink, paddingHorizontal: spacing.md, fontSize: 15 },
  phoneInputRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  countryCode: { minHeight: 50, justifyContent: 'center', paddingHorizontal: spacing.md, backgroundColor: colors.accentSoft, borderRightWidth: 1, borderRightColor: colors.border },
  countryCodeText: { color: colors.accentDark, fontSize: 15, fontWeight: '700' },
  phoneInput: { flex: 1, minHeight: 50, color: colors.ink, paddingHorizontal: spacing.md, fontSize: 15 },
  phoneHint: { color: colors.muted, fontSize: 12 },
  searchField: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  searchIcon: { color: colors.accent, fontSize: 23, lineHeight: 26 }, searchInput: { flex: 1, color: colors.ink, fontSize: 15, paddingVertical: spacing.sm },
  clearSearch: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  clearSearchText: { color: colors.accentDark, fontSize: 19, lineHeight: 22, fontWeight: '700' },
  inputMultiline: { minHeight: 90, paddingTop: spacing.md, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 38, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  chipTextSelected: { color: colors.white },
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  badge_sage: { backgroundColor: colors.sageSoft }, badge_warning: { backgroundColor: colors.warningSoft }, badge_neutral: { backgroundColor: colors.background },
  badgeText: { color: colors.sage, fontSize: 11, fontWeight: '700' }, badgeWarningText: { color: colors.warning },
  notice: { borderRadius: radius.md, padding: spacing.md, borderWidth: 1 }, noticeWarning: { backgroundColor: colors.warningSoft, borderColor: '#EACFC2' }, noticeSage: { backgroundColor: colors.sageSoft, borderColor: '#CDDDCE' },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  modalShade: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(32, 24, 18, 0.35)' },
  sheet: { flexShrink: 1, maxHeight: '92%', backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  sheetScroll: { flexShrink: 1 },
  sheetTop: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { color: colors.ink, fontSize: 20, fontWeight: '700' }, close: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  sheetContent: { paddingHorizontal: spacing.xl, gap: spacing.md, paddingBottom: spacing.xl },
  empty: { alignItems: 'flex-start' }, emptyMark: { color: colors.accent, fontSize: 22 }, emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border },
});




