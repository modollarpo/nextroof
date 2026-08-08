import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

const TEAL = '#0E7490', NAVY = '#0F2942';

export default function ReportsScreen() {
  const [range, setRange] = useState('12m');

  const { data } = useQuery({
    queryKey: ['reports-mobile', range],
    queryFn: () => api.get(`/analytics/reports?type=portfolio&range=${range}`).then(r => r.data),
    staleTime: 120_000,
  });
  const stats = data?.stats ?? {};

  const KPIs = [
    { label: 'Portfolio Value', value: stats.portfolioValue ?? '£2.1M', color: NAVY },
    { label: 'Monthly Income', value: stats.monthlyIncome ?? '£9,200', color: TEAL },
    { label: 'Occupancy', value: stats.occupancy ?? '94%', color: '#10B981' },
    { label: 'Arrears', value: stats.arrears ?? '£1,850', color: '#EF4444' },
  ];

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Reports</Text>
        <View style={s.tabs}>
          {[['3m','3M'],['12m','12M'],['ytd','YTD']].map(([v,l]) => (
            <TouchableOpacity key={v} onPress={() => setRange(v)} style={[s.tab, range===v&&s.tabActive]}>
              <Text style={[s.tabText, range===v&&s.tabTextActive]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={s.grid}>
          {KPIs.map(k => (
            <View key={k.label} style={[s.kpiCard, { borderTopColor: k.color, borderTopWidth: 3 }]}>
              <Text style={s.kpiValue}>{k.value}</Text>
              <Text style={s.kpiLabel}>{k.label}</Text>
            </View>
          ))}
        </View>
        <View style={s.aiCard}>
          <Text style={s.aiTitle}>Kiki AI Summary</Text>
          <Text style={s.aiText}>Portfolio yield 5.8% — 0.7% above regional average. Consider rent reviews on 3 upcoming renewals. Maintenance spend down 4.5% vs last quarter.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: NAVY, paddingTop: 56, paddingHorizontal: 16, paddingBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 12 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)' },
  tabActive: { backgroundColor: TEAL },
  tabText: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#fff' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  kpiCard: { flex: 1, minWidth: '45%', backgroundColor: '#fff', borderRadius: 16, padding: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  kpiValue: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  kpiLabel: { fontSize: 12, color: '#64748B' },
  aiCard: { backgroundColor: NAVY, borderRadius: 16, padding: 16 },
  aiTitle: { fontSize: 12, fontWeight: '700', color: '#2DD4BF', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  aiText: { fontSize: 13, color: 'rgba(255,255,255,0.75)', lineHeight: 20 },
});
