import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

interface ContractorJob {
  id: string;
  title: string;
  quotedAmount: number | null;
  category: string;
  status: string;
  contractor: { tradingName: string } | null;
  scheduledDate: string | null;
  referenceNumber: string;
}

export default function ContractorsScreen({ navigation }: any) {
  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['contractor-jobs'],
    queryFn: () => api.get('/jobs?limit=30').then(r => r.data.results),
  });

  const jobs: ContractorJob[] = data ?? [];

  return (
    <View style={s.container}>
      {isLoading ? (
        <View style={s.center}><ActivityIndicator color="#0E7490" size="large" /></View>
      ) : error ? (
        <View style={s.center}>
          <Text style={s.emoji}>⚠</Text>
          <Text style={s.msgTitle}>Failed to load contractor jobs</Text>
          <Text style={s.msgBody}>Pull down to retry or check your connection.</Text>
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={i => i.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0E7490" />}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          ListHeaderComponent={
            jobs.length > 0 ? (
              <View style={s.summary}>
                <Text style={s.summaryText}>{jobs.length} job{jobs.length > 1 ? 's' : ''}</Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={s.card} onPress={() => navigation.navigate('ContractorJobDetail', { id: item.id })} activeOpacity={0.8}>
              <View style={s.cardRow}>
                <Text style={s.title} numberOfLines={1}>{item.title}</Text>
                <Text style={s.amount}>{item.quotedAmount ? `£${Number(item.quotedAmount).toLocaleString()}` : 'TBC'}</Text>
              </View>
              <Text style={s.ref}>{item.referenceNumber}</Text>
              <View style={s.metaRow}>
                <Text style={s.meta}>{item.category}</Text>
                <View style={[s.badge, { backgroundColor: item.status === 'completed' ? '#f0fdf4' : item.status === 'in_progress' ? '#fffbeb' : '#eff6ff' }]}>
                  <Text style={[s.badgeText, { color: item.status === 'completed' ? '#15803d' : item.status === 'in_progress' ? '#d97706' : '#2563eb' }]}>
                    {item.status.replace('_', ' ')}
                  </Text>
                </View>
              </View>
              {item.contractor && <Text style={s.contractor}> {item.contractor.tradingName}</Text>}
              {item.scheduledDate && <Text style={s.date}> {new Date(item.scheduledDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</Text>}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.center}>
              <Text style={s.emoji}>👷</Text>
              <Text style={s.msgTitle}>No contractor jobs</Text>
              <Text style={s.msgBody}>Jobs assigned to contractors will appear here.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  summary: { paddingBottom: 4 },
  summaryText: { fontSize: 13, fontWeight: '600', color: '#64748b' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  title: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0f172a', marginRight: 8 },
  amount: { fontSize: 14, fontWeight: '700', color: '#0e7490' },
  ref: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  metaRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 },
  meta: { fontSize: 12, color: '#64748b', textTransform: 'capitalize' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  badgeText: { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  contractor: { fontSize: 12, color: '#475569', marginTop: 4 },
  date: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  emoji: { fontSize: 32, marginBottom: 12 },
  msgTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  msgBody: { fontSize: 13, color: '#64748b', textAlign: 'center' },
});
