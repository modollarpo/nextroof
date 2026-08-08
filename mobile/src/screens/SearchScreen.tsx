import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Image } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { propertyApi } from '../lib/api';

const TEAL = '#0E7490'; const NAVY = '#0F2942';
const TYPES = ['Any','Flat','House','Bungalow','Studio','Commercial'];
const BEDS  = ['Any','1','2','3','4','5+'];

export default function SearchScreen({ navigation }: any) {
  const [q,      setQ]      = useState('');
  const [type,   setType]   = useState('Any');
  const [beds,   setBeds]   = useState('Any');
  const [minP,   setMinP]   = useState('');
  const [maxP,   setMaxP]   = useState('');
  const [intent, setIntent] = useState<'rent'|'buy'>('rent');
  const [showFilters, setShowFilters] = useState(false);

  const params: Record<string,any> = { q, listingType: intent, limit: 20 };
  if (type !== 'Any') params.propertyType = type.toLowerCase();
  if (beds !== 'Any') params.minBeds = parseInt(beds);
  if (minP) params.minPrice = parseInt(minP);
  if (maxP) params.maxPrice = parseInt(maxP);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['search', params],
    queryFn:  () => propertyApi.search(params),
    staleTime: 60_000,
    enabled: q.length >= 2 || !!params.propertyType,
  });
  const results: any[] = data?.results ?? [];

  const sym = (p: any) => p.currency === 'NGN' ? '₦' : p.currency === 'GHS' ? '₵' : '£';

  return (
    <View style={s.root}>
      {/* Search bar */}
      <View style={s.searchBar}>
        <View style={s.intentToggle}>
          {(['rent','buy'] as const).map(i => (
            <TouchableOpacity key={i} onPress={() => setIntent(i)} style={[s.intentBtn, intent === i && s.intentActive]}>
              <Text style={[s.intentText, intent === i && { color: '#fff' }]}>{i.charAt(0).toUpperCase()+i.slice(1)}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={s.inputRow}>
          <Text style={s.searchIcon}></Text>
          <TextInput style={s.input} placeholder="City, postcode or address…" placeholderTextColor="#94a3b8"
            value={q} onChangeText={setQ} returnKeyType="search" />
          {(isFetching || isLoading) && <ActivityIndicator color={TEAL} style={{ marginRight: 8 }} />}
          <TouchableOpacity onPress={() => setShowFilters(v => !v)} style={[s.filterBtn, showFilters && s.filterBtnActive]}>
            <Text style={[s.filterBtnText, showFilters && { color: '#fff' }]}>Filters</Text>
          </TouchableOpacity>
        </View>

        {showFilters && (
          <View style={s.filters}>
            <Text style={s.filterLabel}>Property type</Text>
            <FlatList horizontal data={TYPES} keyExtractor={i => i} showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingBottom: 10 }}
              renderItem={({ item }) => (
                <TouchableOpacity onPress={() => setType(item)} style={[s.chip, type === item && s.chipActive]}>
                  <Text style={[s.chipText, type === item && { color: '#fff' }]}>{item}</Text>
                </TouchableOpacity>
              )} />
            <Text style={s.filterLabel}>Min bedrooms</Text>
            <FlatList horizontal data={BEDS} keyExtractor={i => i} showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingBottom: 10 }}
              renderItem={({ item }) => (
                <TouchableOpacity onPress={() => setBeds(item)} style={[s.chip, beds === item && s.chipActive]}>
                  <Text style={[s.chipText, beds === item && { color: '#fff' }]}>{item}</Text>
                </TouchableOpacity>
              )} />
            <View style={s.priceRow}>
              <TextInput style={[s.priceInput, { marginRight: 8 }]} placeholder="Min price" placeholderTextColor="#94a3b8"
                value={minP} onChangeText={setMinP} keyboardType="numeric" />
              <TextInput style={s.priceInput} placeholder="Max price" placeholderTextColor="#94a3b8"
                value={maxP} onChangeText={setMaxP} keyboardType="numeric" />
            </View>
          </View>
        )}
      </View>

      {/* Results */}
      <FlatList
        data={results}
        keyExtractor={i => i.id}
        contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 60 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.card} onPress={() => navigation.navigate('PropertyDetail', { id: item.id })} activeOpacity={0.85}>
            <View style={s.cardImgPlaceholder}>
              <Text style={s.cardImgEmoji}></Text>
              <View style={[s.listingTypeBadge, { backgroundColor: item.listingType === 'rent' ? '#eff6ff' : '#f0fdf4' }]}>
                <Text style={[s.listingTypeTxt, { color: item.listingType === 'rent' ? '#2563eb' : '#15803d' }]}>
                  {item.listingType === 'rent' ? 'To Rent' : 'For Sale'}
                </Text>
              </View>
            </View>
            <View style={s.cardBody}>
              <Text style={s.cardPrice}>{sym(item)}{Number(item.rentAmount || item.price || 0).toLocaleString()}{item.listingType === 'rent' ? '/mo' : ''}</Text>
              <Text style={s.cardAddress} numberOfLines={1}>{item.addressLine1}</Text>
              <Text style={s.cardMeta}>{item.city} · {item.bedrooms ?? 0} bed · {item.propertyType}</Text>
              <View style={s.cardFooter}>
                {item.epcRating && <View style={s.epcBadge}><Text style={s.epcText}>EPC {item.epcRating}</Text></View>}
                {item.virtualTourUrl && <Text style={s.tourBadge}> Virtual Tour</Text>}
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          q.length < 2 ? (
            <View style={s.hint}><Text style={s.hintIcon}></Text><Text style={s.hintText}>Enter a location to search properties</Text></View>
          ) : !isLoading ? (
            <View style={s.hint}><Text style={s.hintIcon}></Text><Text style={s.hintText}>No properties found for "{q}"</Text></View>
          ) : null
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  root:            { flex: 1, backgroundColor: '#f8fafc' },
  searchBar:       { backgroundColor: '#fff', padding: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  intentToggle:    { flexDirection: 'row', backgroundColor: '#f1f5f9', borderRadius: 10, padding: 3, marginBottom: 10, alignSelf: 'flex-start', gap: 2 },
  intentBtn:       { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 8 },
  intentActive:    { backgroundColor: TEAL },
  intentText:      { fontSize: 13, fontWeight: '600', color: '#64748b' },
  inputRow:        { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1.5, borderColor: '#e2e8f0', paddingLeft: 10 },
  searchIcon:      { fontSize: 14, marginRight: 4 },
  input:           { flex: 1, paddingVertical: 12, fontSize: 15, color: '#0f172a' },
  filterBtn:       { margin: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9, backgroundColor: '#f1f5f9' },
  filterBtnActive: { backgroundColor: TEAL },
  filterBtnText:   { fontSize: 12, fontWeight: '600', color: '#374151' },
  filters:         { marginTop: 12 },
  filterLabel:     { fontSize: 12, fontWeight: '600', color: '#64748b', marginBottom: 6 },
  chip:            { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: '#f1f5f9' },
  chipActive:      { backgroundColor: TEAL },
  chipText:        { fontSize: 12, fontWeight: '600', color: '#374151' },
  priceRow:        { flexDirection: 'row', marginTop: 4 },
  priceInput:      { flex: 1, borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, padding: 10, fontSize: 14, color: '#0f172a' },
  card:            { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0' },
  cardImgPlaceholder:{ height: 160, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  cardImgEmoji:    { fontSize: 48 },
  listingTypeBadge:{ position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  listingTypeTxt:  { fontSize: 11, fontWeight: '700' },
  cardBody:        { padding: 14 },
  cardPrice:       { fontSize: 20, fontWeight: '800', color: NAVY, marginBottom: 2 },
  cardAddress:     { fontSize: 14, fontWeight: '600', color: '#374151' },
  cardMeta:        { fontSize: 12, color: '#64748b', marginTop: 2, textTransform: 'capitalize' },
  cardFooter:      { flexDirection: 'row', gap: 8, marginTop: 8 },
  epcBadge:        { backgroundColor: '#f0fdf4', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  epcText:         { fontSize: 11, color: '#15803d', fontWeight: '600' },
  tourBadge:       { fontSize: 11, color: TEAL, fontWeight: '600' },
  hint:            { alignItems: 'center', paddingTop: 80, gap: 8 },
  hintIcon:        { fontSize: 40 },
  hintText:        { fontSize: 14, color: '#94a3b8', textAlign: 'center' },
});
