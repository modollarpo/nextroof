import React, { useState } from 'react';
import { View, Text, ScrollView, Switch, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuthStore } from '../stores/auth.store';

const TEAL = '#0E7490', NAVY = '#0F2942';

export default function SettingsScreen({ navigation }: any) {
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const [notifs, setNotifs] = useState({ rent: true, maintenance: true, leads: true, docs: true });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Settings</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Profile summary */}
        <View style={s.profileCard}>
          <View style={s.avatar}><Text style={s.avatarText}>{(user?.firstName?.[0] ?? user?.email?.[0] ?? 'U').toUpperCase()}</Text></View>
          <View>
            <Text style={s.name}>{user?.firstName ? `${user.firstName} ${user.lastName}` : user?.email}</Text>
            <Text style={s.role}>{user?.role?.replace(/_/g, ' ')}</Text>
          </View>
        </View>

        {/* Notifications */}
        <Text style={s.section}>Notifications</Text>
        {([['rent', 'Rent reminders'], ['maintenance', 'Maintenance updates'], ['leads', 'New leads'], ['docs', 'Document signatures']] as const).map(([k, l]) => (
          <View key={k} style={s.row}>
            <Text style={s.rowLabel}>{l}</Text>
            <Switch value={notifs[k]} onValueChange={v => setNotifs(p => ({...p, [k]: v}))} trackColor={{ false: '#E2E8F0', true: TEAL }} thumbColor="#fff" />
          </View>
        ))}

        {/* Account */}
        <Text style={s.section}>Account</Text>
        {[['Change password', () => {}], ['Two-factor authentication', () => {}], ['Privacy settings', () => {}], ['Download my data', () => {}]].map(([l, fn]) => (
          <TouchableOpacity key={l as string} onPress={fn as any} style={s.row}>
            <Text style={s.rowLabel}>{l as string}</Text>
            <Text style={s.chevron}>›</Text>
          </TouchableOpacity>
        ))}

        {/* Support */}
        <Text style={s.section}>Support</Text>
        {[['Help centre', () => {}], ['Contact support', () => {}], ['Terms of service', () => {}], ['Privacy policy', () => {}]].map(([l, fn]) => (
          <TouchableOpacity key={l as string} onPress={fn as any} style={s.row}>
            <Text style={s.rowLabel}>{l as string}</Text>
            <Text style={s.chevron}>›</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity onPress={logout} style={s.logoutBtn}>
          <Text style={s.logoutText}>Sign out</Text>
        </TouchableOpacity>
        <Text style={s.version}>nextroof v1.0.0 · NDLS v1.0</Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: NAVY, paddingTop: 56, paddingHorizontal: 16, paddingBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  profileCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  avatar: { width: 52, height: 52, borderRadius: 14, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  name: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  role: { fontSize: 12, color: '#64748B', marginTop: 2, textTransform: 'capitalize' },
  section: { fontSize: 11, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 20, marginBottom: 8, marginLeft: 4 },
  row: { backgroundColor: '#fff', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  rowLabel: { fontSize: 14, color: '#0F172A', fontWeight: '500' },
  chevron: { fontSize: 18, color: '#94A3B8' },
  logoutBtn: { marginTop: 24, backgroundColor: '#FEF2F2', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#FECACA' },
  logoutText: { fontSize: 15, fontWeight: '700', color: '#EF4444' },
  version: { textAlign: 'center', color: '#CBD5E1', fontSize: 11, marginTop: 16 },
});
