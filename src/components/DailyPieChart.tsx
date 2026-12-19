import Svg, { Circle } from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';
import { formatINR } from '@/domain/format';
import { colors, radius, spacing } from '@/theme';

export type PieSlice = { key: string; label: string; value: number; color: string };

export function DailyPieChart({ title, slices }: { title: string; slices: PieSlice[] }) {
  const activeSlices = slices.filter((slice) => slice.value > 0);
  const total = activeSlices.reduce((sum, slice) => sum + slice.value, 0);
  const size = 176;
  const stroke = 28;
  const chartRadius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * chartRadius;
  const segments = activeSlices.reduce<{ slice: PieSlice; length: number; offset: number }[]>((items, slice) => {
    const length = (slice.value / total) * circumference;
    const offset = items.length ? items[items.length - 1].offset + items[items.length - 1].length : 0;
    items.push({ slice, length, offset });
    return items;
  }, []);

  return <View style={styles.card}>
    <Text style={styles.title}>{title}</Text>
    {!total ? <Text style={styles.empty}>No financial activity to chart for this day.</Text> : <>
      <View style={styles.chartWrap}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} accessibilityLabel={`Daily money breakdown totaling ${formatINR(total)}`}>
          <Circle cx={size / 2} cy={size / 2} r={chartRadius} stroke={colors.border} strokeWidth={stroke} fill="none" />
          {segments.map(({ slice, length, offset }) => <Circle key={slice.key} cx={size / 2} cy={size / 2} r={chartRadius} stroke={slice.color} strokeWidth={stroke}
            strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} strokeLinecap="butt" fill="none"
            rotation={-90} originX={size / 2} originY={size / 2} />)}
        </Svg>
        <View pointerEvents="none" style={styles.chartCenter}>
          <Text style={styles.centerLabel}>TOTAL FLOW</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.centerValue}>{formatINR(total)}</Text>
        </View>
      </View>
      <View style={styles.legend}>{slices.map((slice) => <View key={slice.key} style={styles.legendItem}>
        <View style={[styles.swatch, { backgroundColor: slice.color }]} />
        <Text style={styles.legendName}>{slice.label}</Text>
        <Text style={styles.legendAmount}>{formatINR(slice.value)}</Text>
      </View>)}</View>
      <Text style={styles.note}>Cash, online receipts and expenses for the selected day. Net cashflow and open balances are shown above.</Text>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, alignItems: 'center' },
  title: { width: '100%', color: colors.ink, fontSize: 16, fontWeight: '700' },
  chartWrap: { width: 176, height: 176, alignItems: 'center', justifyContent: 'center' },
  chartCenter: { position: 'absolute', width: 112, alignItems: 'center', gap: 4 },
  centerLabel: { color: colors.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  centerValue: { width: 110, color: colors.ink, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  legend: { width: '100%', gap: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  legendName: { flex: 1, color: colors.muted, fontSize: 12, fontWeight: '600' },
  legendAmount: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  empty: { width: '100%', color: colors.muted, fontSize: 13, lineHeight: 19, paddingVertical: spacing.lg },
  note: { width: '100%', color: colors.muted, fontSize: 11, lineHeight: 16 },
});
