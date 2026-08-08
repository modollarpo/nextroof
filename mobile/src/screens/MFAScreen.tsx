import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/auth.store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TEAL = '#0E7490';
const NAVY = '#0F2942';

export default function MFAScreen({ route, navigation }: any) {
  const { challengeToken } = route.params ?? {};
  const { setUser }        = useAuthStore();
  const [code,    setCode]    = useState('');
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const inputRef = useRef<TextInput>(null);

  const handleVerify = async () => {
    if (code.length !== 6) { setError('Enter the 6-digit code from your authenticator app'); return; }
    setError(''); setLoading(true);
    try {
      const res = await api.post('/auth/mfa/verify', { challengeToken, totpCode: code });
      if (res.data.accessToken) {
        await AsyncStorage.setItem('nr:at', res.data.accessToken);
        if (res.data.refreshToken) await AsyncStorage.setItem('nr:rt', res.data.refreshToken);
      }
      if (res.data.user) setUser(res.data.user);
      // Navigation handled by App.tsx re-render
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Invalid code. Please try again.');
      setCode('');
      inputRef.current?.focus();
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={s.inner}>
        <View style={s.iconWrap}><Text style={s.icon}></Text></View>
        <Text style={s.title}>Two-Factor Auth</Text>
        <Text style={s.sub}>Enter the 6-digit code from your authenticator app (Google Authenticator, Authy, 1Password).</Text>

        {!!error && <View style={s.errBox}><Text style={s.errText}>{error}</Text></View>}

        {/* Code input — large single field */}
        <TextInput
          ref={inputRef}
          style={s.codeInput}
          placeholder="000000"
          placeholderTextColor="#cbd5e1"
          value={code}
          onChangeText={v => setCode(v.replace(/\D/g,'').slice(0,6))}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          onSubmitEditing={handleVerify}
          textAlign="center"
        />

        <Text style={s.hint}>Code refreshes every 30 seconds</Text>

        <TouchableOpacity
          style={[s.btn, (code.length !== 6 || loading) && s.btnDisabled]}
          onPress={handleVerify}
          disabled={code.length !== 6 || loading}
          activeOpacity={0.85}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>Verify →</Text>}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.replace('Login')} style={s.backBtn}>
          <Text style={s.backText}>← Back to sign in</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:      { flex: 1, backgroundColor: NAVY },
  inner:     { flex: 1, padding: 24, paddingTop: 80, alignItems: 'center' },
  iconWrap:  { width: 80, height: 80, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  icon:      { fontSize: 36 },
  title:     { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 10, textAlign: 'center' },
  sub:       { color: 'rgba(255,255,255,0.55)', fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 24, maxWidth: 300 },
  errBox:    { backgroundColor: 'rgba(239,68,68,0.15)', borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)', width: '100%' },
  errText:   { color: '#fca5a5', fontSize: 13, textAlign: 'center' },
  codeInput: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 16, paddingVertical: 18, fontSize: 36, fontWeight: '800', color: '#fff', letterSpacing: 16, width: '100%', marginBottom: 8 },
  hint:      { color: 'rgba(255,255,255,0.35)', fontSize: 12, marginBottom: 24 },
  btn:       { backgroundColor: TEAL, borderRadius: 14, paddingVertical: 16, alignItems: 'center', width: '100%' },
  btnDisabled:{ opacity: 0.45 },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  backBtn:   { marginTop: 20, padding: 8 },
  backText:  { color: 'rgba(255,255,255,0.45)', fontSize: 14 },
});
