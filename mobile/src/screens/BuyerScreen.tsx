import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, FlatList } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { propertyApi, api } from '../lib/api';

const TEAL = '#0E7490'; const NAVY = '#0F2942';

export default function BuyerScreen({ navigation }: any) {
  const [tab, setTab] = useState<'search'|'mortgage'>('search');
  const [q, setQ] = useState('');
  const [minBeds, setMinBeds] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [mortForm, setMortForm] = useState({ income: '65000', deposit: '50000', propValue: '300000', term: '25' });
  const [mortResult, setMortResult] = useState<any>(null);
  const [mortLoading, setMortLoading] = useState(false);
  const [products, setProducts] = useState<any[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['buyer-search', q, minBeds, maxPrice],
    queryFn: () => propertyApi.search({ q, listingType: 'buy', minBeds: minBeds || undefined, maxPrice: maxPrice || undefined, limit: 20 }),
    enabled: q.length >= 2,
    staleTime: 60_000,
  });
  const results: any[] = data?.results ?? [];

  const calcAffordability = async () => {
    setMortLoading(true);
    try {
      const [afford, prods] = await Promise.all([
        api.post('/mortgage/affordability', {
          annualIncome: parseFloat(mortForm.income),
          depositAmount: parseFloat(mortForm.deposit),
          propertyValue: parseFloat(mortForm.propValue),
          termYears: parseInt(mortForm.term),
        }).then(r => r.data),
        api.get(`/mortgage/products?propertyValue=${mortForm.propValue}&depositAmount=${mortForm.deposit}&termYears=${mortForm.term}`).then(r => r.data),
      ]);
      setMortResult(afford);
      setProducts(Array.isArray(prods) ? prods.slice(0, 5) : []);
    } catch {} finally { setMortLoading(false); }
  };

  return (
    <View style={s.root}>
      {/* Tabs */}
      <View style={s.tabs}>
        {([['search','Property Search'],['mortgage','Mortgage']] as const).map(([k,l]) => (
          <TouchableOpacity key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabActive]}>
            <Text style={[s.tabText, tab === k && s.tabTextActive]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'search' && (
        <View style={{ flex: 1 }}>
          <View style={s.searchBar}>
            <TextInput style={s.searchInput} placeholder="City, postcode…" placeholderTextColor="#94a3b8"
              value={q} onChangeText={setQ} />
          </View>
          <View style={s.filterRow}>
            <TextInput style={s.filterInput} placeholder="Min beds" placeholderTextColor="#94a3b8"
              value={minBeds} onChangeText={setMinBeds} keyboardType="numeric" />
            <TextInput style={s.filterInput} placeholder="Max price" placeholderTextColor="#94a3b8"
              value={maxPrice} onChangeText={setMaxPrice} keyboardType="numeric" />
          </View>
          {isLoading && <ActivityIndicator color={TEAL} style={{ marginTop: 20 }} />}
          <FlatList data={results} keyExtractor={i => i.id}
            contentContainerStyle={{ padding: 12, gap: 10 }}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.card} onPress={() => navigation.navigate('PropertyDetail', { id: item.id })} activeOpacity={0.85}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={s.price}>£{Number(item.price || item.askingPrice || 0).toLocaleString()}</Text>
                  <View style={s.saleBadge}><Text style={s.saleBadgeText}>For Sale</Text></View>
                </View>
                <Text style={s.addr} numberOfLines={1}>{item.addressLine1}</Text>
                <Text style={s.meta}>{item.city} · {item.bedrooms ?? 0} bed · {item.propertyType}</Text>
              </TouchableOpacity>
            )}
            ListEmptyComponent={q.length < 2 ? <Text style={s.hint}>Enter a location to find properties for sale</Text> : null}
          />
        </View>
      )}

      {tab === 'mortgage' && (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
          <View style={s.card}>
            <Text style={s.sectionTitle}>Affordability Check</Text>
            {[
              ['income',   'Annual income (£)'],
              ['deposit',  'Deposit (£)'],
              ['propValue','Property value (£)'],
              ['term',     'Mortgage term (years)'],
            ].map(([k, l]) => (
              <View key={k} style={s.field}>
                <Text style={s.lbl}>{l}</Text>
                <TextInput style={s.input} keyboardType="decimal-pad"
                  value={(mortForm as any)[k]}
                  onChangeText={v => setMortForm(f => ({ ...f, [k]: v }))} />
              </View>
            ))}
            <TouchableOpacity style={[s.btn, mortLoading && { opacity: 0.6 }]} onPress={calcAffordability} disabled={mortLoading}>
              {mortLoading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Check Affordability</Text>}
            </TouchableOpacity>
          </View>

          {mortResult && (
            <View style={s.card}>
              <View style={[s.verdictBadge, { backgroundColor: mortResult.isAffordable ? '#f0fdf4' : '#fffbeb' }]}>
                <Text style={[s.verdictText, { color: mortResult.isAffordable ? '#15803d' : '#92400e' }]}>{mortResult.verdict}</Text>
              </View>
              {[
                ['Max loan (4.5x)',         `£${mortResult.maxLoan4_5x?.toLocaleString()}`],
                ['Loan needed',             `£${mortResult.loanNeeded?.toLocaleString()}`],
                ['Monthly stress payment',  `£${mortResult.monthlyStressPayment?.toLocaleString()}`],
                ['LTV',                     `${mortResult.ltv}%`],
              ].map(([k, v]) => (
                <View key={k as string} style={s.row}>
                  <Text style={s.rowLbl}>{k}</Text>
                  <Text style={s.rowVal}>{v}</Text>
                </View>
              ))}
            </View>
          )}

          {products.length > 0 && (
            <View style={s.card}>
              <Text style={s.sectionTitle}>Best Mortgage Products</Text>
              {products.map(p => (
                <View key={p.lenderId} style={s.productRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.lenderName}>{p.lenderName}</Text>
                    <Text style={s.productName}>{p.productName} · {p.rate}%</Text>
                  </View>
                  <Text style={s.monthlyPmt}>£{p.monthlyPayment?.toLocaleString()}<Text style={s.pmtSuffix}>/mo</Text></Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:         { flex: 1, backgroundColor: '#f8fafc' },
  tabs:         { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  tab:          { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive:    { borderBottomWidth: 2, borderBottomColor: TEAL },
  tabText:      { fontSize: 13, fontWeight: '600', color: '#94a3b8' },
  tabTextActive:{ color: TEAL },
  searchBar:    { padding: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  searchInput:  { backgroundColor: '#f1f5f9', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#0f172a' },
  filterRow:    { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 10, backgroundColor: '#fff' },
  filterInput:  { flex: 1, backgroundColor: '#f8fafc', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, padding: 9, fontSize: 14, color: '#0f172a' },
  card:         { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  price:        { fontSize: 18, fontWeight: '800', color: NAVY },
  saleBadge:    { backgroundColor: '#f0fdf4', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  saleBadgeText:{ fontSize: 10, fontWeight: '700', color: '#15803d' },
  addr:         { fontSize: 13, color: '#374151', marginTop: 2 },
  meta:         { fontSize: 11, color: '#94a3b8', marginTop: 2, textTransform: 'capitalize' },
  hint:         { textAlign: 'center', color: '#94a3b8', paddingTop: 60, fontSize: 13 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: NAVY, marginBottom: 12 },
  field:        { marginBottom: 10 },
  lbl:          { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 5 },
  input:        { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, padding: 11, fontSize: 15, color: '#0f172a' },
  btn:          { backgroundColor: TEAL, borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 4 },
  btnText:      { color: '#fff', fontWeight: '700', fontSize: 15 },
  verdictBadge: { borderRadius: 10, padding: 10, marginBottom: 12 },
  verdictText:  { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  row:          { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  rowLbl:       { fontSize: 13, color: '#64748b' },
  rowVal:       { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  productRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  lenderName:   { fontSize: 13, fontWeight: '700', color: NAVY },
  productName:  { fontSize: 11, color: '#64748b', marginTop: 1 },
  monthlyPmt:   { fontSize: 16, fontWeight: '800', color: TEAL },
  pmtSuffix:    { fontSize: 11, fontWeight: '400', color: '#64748b' },
});
