import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

interface MaintenanceItem {
  id: string;
  title: string;
  status: string;
  referenceNumber: string;
  assignedContractor?: string;
  scheduledDate?: string;
  category?: string;
}

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  open: { bg: '#eff6ff', fg: '#2563eb' },
  in_progress: { bg: '#fffbeb', fg: '#d97706' },
  resolved: { bg: '#f0fdf4', fg: '#15803d' },
  escalated: { bg: '#fef2f2', fg: '#dc2626' },
};

export default function MaintenanceScreen({ navigation }: any) {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['maintenance'],
    queryFn: () => api.get('/tenancies/maintenance').then(r => r.data),
  });
  const [filter, setFilter] = useState<string | null>(null);

  const items: MaintenanceItem[] = Array.isArray(data) ? data : [];
  const filtered = filter ? items.filter(i => i.status === filter) : items;

  return (
    <View style={s.container}>
      <ScrollableFilter selected={filter} onSelect={f => setFilter(f === filter ? null : f)} />
      {isLoading ? (
        <View style={s.center}><ActivityIndicator color="#0E7490" size="large" /></View>
      ) : error ? (
        <View style={s.center}>
          <Text style={s.emoji}>⚠</Text>
          <Text style={s.msgTitle}>Failed to load maintenance</Text>
          <Text style={s.msgBody}>Pull down to retry.</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={i => i.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0E7490" />}
          contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 10, flexGrow: 1 }}
          renderItem={({ item }) => {
            const st = STATUS_STYLE[item.status] ?? STATUS_STYLE.open;
            return (
              <TouchableOpacity style={s.card} onPress={() => navigation.navigate('MaintenanceDetail', { id: item.id })} activeOpacity={0.8}>
                <View style={s.cardRow}>
                  <Text style={s.title} numberOfLines={1}>{item.title}</Text>
                  <View style={[s.badge, { backgroundColor: st.bg }]}>
                    <Text style={[s.badgeText, { color: st.fg }]}>{item.status.replace('_', ' ')}</Text>
                  </View>
                </View>
                <Text style={s.ref}>{item.referenceNumber}</Text>
                <View style={s.metaRow}>
                  {item.category ? <Text style={s.meta}>{item.category}</Text> : null}
                  {item.assignedContractor ? <Text style={s.contractor}> {item.assignedContractor}</Text> : null}
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={s.center}>
              <Text style={s.emoji}>{filter ? '✅' : '🔧'}</Text>
              <Text style={s.msgTitle}>{filter ? 'No requests in this status' : 'No maintenance requests'}</Text>
              <Text style={s.msgBody}>{filter ? 'Try a different filter.' : 'Tap + New Request to report an issue.'}</Text>
            </View>
          }
        />
      )}
      <TouchableOpacity style={s.fab} onPress={() => navigation.navigate('NewMaintenance')} activeOpacity={0.85}>
        <Text style={s.fabText}>+ New Request</Text>
      </TouchableOpacity>
    </View>
  );
}

function ScrollableFilter({ selected, onSelect }: { selected: string | null; onSelect: (f: string) => void }) {
  const FILTERS = ['open', 'in_progress', 'resolved', 'escalated'];
  return (
    <View style={s.filterRow}>
      {FILTERS.map(f => (
        <TouchableOpacity key={f} style={[s.filterChip, selected === f && s.filterChipActive]} onPress={() => onSelect(f)}>
          <Text style={[s.filterText, selected === f && s.filterTextActive]}>{f.replace('_', ' ')}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  filterRow: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 99, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0' },
  filterChipActive: { backgroundColor: '#0e7490', borderColor: '#0e7490' },
  filterText: { fontSize: 12, fontWeight: '600', color: '#64748b', textTransform: 'capitalize' },
  filterTextActive: { color: '#fff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  fab: { margin: 16, backgroundColor: '#0e7490', borderRadius: 14, padding: 14, alignItems: 'center' },
  fabText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  title: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0f172a', marginRight: 8 },
  ref: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  metaRow: { flexDirection: 'row', marginTop: 6, gap: 8 },
  meta: { fontSize: 12, color: '#64748b' },
  contractor: { fontSize: 12, color: '#0e7490' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  badgeText: { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  emoji: { fontSize: 32, marginBottom: 12 },
  msgTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  msgBody: { fontSize: 13, color: '#64748b', textAlign: 'center' },
});
