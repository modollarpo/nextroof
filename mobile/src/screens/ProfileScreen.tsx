import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Switch } from 'react-native';
import { useAuthStore } from '../stores/auth.store';
import { WEB_URL } from '../lib/config';

const TEAL = '#0E7490'; const NAVY = '#0F2942';

function MenuItem({ icon, label, onPress, danger = false, rightEl }: { icon: string; label: string; onPress?: () => void; danger?: boolean; rightEl?: React.ReactNode }) {
  return (
    <TouchableOpacity style={s.menuItem} onPress={onPress} activeOpacity={0.7}>
      <Text style={s.menuIcon}>{icon}</Text>
      <Text style={[s.menuLabel, danger && { color: '#dc2626' }]}>{label}</Text>
      {rightEl ?? <Text style={s.chevron}>›</Text>}
    </TouchableOpacity>
  );
}

export default function ProfileScreen({ navigation }: any) {
  const { user, logout } = useAuthStore();

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'U';
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'User';
  const roleLabel = (user?.role ?? 'user').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const handleLogout = () => Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Sign Out', style: 'destructive', onPress: logout },
  ]);

  return (
    <ScrollView style={s.root}>
      {/* Avatar header */}
      <View style={s.header}>
        <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
        <Text style={s.name}>{fullName}</Text>
        <Text style={s.email}>{user?.email}</Text>
        <View style={s.roleBadge}><Text style={s.roleText}>{roleLabel}</Text></View>
      </View>

      {/* Account */}
      <View style={s.group}>
        <Text style={s.groupTitle}>Account</Text>
        <MenuItem icon="" label="Personal details"  onPress={() => navigation.navigate('PersonalDetails')} />
        <MenuItem icon="" label="Security & MFA"    onPress={() => navigation.navigate('Security')} />
        <MenuItem icon="" label="Notification prefs" onPress={() => navigation.navigate('NotificationPrefs')} />
        <MenuItem icon="" label="Region & currency"  onPress={() => navigation.navigate('RegionSettings')} />
      </View>

      {/* Subscription */}
      <View style={s.group}>
        <Text style={s.groupTitle}>Subscription</Text>
        <MenuItem icon="" label="Current plan"      onPress={() => navigation.navigate('Billing')} />
        <MenuItem icon="" label="Usage & limits"    onPress={() => navigation.navigate('Usage')} />
      </View>

      {/* Support */}
      <View style={s.group}>
        <Text style={s.groupTitle}>Support</Text>
        <MenuItem icon="" label="Help centre"        onPress={() => require('react-native').Linking.openURL(`${WEB_URL}/help`)} />
        <MenuItem icon="" label="Contact support"    onPress={() => require('react-native').Linking.openURL('mailto:support@nextroof.co.uk')} />
        <MenuItem icon="" label="Rate the app"       onPress={() => {}} />
        <MenuItem icon="" label="Privacy policy"     onPress={() => require('react-native').Linking.openURL(`${WEB_URL}/privacy`)} />
        <MenuItem icon="" label="Terms of service"   onPress={() => require('react-native').Linking.openURL(`${WEB_URL}/terms`)} />
      </View>

      {/* Sign out */}
      <View style={s.group}>
        <MenuItem icon="" label="Sign out" onPress={handleLogout} danger />
      </View>

      <Text style={s.version}>NextRoof v3.0.0 · {user?.role} · {user?.agencyId?.slice(0, 8)}</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: '#f8fafc' },
  header:     { backgroundColor: NAVY, alignItems: 'center', paddingTop: 48, paddingBottom: 28 },
  avatar:     { width: 80, height: 80, borderRadius: 40, backgroundColor: TEAL, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: '#fff', fontSize: 28, fontWeight: '800' },
  name:       { color: '#fff', fontSize: 18, fontWeight: '700' },
  email:      { color: 'rgba(255,255,255,0.55)', fontSize: 13, marginTop: 2 },
  roleBadge:  { marginTop: 8, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 99 },
  roleText:   { color: '#fff', fontSize: 12, fontWeight: '600' },
  group:      { backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' },
  groupTitle: { fontSize: 11, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8, padding: 14, paddingBottom: 4 },
  menuItem:   { flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: 1, borderTopColor: '#f1f5f9', gap: 12 },
  menuIcon:   { fontSize: 18, width: 24, textAlign: 'center' },
  menuLabel:  { flex: 1, fontSize: 14, color: '#0f172a', fontWeight: '500' },
  chevron:    { fontSize: 18, color: '#cbd5e1' },
  version:    { textAlign: 'center', color: '#94a3b8', fontSize: 11, marginTop: 20, marginBottom: 40 },
});
