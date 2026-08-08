import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

const TEAL = '#0E7490', NAVY = '#0F2942';

export default function LandlordScreen({ navigation }: any) {
  const { data, isLoading } = useQuery({
    queryKey: ['landlord-summary'],
    queryFn: () => api.get('/analytics/landlord-summary').then(r => r.data),
    staleTime: 60_000,
  });
  const stats = data?.stats ?? {};
  const arrears: any[] = data?.arrears ?? [];
  const upcoming: any[] = data?.upcomingRenewals ?? [];

  const fmtCurrency = (v: number) => v >= 1_000_000
    ? `£${(v / 1_000_000).toFixed(1)}M` : v >= 1_000
    ? `£${(v / 1_000).toFixed(0)}k` : `£${v?.toLocaleString() ?? 0}`;

  const kpis = [
    { label: 'Portfolio Value', value: fmtCurrency(stats.portfolioValue ?? 0), color: NAVY },
    { label: 'Monthly Income',  value: fmtCurrency(stats.monthlyIncome ?? 0),  color: TEAL },
    { label: 'Gross Yield',     value: stats.yield != null ? `${stats.yield}%` : '—', color: '#10B981' },
    { label: 'Arrears',         value: fmtCurrency(stats.arrears ?? 0),       color: '#EF4444' },
  ];

  return (
    <View style={s.container}>
      <View style={s.header}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={s.title}>Portfolio</Text>
          <TouchableOpacity style={s.addBtn} onPress={() => navigation.navigate('AddProperty')}>
            <Text style={s.addBtnText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </View>
      {isLoading ? <ActivityIndicator color={TEAL} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {/* KPI strip */}
          <View style={s.kpiRow}>
            {kpis.map(k => (
              <View key={k.label} style={[s.kpiCard,{borderTopColor:k.color}]}>
                <Text style={s.kpiVal}>{k.value}</Text><Text style={s.kpiLabel}>{k.label}</Text>
              </View>
            ))}
          </View>

          {/* Empty state */}
          {stats.portfolioValue === 0 && arrears.length === 0 && upcoming.length === 0 && (
            <View style={s.empty}>
              <Text style={s.emptyTitle}>No properties yet</Text>
              <Text style={s.emptyDesc}>Add your first property to start tracking yield, income, and performance.</Text>
              <TouchableOpacity style={[s.addBtn, { marginTop: 12 }]} onPress={() => navigation.navigate('AddProperty')}>
                <Text style={s.addBtnText}>+ Add Property</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Arrears */}
          {arrears.length > 0 && (
            <>
              <Text style={s.section}>Arrears</Text>
              {arrears.map((a: any) => (
                <View key={a.id} style={s.arrearsCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.arrAddr}>{a.property?.addressLine1 ?? '—'}</Text>
                    <Text style={s.arrMeta}>{a.tenant?.name ?? 'Tenant'} · {a.daysOverdue} days overdue</Text>
                  </View>
                  <Text style={s.arrAmt}>£{Number(a.amount ?? 0).toLocaleString()}</Text>
                </View>
              ))}
            </>
          )}

          {/* Upcoming renewals */}
          {upcoming.length > 0 && (
            <>
              <Text style={s.section}>Upcoming Renewals</Text>
              {upcoming.map((u: any) => (
                <View key={u.id} style={s.renewCard}>
                  <Text style={s.renewAddr}>{u.property?.addressLine1 ?? '—'}</Text>
                  <Text style={s.renewDate}>Ends {new Date(u.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: NAVY, paddingTop: 56, paddingHorizontal: 16, paddingBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  kpiCard: { flex: 1, minWidth: '45%', backgroundColor: '#fff', borderRadius: 14, padding: 14, borderTopWidth: 3, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  kpiVal: { fontSize: 20, fontWeight: '800', color: '#0F172A', marginBottom: 3 },
  kpiLabel: { fontSize: 11, color: '#64748B' },
  section: { fontSize: 11, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 4, marginBottom: 8 },
  arrearsCard: { backgroundColor: '#FEF2F2', borderRadius: 14, padding: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#FECACA' },
  arrAddr: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  arrMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  arrAmt: { fontSize: 18, fontWeight: '800', color: '#EF4444', fontVariant: ['tabular-nums'] },
  renewCard: { backgroundColor: '#FFFBEB', borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: '#FDE68A' },
  renewAddr: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  renewDate: { fontSize: 12, color: '#92400E', marginTop: 2 },
  addBtn:    { backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  addBtnText:{ fontSize: 13, fontWeight: '700', color: NAVY },
  empty:     { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyTitle:{ fontSize: 15, fontWeight: '700', color: '#64748b' },
  emptyDesc: { fontSize: 12, color: '#94a3b8', textAlign: 'center', lineHeight: 18, paddingHorizontal: 20 },
});
