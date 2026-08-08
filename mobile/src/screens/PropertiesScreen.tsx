import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

interface Property {
  id: string;
  addressLine1: string;
  askingPrice: number;
  currencySymbol: string;
  bedrooms: number;
  propertyType: string;
  status: string;
  city: string;
}

export default function PropertiesScreen({ navigation }: any) {
  const [search, setSearch] = useState('');
  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['properties', search],
    queryFn: () => api.get(`/properties/search?q=${encodeURIComponent(search)}&limit=20`).then(r => r.data),
    staleTime: 60_000,
  });

  const results: Property[] = data?.results ?? [];

  return (
    <View style={s.container}>
      <TextInput style={s.search} placeholder="Search properties…" placeholderTextColor="#94a3b8"
        value={search} onChangeText={setSearch} />
      {isLoading ? (
        <View style={s.center}><ActivityIndicator color="#0E7490" size="large" /></View>
      ) : error ? (
        <View style={s.center}>
          <Text style={s.emoji}>⚠</Text>
          <Text style={s.errorTitle}>Failed to load properties</Text>
          <Text style={s.errorBody}>Pull down to retry or check your connection.</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={i => i.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0E7490" />}
          contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={s.card} onPress={() => navigation.navigate('PropertyDetail', { id: item.id })} activeOpacity={0.8}>
              <View style={s.cardHeader}>
                <Text style={s.address} numberOfLines={1}>{item.addressLine1}</Text>
                <Text style={s.price}>{item.currencySymbol}{Number(item.askingPrice).toLocaleString()}</Text>
              </View>
              <View style={s.metaRow}>
                <Text style={s.meta}>{item.bedrooms} bed · {item.propertyType}{item.city ? ` · ${item.city}` : ''}</Text>
                <View style={[s.badge, { backgroundColor: item.status === 'available' ? '#f0fdf4' : '#fef9c3' }]}>
                  <Text style={[s.badgeText, { color: item.status === 'available' ? '#15803d' : '#854d0e' }]}>{item.status}</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.center}>
              <Text style={s.emoji}>{search ? '🔍' : '🏠'}</Text>
              <Text style={s.emptyTitle}>{search ? 'No matching properties' : 'No properties yet'}</Text>
              <Text style={s.emptyBody}>{search ? 'Try a different search term.' : 'Properties will appear here once available.'}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  search: { margin: 16, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderRadius: 12, fontSize: 15, borderWidth: 1.5, borderColor: '#e2e8f0', color: '#0f172a' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#0f2942', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  address: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0f172a', marginRight: 8 },
  price: { fontSize: 15, fontWeight: '700', color: '#0E7490' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { fontSize: 12, color: '#64748b' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  badgeText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  emoji: { fontSize: 32, marginBottom: 12 },
  errorTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  errorBody: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  emptyBody: { fontSize: 13, color: '#64748b', textAlign: 'center' },
});
