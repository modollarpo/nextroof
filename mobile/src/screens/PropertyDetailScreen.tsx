import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Linking, ActivityIndicator, Alert } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { propertyApi, api } from '../lib/api';

const TEAL = '#0E7490'; const NAVY = '#0F2942';

export default function PropertyDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const qc = useQueryClient();
  const [saved, setSaved] = useState(false);

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', id],
    queryFn:  () => propertyApi.getOne(id),
    staleTime: 120_000,
  });

  const { data: valuation } = useQuery({
    queryKey: ['valuation', id],
    queryFn:  () => api.get(`/kiki/valuation/${id}`).then(r => r.data),
    staleTime: 300_000,
    enabled: !!property,
  });

  const saveToggle = useMutation({
    mutationFn: () => saved ? propertyApi.unsave(id) : propertyApi.save(id),
    onSuccess: () => { setSaved(v => !v); qc.invalidateQueries({ queryKey: ['saved-properties'] }); },
  });

  const requestViewing = () => Alert.alert('Request Viewing', 'Your viewing request will be sent to the agent.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Send Request', onPress: () => api.post('/crm/viewings', { propertyId: id }).then(() => Alert.alert(' Sent', 'The agent will confirm shortly.')) },
  ]);

  if (isLoading) return <View style={s.center}><ActivityIndicator color={TEAL} size="large" /></View>;
  if (!property) return <View style={s.center}><Text>Property not found</Text></View>;

  const sym = property.currency === 'NGN' ? '₦' : property.currency === 'GHS' ? '₵' : property.currency === 'ZAR' ? 'R' : '£';
  const price = Number(property.rentAmount || property.price || 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={s.root}>
        {/* Image placeholder */}
        <View style={s.imagePlaceholder}>
          <Text style={s.imageEmoji}></Text>
          {property.virtualTourUrl && (
            <TouchableOpacity style={s.tourBtn} onPress={() => Linking.openURL(property.virtualTourUrl)}>
              <Text style={s.tourBtnText}> Virtual Tour</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={s.saveBtn} onPress={() => saveToggle.mutate()}>
            <Text style={s.saveBtnText}>{saved ? '❤️' : ''}</Text>
          </TouchableOpacity>
        </View>

        <View style={s.body}>
          {/* Price & address */}
          <View style={s.priceRow}>
            <Text style={s.price}>{sym}{price.toLocaleString()}{property.listingType === 'rent' ? '/mo' : ''}</Text>
            <View style={s.listingBadge}>
              <Text style={s.listingBadgeText}>{property.listingType === 'rent' ? 'To Rent' : 'For Sale'}</Text>
            </View>
          </View>
          <Text style={s.address}>{[property.addressLine1, property.city, property.postcode].filter(Boolean).join(', ')}</Text>

          {/* Key facts */}
          <View style={s.factsRow}>
            {[
              { icon: '', label: `${property.bedrooms ?? 0} Beds`     },
              { icon: '', label: `${property.bathrooms ?? 0} Baths`    },
              { icon: '', label: property.floorAreaSqm ? `${property.floorAreaSqm}m²` : 'N/A' },
              { icon: '', label: (property.propertyType ?? 'Property').replace(/_/g,' ') },
            ].map(f => (
              <View key={f.label} style={s.factCard}>
                <Text style={s.factIcon}>{f.icon}</Text>
                <Text style={s.factLabel}>{f.label}</Text>
              </View>
            ))}
          </View>

          {/* Description */}
          {property.description && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>About this property</Text>
              <Text style={s.description}>{property.description}</Text>
            </View>
          )}

          {/* Features */}
          {property.features?.length > 0 && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>Features</Text>
              <View style={s.featuresList}>
                {property.features.map((f: string) => (
                  <View key={f} style={s.featureItem}>
                    <Text style={s.featureDot}>✓</Text>
                    <Text style={s.featureText}>{f}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Kiki AI valuation */}
          {valuation && (
            <View style={s.kikiCard}>
              <Text style={s.kikiTitle}> Kiki AI Analysis</Text>
              <View style={s.kikiRow}>
                <Text style={s.kikiLabel}>Estimated value</Text>
                <Text style={s.kikiVal}>{sym}{Number(valuation.estimatedValue ?? 0).toLocaleString()}</Text>
              </View>
              <View style={s.kikiRow}>
                <Text style={s.kikiLabel}>Rental estimate</Text>
                <Text style={s.kikiVal}>{sym}{Number(valuation.rentalEstimate ?? 0).toLocaleString()}/mo</Text>
              </View>
              <View style={s.kikiRow}>
                <Text style={s.kikiLabel}>Market trend</Text>
                <Text style={[s.kikiVal, { color: valuation.marketTrend === 'rising' ? '#10b981' : '#f59e0b' }]}>{valuation.marketTrend ?? '—'}</Text>
              </View>
              <View style={s.kikiRow}>
                <Text style={s.kikiLabel}>Confidence</Text>
                <Text style={s.kikiVal}>{valuation.confidenceScore ? `${Math.round(valuation.confidenceScore * 100)}%` : '—'}</Text>
              </View>
            </View>
          )}

          {/* Compliance */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Compliance</Text>
            <View style={s.factsRow}>
              {property.epcRating && <View style={s.complianceBadge}><Text style={s.complianceText}>EPC {property.epcRating}</Text></View>}
              {property.councilTaxBand && <View style={s.complianceBadge}><Text style={s.complianceText}>Council Tax {property.councilTaxBand}</Text></View>}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Fixed CTA */}
      <View style={s.cta}>
        <TouchableOpacity style={s.ctaBtn} onPress={requestViewing} activeOpacity={0.85}>
          <Text style={s.ctaBtnText}>  Request Viewing</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.ctaBtnSecondary} activeOpacity={0.85}
          onPress={() => api.post('/messaging/conversations', { participantIds: [property.agentId], context: { type: 'lead', title: property.addressLine1 } })}>
          <Text style={s.ctaBtnSecondaryText}>  Message Agent</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root:               { flex: 1, backgroundColor: '#f8fafc' },
  center:             { flex: 1, alignItems: 'center', justifyContent: 'center' },
  imagePlaceholder:   { height: 240, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  imageEmoji:         { fontSize: 64 },
  tourBtn:            { position: 'absolute', bottom: 12, left: 12, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99 },
  tourBtnText:        { color: '#fff', fontSize: 12, fontWeight: '600' },
  saveBtn:            { position: 'absolute', top: 12, right: 12, width: 40, height: 40, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  saveBtnText:        { fontSize: 20 },
  body:               { padding: 16 },
  priceRow:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  price:              { fontSize: 26, fontWeight: '900', color: NAVY },
  listingBadge:       { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  listingBadgeText:   { color: '#2563eb', fontSize: 12, fontWeight: '700' },
  address:            { fontSize: 14, color: '#64748b', marginBottom: 16 },
  factsRow:           { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  factCard:           { backgroundColor: '#fff', borderRadius: 12, padding: 12, alignItems: 'center', flex: 1, minWidth: 70, borderWidth: 1, borderColor: '#e2e8f0' },
  factIcon:           { fontSize: 20, marginBottom: 4 },
  factLabel:          { fontSize: 11, fontWeight: '600', color: '#374151', textAlign: 'center', textTransform: 'capitalize' },
  section:            { marginBottom: 20 },
  sectionTitle:       { fontSize: 14, fontWeight: '700', color: NAVY, marginBottom: 10 },
  description:        { fontSize: 14, color: '#475569', lineHeight: 22 },
  featuresList:       { gap: 6 },
  featureItem:        { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  featureDot:         { color: TEAL, fontWeight: '700', fontSize: 14 },
  featureText:        { fontSize: 13, color: '#374151', flex: 1 },
  kikiCard:           { backgroundColor: '#f0fdfa', borderRadius: 14, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: '#99f6e4' },
  kikiTitle:          { fontSize: 14, fontWeight: '700', color: NAVY, marginBottom: 12 },
  kikiRow:            { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#d1fae5' },
  kikiLabel:          { fontSize: 13, color: '#64748b' },
  kikiVal:            { fontSize: 13, fontWeight: '700', color: NAVY },
  complianceBadge:    { backgroundColor: '#f0fdf4', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#bbf7d0' },
  complianceText:     { fontSize: 12, color: '#15803d', fontWeight: '600' },
  cta:                { flexDirection: 'row', padding: 16, paddingBottom: 32, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0', gap: 10 },
  ctaBtn:             { flex: 1, backgroundColor: TEAL, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  ctaBtnText:         { color: '#fff', fontWeight: '700', fontSize: 15 },
  ctaBtnSecondary:    { flex: 1, backgroundColor: '#f0fdfa', borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5, borderColor: '#99f6e4' },
  ctaBtnSecondaryText:{ color: TEAL, fontWeight: '700', fontSize: 15 },
});
