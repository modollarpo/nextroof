import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, ActivityIndicator } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import { FieldHelp, InlineHint, SectionGuide, KikiBadge } from '../components/HelpTooltip';

export default function KikiScreen() {
  const [propertyId, setPropertyId] = useState('');
  const [result, setResult] = useState<any>(null);

  const valuate = useMutation({
    mutationFn: (id: string) => api.get(`/kiki/valuation/${id}`).then(r => r.data),
    onSuccess: setResult,
  });

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View style={s.card}>
        <Text style={s.heading}> AI Valuation</Text>
        <TextInput style={s.input} placeholder="Enter property ID…" placeholderTextColor="#94a3b8"
          value={propertyId} onChangeText={setPropertyId} />
        <TouchableOpacity style={s.btn} onPress={() => valuate.mutate(propertyId)} disabled={!propertyId || valuate.isPending}>
          {valuate.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Run Valuation</Text>}
        </TouchableOpacity>
      </View>

      {result && (
        <View style={s.card}>
          <Text style={s.heading}>Kiki AVM Result</Text>
          {[
            ['Estimated Value',   result.estimatedValue   ? `${result.currencySymbol}${result.estimatedValue.toLocaleString()}` : '—'],
            ['Confidence',        result.confidenceScore  ? `${Math.round(result.confidenceScore * 100)}%` : '—'],
            ['Rental Estimate',   result.rentalEstimate   ? `${result.currencySymbol}${result.rentalEstimate.toLocaleString()}/mo` : '—'],
            ['Market Trend',      result.marketTrend      ?? '—'],
            ['Comparable Sales',  result.comparableSales  ?? '—'],
          ].map(([label, val]) => (
            <View key={label as string} style={s.row}>
              <Text style={s.rowLabel}>{label}</Text>
              <Text style={s.rowVal}>{val}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={s.card}>
        <Text style={s.heading}> Market Insights</Text>
        <Text style={s.body}>Connect a property to get Kiki AI market trend analysis, fraud risk scoring, and pricing recommendations.</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  heading: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  input: { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, padding: 12, fontSize: 14, color: '#0f172a', marginBottom: 10 },
  btn: { backgroundColor: '#0e7490', borderRadius: 12, padding: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  rowLabel: { fontSize: 13, color: '#64748b' },
  rowVal: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  body: { fontSize: 13, color: '#64748b', lineHeight: 20 },
});
