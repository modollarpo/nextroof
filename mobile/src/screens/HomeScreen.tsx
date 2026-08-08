import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/auth.store';
import { FieldHelp, InlineHint, SectionGuide, KikiBadge } from '../components/HelpTooltip';

const NAVY = '#0F2942';
const TEAL = '#0E7490';

function StatCard({ label, value, sub, color = TEAL }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <View style={[s.statCard, { borderTopColor: color, borderTopWidth: 3 }]}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
      {sub ? <Text style={s.statSub}>{sub}</Text> : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function HomeScreen({ navigation }: any) {
  const { user } = useAuthStore();
  const isAgent  = user?.role === 'agent' || user?.role === 'admin' || user?.role === 'super_admin';
  const isLandlord = user?.role === 'landlord';

  const { data: dash, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['dashboard', user?.role],
    queryFn: () => api.get('/crm/dashboard').then(r => r.data),
    staleTime: 60_000,
  });

  const { data: notifs } = useQuery({
    queryKey: ['notif-count'],
    queryFn: () => api.get('/notifications?limit=5').then(r => r.data),
    staleTime: 30_000,
  });
  const unread = (notifs?.results ?? []).filter((n: any) => !n.read).length;

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <ScrollView style={s.root} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={TEAL} />}>
      {/* Top bar */}
      <View style={s.topBar}>
        <View>
          <Text style={s.greeting}>{greeting()},</Text>
          <Text style={s.name}>{user?.firstName ?? user?.email?.split('@')[0] ?? 'there'} </Text>
        </View>
        <TouchableOpacity style={s.notifBtn} onPress={() => navigation.navigate('Notifications')}>
          <Text style={s.notifIcon}></Text>
          {unread > 0 && <View style={s.badge}><Text style={s.badgeText}>{unread}</Text></View>}
        </TouchableOpacity>
      </View>

      {/* Kiki insight banner */}
      <View style={s.kikiCard}>
        <Text style={s.kikiLabel}>✨ Kiki AI Insight</Text>
        <Text style={s.kikiText}>
          {isAgent
            ? 'You have hot leads due for follow-up today. Tap CRM to action them.'
            : isLandlord
            ? 'Your portfolio yield is tracking 4.2% this month. View analytics.'
            : 'Your next rent payment is due in 3 days. Tap Wallet to pay early.'}
        </Text>
        <TouchableOpacity onPress={() => navigation.navigate('Kiki')} style={s.kikiLink}>
          <Text style={s.kikiLinkText}>Open Kiki AI →</Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      {isLoading ? (
        <ActivityIndicator color={TEAL} style={{ marginTop: 20 }} />
      ) : isAgent ? (
        <Section title="Your Pipeline">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }}>
            <StatCard label="Hot Leads"       value={String(dash?.hotLeads ?? 0)}       color="#ef4444" />
            <StatCard label="Viewings Today"  value={String(dash?.viewingsToday ?? 0)}   color="#f59e0b" />
            <StatCard label="Live Listings"   value={String(dash?.activeListings ?? 0)}  color={TEAL}   />
            <StatCard label="Commission MTD"  value={`£${(dash?.commissionMtd ?? 0).toLocaleString()}`} color="#10b981" />
          </ScrollView>
        </Section>
      ) : isLandlord ? (
        <Section title="Portfolio Overview">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }}>
            <StatCard label="Properties"      value={String(dash?.totalProperties ?? 0)} />
            <StatCard label="Monthly Income"  value={`£${(dash?.monthlyIncome ?? 0).toLocaleString()}`} color="#10b981" />
            <StatCard label="Maintenance"     value={String(dash?.openMaintenance ?? 0)} color="#f59e0b" />
            <StatCard label="Gross Yield"     value={`${dash?.grossYield ?? 0}%`}         color="#6366f1" />
          </ScrollView>
        </Section>
      ) : (
        <Section title="My Tenancy">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }}>
            <StatCard label="Rent Due"        value={dash?.nextRent?.amount ? `£${dash.nextRent.amount}` : '—'} color="#ef4444" sub={dash?.nextRent?.dueDate} />
            <StatCard label="Tenancy Ends"    value={dash?.tenancyEndDate ?? '—'} />
            <StatCard label="Open Issues"     value={String(dash?.openMaintenance ?? 0)} color="#f59e0b" />
          </ScrollView>
        </Section>
      )}

      {/* Quick actions */}
      <Section title="Quick Actions">
        <View style={s.actionsGrid}>
          {(isAgent ? [
            { icon: '', label: 'New Lead',      screen: 'NewLead'      },
            { icon: '', label: 'Add Listing',   screen: 'NewProperty'  },
            { icon: '', label: 'Schedule',      screen: 'Viewings'     },
            { icon: '', label: 'Contract',      screen: 'Contracts'    },
            { icon: '', label: 'Search',        screen: 'Search'       },
            { icon: '', label: 'Kiki AI',       screen: 'Kiki'         },
          ] : [
            { icon: '', label: 'Pay Rent',      screen: 'Wallet'       },
            { icon: '', label: 'Report Issue',  screen: 'Maintenance'  },
            { icon: '', label: 'My Contract',   screen: 'Contracts'    },
            { icon: '', label: 'Search',        screen: 'Search'       },
            { icon: '', label: 'Messages',      screen: 'Messaging'    },
            { icon: '', label: 'My Tenancy',    screen: 'Tenancy'      },
          ]).map(action => (
            <TouchableOpacity
              key={action.label}
              style={s.actionBtn}
              onPress={() => navigation.navigate(action.screen)}
              activeOpacity={0.75}>
              <Text style={s.actionIcon}>{action.icon}</Text>
              <Text style={s.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Section>

      {/* Recent notifications */}
      {(notifs?.results ?? []).slice(0, 3).length > 0 && (
        <Section title="Recent Alerts">
          {(notifs.results as any[]).slice(0, 3).map((n: any) => (
            <View key={n.id} style={[s.notifItem, !n.read && s.notifUnread]}>
              <View style={{ flex: 1 }}>
                <Text style={s.notifTitle} numberOfLines={1}>{n.title}</Text>
                <Text style={s.notifBody} numberOfLines={2}>{n.body}</Text>
              </View>
              {!n.read && <View style={s.unreadDot} />}
            </View>
          ))}
          <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={s.seeAll}>
            <Text style={s.seeAllText}>See all notifications →</Text>
          </TouchableOpacity>
        </Section>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:         { flex: 1, backgroundColor: '#f8fafc' },
  topBar:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 16, backgroundColor: NAVY },
  greeting:     { color: 'rgba(255,255,255,0.6)', fontSize: 13 },
  name:         { color: '#fff', fontSize: 20, fontWeight: '800' },
  notifBtn:     { position: 'relative', padding: 8 },
  notifIcon:    { fontSize: 22 },
  badge:        { position: 'absolute', top: 4, right: 4, backgroundColor: '#ef4444', borderRadius: 99, width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  badgeText:    { color: '#fff', fontSize: 9, fontWeight: '700' },
  kikiCard:     { margin: 16, backgroundColor: '#f0fdfa', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#99f6e4' },
  kikiLabel:    { fontSize: 11, fontWeight: '700', color: '#0e7490', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  kikiText:     { fontSize: 13, color: '#134e4a', lineHeight: 20, marginBottom: 10 },
  kikiLink:     {},
  kikiLinkText: { fontSize: 13, color: TEAL, fontWeight: '700' },
  section:      { paddingHorizontal: 16, marginBottom: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10, marginTop: 16 },
  statCard:     { width: 130, backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  statValue:    { fontSize: 22, fontWeight: '800', color: NAVY },
  statLabel:    { fontSize: 11, color: '#64748b', marginTop: 2 },
  statSub:      { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  actionsGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionBtn:    { width: '30%', aspectRatio: 1, backgroundColor: '#fff', borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  actionIcon:   { fontSize: 26, marginBottom: 6 },
  actionLabel:  { fontSize: 11, fontWeight: '600', color: '#374151', textAlign: 'center' },
  notifItem:    { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  notifUnread:  { backgroundColor: '#f0fdfa', borderColor: '#99f6e4' },
  notifTitle:   { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  notifBody:    { fontSize: 12, color: '#64748b', marginTop: 2 },
  unreadDot:    { width: 8, height: 8, borderRadius: 4, backgroundColor: TEAL },
  seeAll:       { alignItems: 'center', padding: 10 },
  seeAllText:   { color: TEAL, fontSize: 13, fontWeight: '600' },
});
