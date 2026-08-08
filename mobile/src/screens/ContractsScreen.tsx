import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, RefreshControl, Linking, Platform,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { SectionGuide, FieldHelp } from '../components/HelpTooltip';

const C = { navy:'#0B1F33', teal:'#14B8A6', white:'#FFFFFF', slate50:'#F8FAFC', slate200:'#E2E8F0', slate500:'#64748B', slate900:'#0F172A' };

const STATUS: Record<string, { label:string; color:string; bg:string }> = {
  draft:    { label:'Draft',    color:'#64748B', bg:'#F1F5F9' },
  pending:  { label:'Pending',  color:'#D97706', bg:'#FFFBEB' },
  executed: { label:'Signed',   color:'#059669', bg:'#F0FDF4' },
  void:     { label:'Void',     color:'#DC2626', bg:'#FEF2F2' },
};

export default function ContractsScreen() {
  const [filter, setFilter] = useState<string>('all');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['contracts', filter],
    queryFn: () => api.get(`/contracts?limit=30${filter !== 'all' ? '&status=' + filter : ''}`).then(r => r.data.results ?? r.data),
  });

  const FILTERS = [
    { key: 'all',      label: 'All' },
    { key: 'pending',  label: 'Pending' },
    { key: 'executed', label: 'Signed' },
    { key: 'draft',    label: 'Drafts' },
  ];

  return (
    <View style={s.root}>
      <FlatList
        data={data ?? []}
        keyExtractor={i => i.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={C.teal}/>}
        ListHeaderComponent={() => (
          <View style={s.header}>
            <Text style={s.title}>Contracts</Text>
            <Text style={s.sub}>Digital agreements · Blockchain verified</Text>
            <SectionGuide
              title="Digital contracts"
              body="Every signed contract is anchored to the Polygon blockchain. Both parties can verify authenticity independently — no printing needed."
            />
            <View style={s.filters}>
              {FILTERS.map(f => (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setFilter(f.key)}
                  style={[s.filterBtn, filter === f.key && s.filterActive]}
                >
                  <Text style={[s.filterText, filter === f.key && s.filterTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        renderItem={({ item }: any) => {
          const st = STATUS[item.status] ?? STATUS.draft;
          return (
            <TouchableOpacity
              style={s.card}
              onPress={() => item.documentUrl && Linking.openURL(item.documentUrl)}
              activeOpacity={0.8}
            >
              <View style={s.cardRow}>
                <View style={s.cardLeft}>
                  <View style={s.typeRow}>
                    <Text style={s.type}>{item.type?.replace(/_/g, ' ') ?? 'Contract'}</Text>
                    <View style={[s.badge, { backgroundColor: st.bg }]}>
                      <Text style={[s.badgeText, { color: st.color }]}>{st.label}</Text>
                    </View>
                  </View>
                  <Text style={s.prop} numberOfLines={1}>
                    {item.propertyAddress ?? item.property?.address ?? 'Property'}
                  </Text>
                  <Text style={s.date}>
                    {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : ''}
                  </Text>
                </View>
                <View style={s.actions}>
                  {item.status === 'executed' && (
                    <View style={s.chainBadge}>
                      <Ionicons name="checkmark-circle" size={12} color={C.teal}/>
                      <Text style={s.chainText}>On-chain</Text>
                    </View>
                  )}
                  {item.documentUrl && (
                    <TouchableOpacity onPress={() => Linking.openURL(item.documentUrl)}>
                      <Ionicons name="document-text-outline" size={20} color={C.teal}/>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={{ paddingBottom: 32 }}
        ListEmptyComponent={() => !isLoading ? (
          <View style={s.empty}>
            <Ionicons name="document-outline" size={48} color={C.slate200}/>
            <Text style={s.emptyText}>No contracts yet</Text>
          </View>
        ) : null}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root:            { flex: 1, backgroundColor: '#F8FAFC' },
  header:          { padding: 20, paddingBottom: 4 },
  title:           { fontSize: 24, fontWeight: '800', color: C.navy, letterSpacing: -0.5, marginBottom: 2 },
  sub:             { fontSize: 13, color: C.slate500, marginBottom: 12 },
  filters:         { flexDirection: 'row', gap: 8, marginBottom: 8 },
  filterBtn:       { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: C.slate200 },
  filterActive:    { backgroundColor: C.navy, borderColor: C.navy },
  filterText:      { fontSize: 13, fontWeight: '600', color: C.slate500 },
  filterTextActive:{ color: C.white },
  card:            { backgroundColor: C.white, marginHorizontal: 16, marginBottom: 8, borderRadius: 14, padding: 14, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardRow:         { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardLeft:        { flex: 1 },
  typeRow:         { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  type:            { fontSize: 14, fontWeight: '700', color: C.navy, textTransform: 'capitalize' },
  badge:           { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  badgeText:       { fontSize: 11, fontWeight: '700' },
  prop:            { fontSize: 12, color: C.slate500, marginBottom: 2 },
  date:            { fontSize: 11, color: C.slate500 },
  actions:         { alignItems: 'flex-end', gap: 8 },
  chainBadge:      { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#F0FDFA', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  chainText:       { fontSize: 10, fontWeight: '700', color: C.teal },
  empty:           { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText:       { fontSize: 14, color: C.slate500 },
});
