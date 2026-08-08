import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

const TEAL = '#0E7490', NAVY = '#0F2942';
const CATEGORIES = ['tenancy','compliance','contracts','invoices','kyc'];

export default function DocumentsScreen() {
  const [cat, setCat] = useState('tenancy');

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['docs-mobile', cat],
    queryFn: () => api.get(`/contracts?limit=30`).then(r => r.data.results ?? r.data),
    staleTime: 60_000,
  });
  const docs: any[] = Array.isArray(data) ? data : [];

  const statusColor = (s: string) => s === 'signed' || s === 'executed' ? '#10B981' : s === 'pending' || s === 'draft' ? '#F59E0B' : '#EF4444';

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Documents</Text>
      </View>
      <View style={s.catBar}>
        <FlatList horizontal data={CATEGORIES} keyExtractor={i => i} showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => setCat(item)} style={[s.catChip, cat===item&&s.catChipActive]}>
              <Text style={[s.catText, cat===item&&s.catTextActive]}>{item.charAt(0).toUpperCase()+item.slice(1)}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
      {isLoading ? (
        <View style={s.center}><ActivityIndicator color={TEAL} size="large" /></View>
      ) : error ? (
        <View style={s.center}>
          <Text style={s.emoji}>⚠</Text>
          <Text style={s.msgTitle}>Documents unavailable</Text>
          <Text style={s.msgBody}>Pull down to retry.</Text>
        </View>
      ) : (
        <FlatList data={docs} keyExtractor={i => i.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={TEAL} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 32, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={s.center}>
              <Text style={s.emoji}>📄</Text>
              <Text style={s.msgTitle}>No documents found</Text>
              <Text style={s.msgBody}>Documents will appear here once generated.</Text>
            </View>
          }
          renderItem={({ item: doc }) => (
            <View style={s.card}>
              <View style={s.iconBox}><Text style={s.iconText}></Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{doc.name ?? doc.type ?? doc.documentType ?? cat}</Text>
                {doc.blockchainTx && <Text style={s.hash} numberOfLines={1}>⛓ {doc.blockchainTx.slice(0,16)}…</Text>}
              </View>
              <View style={[s.statusDot, { backgroundColor: statusColor(doc.status) }]} />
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
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  catBar: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  catChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 99, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  catChipActive: { backgroundColor: TEAL, borderColor: TEAL },
  catText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  catTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  iconBox: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 18 },
  name: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  hash: { fontSize: 10, color: '#94A3B8', fontFamily: 'monospace', marginTop: 2 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  emoji: { fontSize: 32, marginBottom: 12 },
  msgTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  msgBody: { fontSize: 13, color: '#64748b', textAlign: 'center' },
});
