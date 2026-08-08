import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

const TEAL = '#0E7490', NAVY = '#0F2942';
const TYPE_LABEL: Record<string, string> = { move_in: 'Move-in', move_out: 'Move-out', periodic: 'Periodic', complaint: 'Complaint', maintenance: 'Maintenance' };
const STATUS_COLOR: Record<string, string> = { scheduled: '#3B82F6', completed: '#10B981', overdue: '#EF4444' };

export default function InspectionsScreen() {
  const qc = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['inspections-mobile'],
    queryFn: () => api.get('/inspections?limit=30').then(r => r.data),
    staleTime: 60_000,
  });
  const inspections: any[] = data?.results ?? [];

  const complete = useMutation({
    mutationFn: (id: string) => api.put(`/inspections/${id}/complete`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inspections-mobile'] }),
  });

  return (
    <View style={s.container}>
      <View style={s.header}><Text style={s.title}>Inspections</Text></View>
      {isLoading ? <ActivityIndicator color={TEAL} style={{ marginTop: 40 }} /> : (
        <FlatList data={inspections} keyExtractor={i => i.id} onRefresh={refetch} refreshing={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ListEmptyComponent={<Text style={s.empty}>No inspections scheduled</Text>}
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={[s.statusBar, { backgroundColor: STATUS_COLOR[item.status] ?? TEAL }]} />
              <View style={{ flex: 1, paddingLeft: 12 }}>
                <Text style={s.addr}>{item.property?.addressLine1 ?? 'Property'}</Text>
                <Text style={s.type}>{TYPE_LABEL[item.inspectionType] ?? item.inspectionType}</Text>
                <Text style={s.date}>{item.scheduledAt ? new Date(item.scheduledAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : 'TBC'}</Text>
              </View>
              {item.status === 'scheduled' && (
                <TouchableOpacity onPress={() => complete.mutate(item.id)} style={s.btn}>
                  <Text style={s.btnText}>Done</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: NAVY, paddingTop: 56, paddingHorizontal: 16, paddingBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  statusBar: { width: 4, height: '100%', borderRadius: 2, minHeight: 56 },
  addr: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  type: { fontSize: 12, color: TEAL, fontWeight: '600', marginTop: 2 },
  date: { fontSize: 12, color: '#64748B', marginTop: 1 },
  btn: { backgroundColor: TEAL, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  btnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#94A3B8', fontSize: 14, marginTop: 60 },
});
