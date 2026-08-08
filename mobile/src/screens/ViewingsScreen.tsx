import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

const TEAL = '#0E7490', NAVY = '#0F2942';

const STATUS_COLOR: Record<string, string> = {
  scheduled: '#3B82F6', confirmed: TEAL, completed: '#10B981', cancelled: '#EF4444', no_show: '#F59E0B',
};

export default function ViewingsScreen({ navigation }: any) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'upcoming' | 'past'>('upcoming');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['viewings-mobile', filter],
    queryFn: () => api.get(`/crm/viewings?filter=${filter}&limit=30`).then(r => r.data),
    staleTime: 30_000,
  });
  const viewings: any[] = data?.results ?? [];

  const confirm = useMutation({
    mutationFn: (id: string) => api.patch(`/crm/viewings/${id}/status`, { status: 'confirmed' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['viewings-mobile'] }),
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Viewings</Text>
        <View style={s.tabs}>
          {(['upcoming', 'past'] as const).map(t => (
            <TouchableOpacity key={t} onPress={() => setFilter(t)} style={[s.tab, filter === t && s.tabActive]}>
              <Text style={[s.tabText, filter === t && s.tabTextActive]}>{t.charAt(0).toUpperCase()+t.slice(1)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      {isLoading ? (
        <ActivityIndicator color={TEAL} style={{ marginTop: 40 }} />
      ) : (
        <FlatList data={viewings} keyExtractor={i => i.id} onRefresh={refetch} refreshing={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ListEmptyComponent={<Text style={s.empty}>No {filter} viewings</Text>}
          renderItem={({ item: v }) => {
            const dt = new Date(v.scheduledAt);
            return (
              <View style={s.card}>
                <View style={[s.dot, { backgroundColor: STATUS_COLOR[v.status] ?? TEAL }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.addr}>{v.property?.addressLine1 ?? 'Property'}</Text>
                  <Text style={s.meta}>{dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · {dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</Text>
                  <Text style={s.meta}>{v.lead?.name ?? v.leadId}</Text>
                </View>
                {v.status === 'scheduled' && (
                  <TouchableOpacity onPress={() => confirm.mutate(v.id)} style={s.confirmBtn}>
                    <Text style={s.confirmText}>Confirm</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: NAVY, paddingTop: 56, paddingHorizontal: 16, paddingBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 12 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)' },
  tabActive: { backgroundColor: TEAL },
  tabText: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  addr: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  meta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  confirmBtn: { backgroundColor: TEAL, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  confirmText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#94A3B8', fontSize: 14, marginTop: 60 },
});
