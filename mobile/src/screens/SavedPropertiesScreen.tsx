import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { propertyApi, api } from '../lib/api';

const TEAL = '#0E7490'; const NAVY = '#0F2942';

export default function SavedPropertiesScreen({ navigation }: any) {
  const qc = useQueryClient();
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['saved-properties'],
    queryFn: () => api.get('/properties/saved?page=1').then(r => r.data),
    staleTime: 60_000,
  });
  const properties: any[] = data?.results ?? [];

  const unsave = useMutation({
    mutationFn: (id: string) => propertyApi.unsave(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['saved-properties'] }),
  });

  const sym = (p: any) => p.currency === 'NGN' ? '₦' : '£';

  return (
    <View style={s.root}>
      <FlatList data={properties} keyExtractor={i => i.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={TEAL} />}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.card} onPress={() => navigation.navigate('PropertyDetail', { id: item.id })} activeOpacity={0.85}>
            <View style={s.img}><Text style={s.imgEmoji}></Text></View>
            <View style={s.info}>
              <Text style={s.price}>{sym(item)}{Number(item.rentAmount || item.price || 0).toLocaleString()}{item.listingType === 'rent' ? '/mo' : ''}</Text>
              <Text style={s.address} numberOfLines={1}>{item.addressLine1}</Text>
              <Text style={s.meta}>{item.city} · {item.bedrooms ?? 0} bed · {item.propertyType}</Text>
            </View>
            <TouchableOpacity onPress={() => unsave.mutate(item.id)} style={s.heartBtn}>
              <Text style={s.heart}>❤️</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyIcon}></Text>
            <Text style={s.emptyTitle}>No saved properties</Text>
            <Text style={s.emptySub}>Tap the heart on any listing to save it here.</Text>
            <TouchableOpacity style={s.browseBtn} onPress={() => navigation.navigate('Search')}>
              <Text style={s.browseBtnText}>Browse Properties</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: '#f8fafc' },
  card:       { backgroundColor: '#fff', borderRadius: 16, flexDirection: 'row', overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0' },
  img:        { width: 90, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  imgEmoji:   { fontSize: 30 },
  info:       { flex: 1, padding: 12 },
  price:      { fontSize: 16, fontWeight: '800', color: NAVY },
  address:    { fontSize: 13, color: '#374151', marginTop: 2 },
  meta:       { fontSize: 11, color: '#94a3b8', marginTop: 3, textTransform: 'capitalize' },
  heartBtn:   { padding: 14, justifyContent: 'center' },
  heart:      { fontSize: 22 },
  empty:      { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32, gap: 8 },
  emptyIcon:  { fontSize: 48, marginBottom: 4 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: NAVY },
  emptySub:   { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 20 },
  browseBtn:  { marginTop: 12, backgroundColor: TEAL, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  browseBtnText:{ color: '#fff', fontWeight: '700', fontSize: 14 },
});
