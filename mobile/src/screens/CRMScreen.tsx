import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

const STAGES = ['all','new','contacted','qualified','viewing','offer','completed'];
const STAGE_COLORS: Record<string, string> = {
  new:'#6366f1', contacted:'#0e7490', qualified:'#0891b2', viewing:'#f59e0b', offer:'#ef4444', completed:'#10b981',
};

export default function CRMScreen({ navigation }: any) {
  const [stage, setStage] = useState('all');
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['crm-leads', stage],
    queryFn: () => api.get(`/crm/leads${stage !== 'all' ? `?stage=${stage}` : ''}`).then(r => r.data),
  });

  return (
    <View style={s.container}>
      {/* Stage filter */}
      <FlatList horizontal data={STAGES} keyExtractor={i => i} showsHorizontalScrollIndicator={false}
        style={s.tabs} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => setStage(item)} style={[s.tab, stage === item && { backgroundColor: STAGE_COLORS[item] ?? '#0e7490' }]}>
            <Text style={[s.tabText, stage === item && { color: '#fff' }]}>{item.charAt(0).toUpperCase()+item.slice(1)}</Text>
          </TouchableOpacity>
        )} />
      {isLoading ? <ActivityIndicator color="#0E7490" style={{ marginTop: 40 }} /> : (
        <FlatList data={data ?? []} keyExtractor={i => i.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0E7490" />}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={s.card} onPress={() => navigation.navigate('LeadDetail', { id: item.id })} activeOpacity={0.8}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={s.name}>{item.firstName} {item.lastName}</Text>
                <View style={[s.stageDot, { backgroundColor: STAGE_COLORS[item.stage] ?? '#94a3b8' }]} />
              </View>
              <Text style={s.sub}>{item.email}</Text>
              <Text style={s.sub}>{item.interestedIn ?? 'No property assigned'}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={s.empty}>No leads in this stage</Text>}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  tabs: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', flexGrow: 0 },
  tab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, backgroundColor: '#f1f5f9' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#475569', textTransform: 'capitalize' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  name: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  stageDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  empty: { textAlign: 'center', color: '#94a3b8', marginTop: 60, fontSize: 14 },
});
