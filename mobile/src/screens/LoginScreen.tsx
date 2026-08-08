import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
  Animated, Linking,
} from 'react-native';
import { useAuthStore } from '../stores/auth.store';
import { API_BASE } from '../lib/config';

const NAVY = '#0F2942';
const TEAL = '#0E7490';

export default function LoginScreen({ navigation }: any) {
  const { login } = useAuthStore();
  const [email,   setEmail]   = useState('');
  const [password,setPassword]= useState('');
  const [showPw,  setShowPw]  = useState(false);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const shake = useRef(new Animated.Value(0)).current;

  const doShake = () => Animated.sequence([
    Animated.timing(shake, { toValue: 10,  duration: 50, useNativeDriver: true }),
    Animated.timing(shake, { toValue: -10, duration: 50, useNativeDriver: true }),
    Animated.timing(shake, { toValue: 10,  duration: 50, useNativeDriver: true }),
    Animated.timing(shake, { toValue: 0,   duration: 50, useNativeDriver: true }),
  ]).start();

  const handleLogin = async () => {
    if (!email.trim() || !password) { setError('Please enter email and password'); doShake(); return; }
    setError(''); setLoading(true);
    try {
      const data = await login(email.trim().toLowerCase(), password);
      if (data?.mfaRequired) navigation.navigate('MFA', { challengeToken: data.challengeToken });
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Invalid credentials');
      doShake();
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <View style={s.logo}><Text style={s.logoText}>NR</Text></View>
          <Text style={s.brand}>NextRoof</Text>
          <Text style={s.tagline}>Property management, reimagined</Text>
        </View>

        <Animated.View style={[s.card, { transform: [{ translateX: shake }] }]}>
          <Text style={s.title}>Welcome back</Text>
          {!!error && <View style={s.errBox}><Text style={s.errText}>{error}</Text></View>}

          <Text style={s.lbl}>Email</Text>
          <TextInput style={s.input} placeholder="you@agency.com" placeholderTextColor="#94a3b8"
            value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />

          <Text style={s.lbl}>Password</Text>
          <View style={s.pwRow}>
            <TextInput style={[s.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]}
              placeholder="••••••••" placeholderTextColor="#94a3b8"
              value={password} onChangeText={setPassword} secureTextEntry={!showPw}
              returnKeyType="done" onSubmitEditing={handleLogin} />
            <TouchableOpacity onPress={() => setShowPw(v => !v)} style={{ padding: 8 }}>
              <Text>{showPw ? '' : ''}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={[s.btn, loading && { opacity: 0.7 }]} onPress={handleLogin} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Sign In</Text>}
          </TouchableOpacity>

          <View style={s.divider}><View style={s.line} /><Text style={s.orText}>or</Text><View style={s.line} /></View>

          <TouchableOpacity style={s.googleBtn} onPress={() => Linking.openURL(`${API_BASE}/auth/google`)} activeOpacity={0.85}>
            <Text style={s.googleG}>G</Text>
            <Text style={s.googleTxt}>Continue with Google</Text>
          </TouchableOpacity>

          <View style={s.regRow}>
            <Text style={s.regTxt}>No account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={s.link}>Request access</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
        <Text style={s.footer}>© {new Date().getFullYear()} NextRoof Ltd · SOC 2 Certified</Text>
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
  lblRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link:      { fontSize: 13, color: TEAL, fontWeight: '600' },
  input:     { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#0f172a', backgroundColor: '#f8fafc', marginBottom: 14 },
  pwRow:     { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, backgroundColor: '#f8fafc', paddingRight: 4, marginBottom: 14 },
  btn:       { backgroundColor: TEAL, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  divider:   { flexDirection: 'row', alignItems: 'center', marginVertical: 18, gap: 10 },
  line:      { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  orText:    { fontSize: 12, color: '#94a3b8' },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 14, paddingVertical: 14 },
  googleG:   { fontSize: 18, fontWeight: '800', color: '#4285F4' },
  googleTxt: { fontSize: 15, fontWeight: '600', color: '#374151' },
  regRow:    { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  regTxt:    { fontSize: 13, color: '#64748b' },
  footer:    { textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 11, marginTop: 20, marginBottom: 10 },
});
