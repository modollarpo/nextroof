import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, TextInput, Platform,
} from 'react-native';
import MapView, { Marker, Circle, PROVIDER_GOOGLE } from 'react-native-maps';
import { useQuery } from '@tanstack/react-query';
import { propertyApi } from '../lib/api';

const TEAL = '#0E7490';
const NAVY = '#0F2942';

export default function MapSearchScreen({ navigation }: any) {
  const mapRef = useRef<MapView>(null);
  const [region, setRegion] = useState({
    latitude: 51.5074, longitude: -0.1278,
    latitudeDelta: 0.08, longitudeDelta: 0.08,
  });
  const [intent,   setIntent]   = useState<'rent' | 'buy'>('rent');
  const [selected, setSelected] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['map-search', region.latitude.toFixed(3), region.longitude.toFixed(3), intent],
    queryFn: () => propertyApi.search({
      lat:         region.latitude,
      lng:         region.longitude,
      radius:      5,
      listingType: intent,
      limit:       50,
    }),
    staleTime: 60_000,
  });
  const properties: any[] = data?.results ?? [];

  const sym = (p: any) => p.currency === 'NGN' ? '₦' : p.currency === 'GHS' ? '₵' : '£';
  const fmt  = (n: number) => n >= 1000 ? `${(n/1000).toFixed(0)}k` : String(n);

  return (
    <View style={s.root}>
      {/* Intent toggle */}
      <View style={s.topBar}>
        <View style={s.toggle}>
          {(['rent', 'buy'] as const).map(i => (
            <TouchableOpacity key={i} onPress={() => setIntent(i)}
              style={[s.toggleBtn, intent === i && s.toggleActive]}>
              <Text style={[s.toggleText, intent === i && { color: '#fff' }]}>
                {i === 'rent' ? 'To Rent' : 'For Sale'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={s.listBtn} onPress={() => navigation.navigate('Search')}>
          <Text style={s.listBtnText}>≡  List</Text>
        </TouchableOpacity>
      </View>

      {/* Map */}
      <MapView
        ref={mapRef}
        style={s.map}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={region}
        onRegionChangeComplete={setRegion}
        showsUserLocation
        showsCompass={false}
        showsMyLocationButton
      >
        {properties.map(p => p.lat && p.lng ? (
          <Marker
            key={p.id}
            coordinate={{ latitude: Number(p.lat), longitude: Number(p.lng) }}
            onPress={() => setSelected(p)}
            anchor={{ x: 0.5, y: 1 }}
          >
            <View style={[s.pin, selected?.id === p.id && s.pinSelected]}>
              <Text style={[s.pinText, selected?.id === p.id && { color: '#fff' }]}>
                {sym(p)}{fmt(Number(p.rentAmount || p.price || 0))}
              </Text>
            </View>
          </Marker>
        ) : null)}
      </MapView>

      {/* Loading overlay */}
      {isLoading && (
        <View style={s.loadingOverlay}>
          <ActivityIndicator color={TEAL} />
          <Text style={s.loadingText}>Searching…</Text>
        </View>
      )}

      {/* Results count */}
      {!isLoading && (
        <View style={s.countBadge}>
          <Text style={s.countText}>{properties.length} properties</Text>
        </View>
      )}

      {/* Selected property card */}
      {selected && (
        <TouchableOpacity
          style={s.card}
          onPress={() => navigation.navigate('PropertyDetail', { id: selected.id })}
          activeOpacity={0.92}
        >
          <TouchableOpacity style={s.closeBtn} onPress={() => setSelected(null)}>
            <Text style={s.closeText}>✕</Text>
          </TouchableOpacity>
          <View style={s.cardImg}><Text style={s.cardImgEmoji}></Text></View>
          <View style={s.cardInfo}>
            <Text style={s.cardPrice}>
              {sym(selected)}{Number(selected.rentAmount || selected.price || 0).toLocaleString()}
              {intent === 'rent' ? '/mo' : ''}
            </Text>
            <Text style={s.cardAddr} numberOfLines={1}>{selected.addressLine1}</Text>
            <Text style={s.cardMeta}>
              {selected.bedrooms ?? 0} bed · {selected.propertyType} · {selected.city}
            </Text>
            <Text style={s.cardCta}>View property →</Text>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1 },
  map:           { flex: 1 },
  topBar:        { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, flexDirection: 'row', alignItems: 'center', padding: 12, paddingTop: Platform.OS === 'ios' ? 52 : 12, gap: 8 },
  toggle:        { flex: 1, flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 3, gap: 2, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, elevation: 4 },
  toggleBtn:     { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  toggleActive:  { backgroundColor: TEAL },
  toggleText:    { fontSize: 13, fontWeight: '700', color: '#374151' },
  listBtn:       { backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, elevation: 3 },
  listBtnText:   { fontSize: 13, fontWeight: '600', color: NAVY },
  pin:           { backgroundColor: '#fff', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1.5, borderColor: TEAL, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, elevation: 3 },
  pinSelected:   { backgroundColor: TEAL },
  pinText:       { fontSize: 12, fontWeight: '700', color: TEAL },
  loadingOverlay:{ position: 'absolute', top: 100, alignSelf: 'center', backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, flexDirection: 'row', gap: 8, alignItems: 'center' },
  loadingText:   { fontSize: 13, color: '#475569' },
  countBadge:    { position: 'absolute', top: Platform.OS === 'ios' ? 110 : 76, alignSelf: 'center', backgroundColor: NAVY, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  countText:     { color: '#fff', fontSize: 12, fontWeight: '600' },
  card:          { position: 'absolute', bottom: 32, left: 16, right: 16, backgroundColor: '#fff', borderRadius: 18, flexDirection: 'row', overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, elevation: 8 },
  cardImg:       { width: 90, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  cardImgEmoji:  { fontSize: 30 },
  cardInfo:      { flex: 1, padding: 14 },
  cardPrice:     { fontSize: 18, fontWeight: '800', color: NAVY },
  cardAddr:      { fontSize: 13, color: '#374151', marginTop: 2 },
  cardMeta:      { fontSize: 11, color: '#94a3b8', marginTop: 2, textTransform: 'capitalize' },
  cardCta:       { fontSize: 12, color: TEAL, fontWeight: '700', marginTop: 6 },
  closeBtn:      { position: 'absolute', top: 10, right: 10, zIndex: 1, width: 24, height: 24, backgroundColor: '#f1f5f9', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  closeText:     { fontSize: 11, color: '#64748b', fontWeight: '700' },
});
