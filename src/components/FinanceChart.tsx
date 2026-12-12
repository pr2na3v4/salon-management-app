import { StyleSheet, Text, View } from 'react-native';
import { formatINR } from '@/domain/format';
import { colors, radius, spacing } from '@/theme';

export type FinanceChartSeries = { key: string; label: string; color: string };
export type FinanceChartPoint = { label: string; values: Record<string, number> };

export function FinanceChart({ title, series, points }: { title: string; series: FinanceChartSeries[]; points: FinanceChartPoint[] }) {
  const maximum = Math.max(0, ...points.flatMap((point) => series.map((item) => point.values[item.key] ?? 0)));
  const chartHeight = 128;
  return <View style={styles.card}>
    <Text style={styles.title}>{title}</Text>
    {!points.length || maximum === 0 ? <Text style={styles.empty}>No financial activity to chart for this period.</Text> : <>
      <View style={[styles.plot, { height: chartHeight }]}>
        <View style={styles.gridLines}><View style={styles.gridLine} /><View style={styles.gridLine} /><View style={styles.gridLine} /></View>
        {points.map((point) => <View key={point.label} style={styles.point}>
          <View style={[styles.bars, { height: chartHeight - 22 }]}>
            {series.map((item) => {
              const value = Math.max(0, point.values[item.key] ?? 0);
              const height = value ? Math.max(3, (value / maximum) * (chartHeight - 28)) : 2;
              return <View key={item.key} style={styles.barTrack} accessibilityLabel={`${item.label} ${formatINR(value)} on ${point.label}`}>
                <View style={[styles.bar, { height, backgroundColor: item.color, opacity: value ? 1 : 0.18 }]} />
              </View>;
            })}
          </View>
          <Text numberOfLines={1} style={styles.pointLabel}>{point.label}</Text>
        </View>)}
      </View>
      <View style={styles.legend}>{series.map((item) => <View key={item.key} style={styles.legendItem}>
        <View style={[styles.legendMark, { backgroundColor: item.color }]} /><Text style={styles.legendText}>{item.label}</Text>
      </View>)}</View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  title: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 13, lineHeight: 19, paddingVertical: spacing.lg },
  plot: { flexDirection: 'row', alignItems: 'stretch', paddingTop: spacing.xs, position: 'relative' },
  gridLines: { position: 'absolute', left: 0, right: 0, top: spacing.xs, bottom: 22, justifyContent: 'space-between' },
  gridLine: { borderTopWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  point: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 3, width: '100%' },
  barTrack: { width: 10, maxWidth: '24%', alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  pointLabel: { color: colors.muted, fontSize: 10, marginTop: spacing.xs, maxWidth: '100%' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendMark: { width: 9, height: 9, borderRadius: 3 },
  legendText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
});
