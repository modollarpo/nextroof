import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, FlatList } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

const TEAL = '#0E7490'; const NAVY = '#0F2942';

function Row({ label, value, color = '#0f172a' }: { label: string; value: string; color?: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={[s.rowVal, { color }]}>{value}</Text>
    </View>
  );
}

export default function InvestorScreen({ navigation }: any) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'portfolio'|'calculator'|'yields'>('calculator');
  const [form, setForm] = useState({ purchasePrice:'250000', monthlyRent:'1200', annualCosts:'2000', mortgageRate:'4.5', ltvPct:'75', holdingYears:'5', capitalGrowth:'3' });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const { data: portfolio } = useQuery({
    queryKey: ['investor-portfolio'],
    queryFn: () => api.get('/investor/portfolio').then(r => r.data),
    staleTime: 60_000,
  });

  const { data: yields } = useQuery({
    queryKey: ['yield-index'],
    queryFn: () => api.get('/investor/yield-index?regionCode=GB').then(r => r.data),
    enabled: tab === 'yields',
    staleTime: 3600_000,
  });
  const yieldList: any[] = Array.isArray(yields) ? yields.slice(0, 12) : [];

  const runCalc = async () => {
    setLoading(true);
    try {
      const res = await api.post('/kiki/investor/analytics', {
        purchasePrice: parseFloat(form.purchasePrice),
        monthlyRent:   parseFloat(form.monthlyRent),
        annualCosts:   parseFloat(form.annualCosts),
        mortgageRate:  parseFloat(form.mortgageRate) / 100,
        ltvPct:        parseFloat(form.ltvPct) / 100,
        holdingYears:  parseInt(form.holdingYears),
        capitalGrowth: parseFloat(form.capitalGrowth) / 100,
        currency: 'GBP',
      });
      setResult(res.data);
      await api.post('/investor/analyses', { ...form, currency: 'GBP', result: res.data });
      qc.invalidateQueries({ queryKey: ['investor-portfolio'] });
    } catch {} finally { setLoading(false); }
  };

  const f = (key: keyof typeof form, label: string) => (
    <View style={s.field} key={key}>
      <Text style={s.lbl}>{label}</Text>
      <TextInput style={s.input} value={form[key]} onChangeText={v => setForm(p => ({ ...p, [key]: v }))}
        keyboardType="decimal-pad" />
    </View>
  );

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 16 }}>
      {/* Tabs */}
      <View style={s.tabs}>
        {(['calculator','portfolio','yields'] as const).map(t => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={[s.tab, tab === t && s.tabActive]}>
            <Text style={[s.tabText, tab === t && s.tabTextActive]}>{t.charAt(0).toUpperCase()+t.slice(1)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Calculator */}
      {tab === 'calculator' && (
        <View style={s.card}>
          {f('purchasePrice','Purchase price (£)')}
          {f('monthlyRent',  'Monthly rent (£)')}
          {f('annualCosts',  'Annual costs (£)')}
          {f('mortgageRate', 'Mortgage rate (%)')}
          {f('ltvPct',       'LTV (%)')}
          {f('holdingYears', 'Holding years')}
          {f('capitalGrowth','Capital growth (%/yr)')}
          <TouchableOpacity style={[s.btn, loading && { opacity: 0.6 }]} onPress={runCalc} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Calculate ROI</Text>}
          </TouchableOpacity>
        </View>
      )}

      {tab === 'calculator' && result && (
        <View style={s.card}>
          <View style={[s.ratingBadge, { backgroundColor: result.rating === 'Good' || result.rating === 'Excellent' ? '#f0fdf4' : '#fffbeb' }]}>
            <Text style={[s.ratingText, { color: result.rating === 'Good' || result.rating === 'Excellent' ? '#15803d' : '#92400e' }]}> {result.rating}</Text>
          </View>
          <Row label="Gross yield"      value={`${result.grossYield}%`}            color="#10b981" />
          <Row label="Net yield"        value={`${result.netYield}%`}              color="#10b981" />
          <Row label="IRR"              value={result.irr ? `${result.irr}%` : '—'} color={TEAL}   />
          <Row label="Cash-on-cash"     value={`${result.cocReturn}%`}             color={TEAL}   />
          <Row label="Annual cashflow"  value={`£${result.cashflow?.toLocaleString()}`} color={result.cashflow > 0 ? '#10b981' : '#ef4444'} />
          <Row label="Monthly mortgage" value={`£${result.monthlyMortgage?.toLocaleString()}/mo`} />
          <Row label="Deposit required" value={`£${result.deposit?.toLocaleString()}`} />
          <Row label="Exit value"       value={`£${result.exitValue?.toLocaleString()}`} />
          {result.assessment && (
            <View style={s.assessBox}>
              <Text style={s.assessLabel}> Kiki AI</Text>
              <Text style={s.assessText}>{result.assessment}</Text>
            </View>
          )}
        </View>
      )}

      {/* Portfolio */}
      {tab === 'portfolio' && (
        <View>
          {portfolio?.count > 0 && (
            <View style={[s.card, { marginBottom: 12 }]}>
              <Row label="Saved analyses"   value={String(portfolio.count)} />
              <Row label="Total invested"   value={`£${portfolio.totalInvested?.toLocaleString()}`} />
              <Row label="Avg gross yield"  value={`${portfolio.avgGrossYield}%`} color="#10b981" />
              <Row label="Projected profit" value={`£${portfolio.totalProjectedProfit?.toLocaleString()}`} color={TEAL} />
            </View>
          )}
          {(portfolio?.analyses ?? []).map((a: any) => (
            <View key={a.id} style={[s.card, { marginBottom: 10 }]}>
              <Text style={s.cardTitle}>£{Number(a.purchasePrice).toLocaleString()} property</Text>
              <Row label="Gross yield"  value={`${a.result?.grossYield ?? '—'}%`} color="#10b981" />
              <Row label="Monthly rent" value={`£${Number(a.monthlyRent).toLocaleString()}`} />
              <Row label="IRR"          value={a.result?.irr ? `${a.result.irr}%` : '—'} color={TEAL} />
            </View>
          ))}
          {(!portfolio?.analyses || portfolio.analyses.length === 0) && (
            <View style={s.empty}><Text style={s.emptyIcon}></Text><Text style={s.emptyTitle}>No saved analyses</Text><Text style={s.emptyText}>Use the calculator to analyse a property.</Text></View>
          )}
        </View>
      )}

      {/* Yield index */}
      {tab === 'yields' && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Top UK Rental Yields by City</Text>
          {yieldList.map((y: any, i: number) => (
            <View key={y.city} style={s.yieldRow}>
              <Text style={s.yieldRank}>#{i+1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.yieldCity}>{y.city}</Text>
                <Text style={s.yieldMeta}>Avg rent £{y.avgRent?.toLocaleString()}/mo · {y.listings} listings</Text>
              </View>
              <Text style={s.yieldPct}>{y.grossYield}%</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:         { flex: 1, backgroundColor: '#f8fafc' },
  tabs:         { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 14, padding: 3, gap: 2, borderWidth: 1, borderColor: '#e2e8f0' },
  tab:          { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center' },
  tabActive:    { backgroundColor: TEAL },
  tabText:      { fontSize: 12, fontWeight: '600', color: '#64748b' },
  tabTextActive:{ color: '#fff' },
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle:    { fontSize: 14, fontWeight: '700', color: NAVY, marginBottom: 12 },
  field:        { marginBottom: 12 },
  lbl:          { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 5 },
  input:        { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, padding: 11, fontSize: 15, color: '#0f172a' },
  btn:          { backgroundColor: TEAL, borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 8 },
  btnText:      { color: '#fff', fontWeight: '700', fontSize: 15 },
  row:          { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  rowLabel:     { fontSize: 13, color: '#64748b' },
  rowVal:       { fontSize: 13, fontWeight: '700' },
  ratingBadge:  { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, marginBottom: 12 },
  ratingText:   { fontSize: 12, fontWeight: '700' },
  assessBox:    { backgroundColor: '#f0fdfa', borderRadius: 12, padding: 12, marginTop: 12, borderWidth: 1, borderColor: '#99f6e4' },
  assessLabel:  { fontSize: 11, fontWeight: '700', color: '#0e7490', marginBottom: 4 },
  assessText:   { fontSize: 12, color: '#134e4a', lineHeight: 18 },
  empty:        { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyIcon:    { fontSize: 36 },
  emptyTitle:   { fontSize: 14, fontWeight: '700', color: NAVY },
  emptyText:    { fontSize: 12, color: '#64748b', textAlign: 'center' },
  yieldRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', gap: 10 },
  yieldRank:    { fontSize: 12, fontWeight: '700', color: '#94a3b8', width: 24 },
  yieldCity:    { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  yieldMeta:    { fontSize: 11, color: '#94a3b8', marginTop: 1 },
  yieldPct:     { fontSize: 16, fontWeight: '800', color: '#10b981' },
});
