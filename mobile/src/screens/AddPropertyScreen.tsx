import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { propertyApi } from '../lib/api';

const TEAL = '#0E7490', NAVY = '#0F2942';

const LISTING_OPTIONS = [
  { label: 'Rental', value: 'rental' },
  { label: 'Lettings', value: 'lettings' },
  { label: 'For Sale', value: 'sale' },
];

const PROPERTY_TYPES = [
  { label: 'House', value: 'house' },
  { label: 'Flat', value: 'flat' },
  { label: 'Bungalow', value: 'bungalow' },
  { label: 'Maisonette', value: 'maisonette' },
  { label: 'Land', value: 'land' },
  { label: 'Commercial', value: 'commercial' },
];

export default function AddPropertyScreen({ navigation }: any) {
  const [listingType, setListingType] = useState('rental');
  const [propertyType, setPropertyType] = useState('house');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [price, setPrice] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!addressLine1.trim() || !city.trim() || !postcode.trim() || !price) {
      setError('Address, city, postcode and price are required');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await propertyApi.create({
        listingType,
        propertyType,
        bedrooms: bedrooms ? Number(bedrooms) : 0,
        bathrooms: bathrooms ? Number(bathrooms) : 1,
        price: Number(price),
        currency: 'GBP',
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        postcode: postcode.trim().toUpperCase(),
        countryCode: 'GB',
        regionCode: 'GB',
        lat: 51.5,
        lon: -0.12,
        description: description.trim() || undefined,
      });
      navigation.goBack();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to create property');
    } finally {
      setLoading(false);
    }
  };

  const renderChips = (options: { label: string; value: string }[], selected: string, onSelect: (v: string) => void) => (
    <View style={s.chipRow}>
      {options.map(o => (
        <TouchableOpacity
          key={o.value}
          style={[s.chip, selected === o.value && s.chipActive]}
          onPress={() => onSelect(o.value)}
        >
          <Text style={[s.chipText, selected === o.value && s.chipTextActive]}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <Text style={s.title}>Add Property</Text>
          <TouchableOpacity onPress={() => navigation.goBack()}><Text style={s.cancel}>Cancel</Text></TouchableOpacity>
        </View>

        {!!error && <View style={s.errBox}><Text style={s.errText}>{error}</Text></View>}

        <View style={s.card}>
          <Text style={s.sectionTitle}>Listing Type</Text>
          {renderChips(LISTING_OPTIONS, listingType, setListingType)}

          <Text style={s.sectionTitle}>Property Type</Text>
          {renderChips(PROPERTY_TYPES, propertyType, setPropertyType)}

          <View style={s.row}>
            <View style={s.half}>
              <Text style={s.lbl}>Bedrooms</Text>
              <TextInput style={s.input} value={bedrooms} onChangeText={setBedrooms} keyboardType="number-pad" placeholder="2" placeholderTextColor="#94a3b8" />
            </View>
            <View style={s.half}>
              <Text style={s.lbl}>Bathrooms</Text>
              <TextInput style={s.input} value={bathrooms} onChangeText={setBathrooms} keyboardType="number-pad" placeholder="1" placeholderTextColor="#94a3b8" />
            </View>
          </View>

          <Text style={s.lbl}>Price (£)</Text>
          <TextInput style={s.input} value={price} onChangeText={setPrice} keyboardType="number-pad" placeholder="250000" placeholderTextColor="#94a3b8" />

          <Text style={s.lbl}>Address</Text>
          <TextInput style={s.input} value={addressLine1} onChangeText={setAddressLine1} placeholder="1 High Street" placeholderTextColor="#94a3b8" />

          <View style={s.row}>
            <View style={s.half}>
              <Text style={s.lbl}>City</Text>
              <TextInput style={s.input} value={city} onChangeText={setCity} placeholder="London" placeholderTextColor="#94a3b8" />
            </View>
            <View style={s.half}>
              <Text style={s.lbl}>Postcode</Text>
              <TextInput style={s.input} value={postcode} onChangeText={setPostcode} placeholder="SW1A 1AA" placeholderTextColor="#94a3b8" autoCapitalize="characters" />
            </View>
          </View>

          <Text style={s.lbl}>Description (optional)</Text>
          <TextInput style={[s.input, s.textArea]} value={description} onChangeText={setDescription} multiline numberOfLines={3} placeholder="Describe your property..." placeholderTextColor="#94a3b8" />

          <TouchableOpacity style={[s.btn, loading && { opacity: 0.7 }]} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Submit for Review</Text>}
          </TouchableOpacity>
          <Text style={s.hint}>Properties are created as draft and reviewed by the agency before going live.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { paddingBottom: 40 },
  header: { backgroundColor: NAVY, paddingTop: 56, paddingHorizontal: 16, paddingBottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: '#fff' },
  cancel: { fontSize: 15, fontWeight: '600', color: TEAL },
  errBox: { backgroundColor: '#FEF2F2', marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#FECACA' },
  errText: { fontSize: 13, color: '#DC2626' },
  card: { backgroundColor: '#fff', margin: 16, borderRadius: 16, padding: 20, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#ECFEFF', borderColor: TEAL },
  chipText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  chipTextActive: { color: TEAL },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  lbl: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 5, marginTop: 12 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0F172A' },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  btn: { backgroundColor: NAVY, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  btnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  hint: { fontSize: 11, color: '#94A3B8', textAlign: 'center', marginTop: 8 },
});
