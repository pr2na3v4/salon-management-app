import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, EmptyState, FormSheet, Heading, Notice, Page, TextField } from '@/components/ui';
import { formatINR } from '@/domain/format';
import type { Service } from '@/domain/models';
import { useSalon } from '@/state/SalonProvider';
import { triggerHaptic } from '@/services/haptics';
import { colors, spacing } from '@/theme';

export default function ServicesScreen() {
  const { data, storageError, saveService, archiveService } = useSalon();
  const [visible, setVisible] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [error, setError] = useState('');
  const services = data.services.filter((item) => showArchived || item.active).sort((a, b) => a.name.localeCompare(b.name));

  function openForm(service?: Service) {
    setEditing(service ?? null); setName(service?.name ?? ''); setRate(service ? String(service.currentRate) : ''); setError(''); setVisible(true);
  }
  async function save() {
    try { await saveService({ id: editing?.id, name, currentRate: Number(rate), active: editing?.active ?? true }); await triggerHaptic('success'); setVisible(false); }
    catch (caught) { await triggerHaptic('error'); setError(caught instanceof Error ? caught.message : 'Service could not be saved.'); }
  }
  function toggle(service: Service) {
    if (service.active) {
      Alert.alert('Archive this service?', 'Older work entries will keep their original service name and amount.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Archive', onPress: () => { void triggerHaptic('confirm'); archiveService(service.id).catch(async () => { await triggerHaptic('error'); Alert.alert('Could not archive', 'Please try again.'); }); } },
      ]);
    } else {
      saveService({ ...service, active: true }).then(() => triggerHaptic('success')).catch(async () => { await triggerHaptic('error'); Alert.alert('Could not restore', 'Please try again.'); });
    }
  }

  return <Page>
    <Heading title="Services & prices" subtitle="Choose from this list when recording work. Past entries keep their saved amounts." />
    {storageError ? <Notice>{storageError} Restore a backup before making changes.</Notice> : null}
    <Button title="Add a service" onPress={() => openForm()} />
    <Button title={showArchived ? 'Hide archived services' : 'Show archived services'} variant="secondary" onPress={() => setShowArchived((value) => !value)} />
    {!services.length ? <EmptyState title="Add your first service" message="Set up the services your salon offers and their current prices." /> : null}
    {services.map((service) => <Card key={service.id} style={styles.serviceCard}>
      <View style={styles.row}><View style={{ flex: 1, gap: spacing.xs }}><Text style={styles.name}>{service.name}</Text>{!service.active ? <Badge tone="neutral">Archived</Badge> : <Text style={styles.caption}>Current price</Text>}</View><Text style={styles.rate}>{formatINR(service.currentRate)}</Text></View>
      <View style={styles.actions}><Button title="Edit" compact variant="secondary" onPress={() => openForm(service)} /><Button title={service.active ? 'Archive' : 'Restore'} compact variant="quiet" onPress={() => toggle(service)} /></View>
    </Card>)}
    <FormSheet visible={visible} title={editing ? 'Edit service' : 'New service'} onClose={() => setVisible(false)}>
      <TextField label="Service name" value={name} onChangeText={setName} placeholder="Haircut" />
      <TextField label="Current price (₹)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="0" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title={editing ? 'Save changes' : 'Save service'} onPress={() => void save()} />
    </FormSheet>
  </Page>;
}

const styles = StyleSheet.create({
  serviceCard: { gap: spacing.md }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }, name: { color: colors.ink, fontSize: 16, fontWeight: '700' }, rate: { color: colors.accentDark, fontSize: 18, fontWeight: '800' }, caption: { color: colors.muted, fontSize: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }, error: { color: colors.warning, fontSize: 13, fontWeight: '600' },
});
