import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { authApi } from '../lib/api';
import { useAuthStore } from '../stores/auth.store';

const NAVY = '#0F2942';
const TEAL = '#0E7490';

const ROLES = [
  { value: 'agent',      label: 'Estate Agent',  desc: 'List and manage properties' },
  { value: 'tenant',     label: 'Tenant',         desc: 'Find and manage your rental' },
  { value: 'landlord',   label: 'Landlord',       desc: 'Manage your portfolio' },
  { value: 'investor',   label: 'Investor',       desc: 'Analyse yields and build portfolio' },
  { value: 'buyer',      label: 'Buyer',          desc: 'Search and track properties' },
  { value: 'contractor', label: 'Contractor',     desc: 'Receive and complete jobs' },
];

export default function RegisterScreen({ navigation }: any) {
  const { setUser } = useAuthStore();
  const [step, setStep]       = useState<'role' | 'form'>('role');
  const [role, setRole]       = useState('agent');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName]   = useState('');
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleRegister = async () => {
    if (!email.trim() || !password || password.length < 8) {
      setError('Please enter a valid email and password (min 8 chars)');
      return;
    }
    setError(''); setLoading(true);
    try {
      const data = await authApi.register({ email: email.trim().toLowerCase(), password, role, firstName, lastName });
      if (data.user) setUser(data.user);
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Registration failed');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <View style={s.logo}><Text style={s.logoText}>NR</Text></View>
          <Text style={s.brand}>NextRoof</Text>
          <Text style={s.tagline}>Create your account</Text>
        </View>

        {!!error && <View style={s.errBox}><Text style={s.errText}>{error}</Text></View>}

        {step === 'role' ? (
          <View style={s.card}>
            <Text style={s.title}>I am a...</Text>
            {ROLES.map(r => (
              <TouchableOpacity key={r.value} style={[s.roleCard, role === r.value && s.roleCardActive]} onPress={() => setRole(r.value)}>
                <View style={[s.radio, role === r.value && s.radioActive]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.roleLabel}>{r.label}</Text>
                  <Text style={s.roleDesc}>{r.desc}</Text>
                </View>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={s.btn} onPress={() => setStep('form')}>
              <Text style={s.btnText}>Continue</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={s.card}>
            <Text style={s.title}>Your details</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.lbl}>First name</Text>
                <TextInput style={s.input} value={firstName} onChangeText={setFirstName} placeholder="John" placeholderTextColor="#94a3b8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.lbl}>Last name</Text>
                <TextInput style={s.input} value={lastName} onChangeText={setLastName} placeholder="Doe" placeholderTextColor="#94a3b8" />
              </View>
            </View>
            <Text style={s.lbl}>Email</Text>
            <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="you@email.com" placeholderTextColor="#94a3b8" autoCapitalize="none" keyboardType="email-address" />
            <Text style={s.lbl}>Password</Text>
            <TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="Min 8 characters" placeholderTextColor="#94a3b8" secureTextEntry />
            <TouchableOpacity style={[s.btn, loading && { opacity: 0.7 }]} onPress={handleRegister} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Create account</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setStep('role')}>
              <Text style={s.backText}>Back</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={s.regRow}>
          <Text style={s.regTxt}>Already have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={s.link}>Sign in</Text>
          </TouchableOpacity>
        </View>
        <Text style={s.footer}>© {new Date().getFullYear()} NextRoof Ltd</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:      { flex: 1, backgroundColor: NAVY },
  scroll:    { flexGrow: 1, padding: 20, paddingTop: 80 },
  header:    { alignItems: 'center', marginBottom: 28 },
  logo:      { width: 64, height: 64, borderRadius: 18, backgroundColor: TEAL, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  logoText:  { color: '#fff', fontSize: 22, fontWeight: '900' },
  brand:     { color: '#fff', fontSize: 26, fontWeight: '800' },
  tagline:   { color: 'rgba(255,255,255,0.45)', fontSize: 13, marginTop: 4 },
  card:      { backgroundColor: '#fff', borderRadius: 24, padding: 22 },
  title:     { fontSize: 20, fontWeight: '800', color: NAVY, marginBottom: 18 },
  errBox:    { backgroundColor: '#fef2f2', borderRadius: 10, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#fecaca' },
  errText:   { color: '#dc2626', fontSize: 13 },
  lbl:       { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input:     { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#0f172a', backgroundColor: '#f8fafc', marginBottom: 14 },
  btn:       { backgroundColor: TEAL, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  roleCard:  { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#e2e8f0', marginBottom: 10 },
  roleCardActive: { borderColor: TEAL, backgroundColor: '#f0fdfa' },
  radio:     { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#cbd5e1' },
  radioActive: { borderColor: TEAL, backgroundColor: TEAL },
  roleLabel: { fontSize: 14, fontWeight: '700', color: NAVY },
  roleDesc:  { fontSize: 12, color: '#64748b', marginTop: 1 },
  backText:  { textAlign: 'center', color: TEAL, fontSize: 14, fontWeight: '600', marginTop: 12 },
  regRow:    { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  regTxt:    { fontSize: 13, color: '#64748b' },
  link:      { fontSize: 13, color: TEAL, fontWeight: '600' },
  footer:    { textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 11, marginTop: 20, marginBottom: 10 },
});
