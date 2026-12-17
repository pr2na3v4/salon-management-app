import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui';
import { checkForAppUpdate, downloadAndOpenUpdate, type AvailableAppUpdate } from '@/services/appUpdates';
import { colors, radius, spacing } from '@/theme';

type UpdateState = 'checking' | 'available' | 'downloading' | 'ready' | 'error';

export function AppUpdatePrompt() {
  const [update, setUpdate] = useState<AvailableAppUpdate | null>(null);
  const [state, setState] = useState<UpdateState>('checking');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    const timer = setTimeout(() => {
      void checkForAppUpdate().then((available) => {
        if (!active || !available) return;
        setUpdate(available);
        setState('available');
        setVisible(true);
      }).catch(() => undefined);
    }, 1100);
    return () => { active = false; clearTimeout(timer); };
  }, []);

  const startUpdate = async () => {
    if (!update) return;
    setError('');
    setProgress(0);
    setState('downloading');
    try {
      await downloadAndOpenUpdate(update, setProgress);
      setState('ready');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The update could not be opened.');
      setState('error');
    }
  };

  const close = () => {
    if (state !== 'downloading') setVisible(false);
  };

  if (Platform.OS !== 'android') return null;

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={styles.overline}>SALON CASHFLOW</Text>
        <Text style={styles.title}>{state === 'downloading' ? 'Downloading update' : 'A new version is ready'}</Text>
        {state === 'downloading' ? <>
          <Text style={styles.message}>Version {update?.version} · {progress}% downloaded</Text>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
          <ActivityIndicator color={colors.accent} />
        </> : state === 'ready' ? <Text style={styles.message}>Android installer opened. Tap Install to finish updating. Your saved salon records stay on this phone.</Text>
          : state === 'error' ? <Text style={styles.message}>{error}</Text>
            : <Text style={styles.message}>Version {update?.version} is available. Your saved salon records stay on this phone.</Text>}
        {state === 'available' || state === 'error' ? <Button title={state === 'error' ? 'Try again' : 'Download update'} onPress={startUpdate} /> : null}
        {state === 'ready' ? <Button title="Done" onPress={close} /> : null}
        {state === 'available' || state === 'error' ? <Pressable accessibilityRole="button" onPress={close} style={styles.later}><Text style={styles.laterText}>Later</Text></Pressable> : null}
        {state === 'downloading' ? <Text style={styles.footer}>Keep Salon Cashflow open until the download finishes.</Text> : null}
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(32, 24, 18, 0.48)' },
  card: { gap: spacing.md, borderRadius: radius.lg, backgroundColor: colors.background, padding: spacing.xl, borderColor: colors.border, borderWidth: 1 },
  overline: { color: colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: colors.ink, fontSize: 23, fontWeight: '700' },
  message: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  progressTrack: { height: 9, backgroundColor: colors.accentSoft, borderRadius: radius.pill, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.accent, borderRadius: radius.pill },
  later: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  laterText: { color: colors.accentDark, fontSize: 15, fontWeight: '700' },
  footer: { color: colors.muted, textAlign: 'center', fontSize: 12 },
});
