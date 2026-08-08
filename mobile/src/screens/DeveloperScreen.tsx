import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

const TEAL = '#0E7490'; const NAVY = '#0F2942';
const STATUS_COLOR: Record<string,string> = { planning:'#6366f1', approved:'#0891b2', under_construction:'#f59e0b', selling:'#10b981', sold_out:'#94a3b8', completed:'#0e7490' };

export default function DeveloperScreen({ navigation }: any) {
  const [view, setView] = useState<'projects'|'pipeline'>('projects');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['dev-projects-mobile'],
    queryFn: () => api.get('/developer/projects?limit=30').then(r => r.data),
    staleTime: 30_000,
  });
  const projects: any[] = data?.results ?? [];

  const { data: pipelineData } = useQuery({
    queryKey: ['dev-pipeline-mobile'],
    queryFn: () => api.get('/developer/pipeline').then(r => r.data),
    staleTime: 30_000,
    enabled: view === 'pipeline',
  });
  const pipeline: any[] = Array.isArray(pipelineData) ? pipelineData : [];

  const totalSold  = projects.reduce((s, p) => s + parseInt(p.soldUnits ?? 0), 0);
  const totalUnits = projects.reduce((s, p) => s + parseInt(p.totalUnits ?? 0), 0);

  return (
    <View style={s.root}>
      {/* Header stats */}
      <View style={s.header}>
        <View style={s.stat}><Text style={s.statVal}>{projects.length}</Text><Text style={s.statLbl}>Projects</Text></View>
        <View style={s.divider} />
        <View style={s.stat}><Text style={s.statVal}>{totalUnits}</Text><Text style={s.statLbl}>Total Units</Text></View>
        <View style={s.divider} />
        <View style={s.stat}><Text style={[s.statVal, { color: '#10b981' }]}>{totalSold}</Text><Text style={s.statLbl}>Sold</Text></View>
      </View>

      {/* View tabs */}
      <View style={s.tabs}>
        {(['projects','pipeline'] as const).map(t => (
          <TouchableOpacity key={t} onPress={() => setView(t)} style={[s.tab, view === t && s.tabActive]}>
            <Text style={[s.tabText, view === t && s.tabTextActive]}>{t.charAt(0).toUpperCase()+t.slice(1)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {view === 'projects' ? (
        <FlatList data={projects} keyExtractor={i => i.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={TEAL} />}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item: p }) => {
            const sold  = parseInt(p.soldUnits ?? 0);
            const total = parseInt(p.totalUnits ?? 1);
            const pct   = total > 0 ? Math.round((sold / total) * 100) : 0;
            const sym   = p.currency === 'NGN' ? '₦' : p.currency === 'GHS' ? '₵' : '£';
            return (
              <TouchableOpacity style={s.card} activeOpacity={0.85}
                onPress={() => navigation.navigate('DeveloperUnits', { projectId: p.id, projectName: p.name })}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={s.projectName} numberOfLines={1}>{p.name}</Text>
                  <View style={[s.badge, { backgroundColor: STATUS_COLOR[p.status] + '20' }]}>
                    <Text style={[s.badgeText, { color: STATUS_COLOR[p.status] }]}>{p.status?.replace(/_/g,' ')}</Text>
                  </View>
                </View>
                {p.city && <Text style={s.city}>{p.city}</Text>}
                <View style={s.barBg}>
                  <View style={[s.barFill, { width: `${pct}%` as any }]} />
                </View>
                <Text style={s.barLabel}>{sold}/{total} sold · {p.availableUnits ?? 0} available</Text>
                {p.minPrice && <Text style={s.priceRange}>From {sym}{Number(p.minPrice).toLocaleString()}</Text>}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={<View style={s.empty}><Text style={s.emptyIcon}>️</Text><Text style={s.emptyTitle}>No projects yet</Text></View>}
        />
      ) : (
        <FlatList data={pipeline} keyExtractor={i => i.id}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={s.projectName}>Unit {item.unitNumber}</Text>
                <View style={[s.badge, { backgroundColor: STATUS_COLOR[item.stage] + '20' ?? '#f1f5f9' }]}>
                  <Text style={[s.badgeText, { color: STATUS_COLOR[item.stage] ?? '#64748b' }]}>{item.stage}</Text>
                </View>
              </View>
              <Text style={s.city}>{item.bedrooms}b · Floor {item.floor ?? '—'}</Text>
              <Text style={s.priceRange}>£{Number(item.price).toLocaleString()}</Text>
            </View>
          )}
          ListEmptyComponent={<View style={s.empty}><Text style={s.emptyIcon}></Text><Text style={s.emptyTitle}>No pipeline entries</Text></View>}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#f8fafc' },
  header:        { backgroundColor: NAVY, flexDirection: 'row', padding: 20, paddingTop: 20 },
  stat:          { flex: 1, alignItems: 'center' },
  statVal:       { color: '#fff', fontSize: 24, fontWeight: '800' },
  statLbl:       { color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 2 },
  divider:       { width: 1, backgroundColor: 'rgba(255,255,255,0.15)', marginVertical: 4 },
  tabs:          { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  tab:           { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive:     { borderBottomWidth: 2, borderBottomColor: TEAL },
  tabText:       { fontSize: 13, fontWeight: '600', color: '#94a3b8' },
  tabTextActive: { color: TEAL },
  card:          { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  projectName:   { flex: 1, fontSize: 14, fontWeight: '700', color: NAVY, marginRight: 8 },
  city:          { fontSize: 11, color: '#94a3b8', marginBottom: 10 },
  badge:         { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  badgeText:     { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  barBg:         { height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, marginBottom: 4, overflow: 'hidden' },
  barFill:       { height: '100%', backgroundColor: TEAL, borderRadius: 2 },
  barLabel:      { fontSize: 11, color: '#64748b' },
  priceRange:    { fontSize: 12, fontWeight: '700', color: TEAL, marginTop: 4 },
  empty:         { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyIcon:     { fontSize: 40 },
  emptyTitle:    { fontSize: 14, fontWeight: '600', color: '#64748b' },
});
