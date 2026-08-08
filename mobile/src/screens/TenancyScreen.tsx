import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api, tenancyApi } from '../lib/api';
import { useAuthStore } from '../stores/auth.store';
import { FieldHelp, InlineHint, SectionGuide, KikiBadge } from '../components/HelpTooltip';

const TEAL = '#0E7490'; const NAVY = '#0F2942';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowVal}>{value}</Text>
    </View>
  );
}

export default function TenancyScreen({ navigation }: any) {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'overview'|'schedule'|'documents'>('overview');

  const { data: tenancies, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['my-tenancies'],
    queryFn: tenancyApi.getMine,
    staleTime: 120_000,
  });
  const tenancy = Array.isArray(tenancies) ? tenancies[0] : tenancies?.results?.[0];

  const { data: schedule } = useQuery({
    queryKey: ['rent-schedule', tenancy?.id],
    queryFn:  () => tenancyApi.getRentSchedule(tenancy!.id),
    enabled:  !!tenancy?.id && activeTab === 'schedule',
  });

  const { data: docs } = useQuery({
    queryKey: ['tenancy-docs', tenancy?.id],
    queryFn:  () => api.get(`/contracts?tenancyId=${tenancy!.id}`).then(r => r.data.results),
    enabled:  !!tenancy?.id && activeTab === 'documents',
  });

  if (isLoading) return <View style={s.center}><ActivityIndicator color={TEAL} size="large" /></View>;
  if (!tenancy)  return (
    <View style={s.center}>
      <Text style={s.emptyIcon}></Text>
      <Text style={s.emptyTitle}>No active tenancy</Text>
      <Text style={s.emptySub}>Your tenancy details will appear here once your agent activates it.</Text>
    </View>
  );

  const daysLeft = tenancy.endDate
    ? Math.ceil((new Date(tenancy.endDate).getTime() - Date.now()) / 86400000)
    : null;

  return (
    <ScrollView style={s.root} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={TEAL} />}>
      {/* Header card */}
      <View style={s.heroCard}>
        <Text style={s.heroAddress} numberOfLines={2}>{tenancy.property?.addressLine1 ?? 'Your Property'}</Text>
        <Text style={s.heroCity}>{tenancy.property?.city ?? ''}</Text>
        <View style={s.heroRow}>
          <View style={s.heroBadge}><Text style={s.heroBadgeText}>Active</Text></View>
          {daysLeft !== null && (
            <Text style={s.daysLeft}>
              {daysLeft > 0 ? `${daysLeft} days remaining` : 'Ended'}
            </Text>
          )}
        </View>
      </View>

      {/* Tabs */}
      <View style={s.tabs}>
        {(['overview', 'schedule', 'documents'] as const).map(tab => (
          <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={[s.tab, activeTab === tab && s.tabActive]}>
            <Text style={[s.tabText, activeTab === tab && s.tabTextActive]}>{tab.charAt(0).toUpperCase()+tab.slice(1)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ padding: 16 }}>
        {activeTab === 'overview' && (
          <View style={s.card}>
            <Row label="Tenancy type"   value={tenancy.tenancyType?.toUpperCase() ?? '—'} />
            <Row label="Start date"     value={tenancy.startDate ? new Date(tenancy.startDate).toLocaleDateString('en-GB') : '—'} />
            <Row label="End date"       value={tenancy.endDate   ? new Date(tenancy.endDate).toLocaleDateString('en-GB') : 'Periodic'} />
            <Row label="Monthly rent"   value={`${tenancy.currency ?? '£'}${Number(tenancy.rentAmount).toLocaleString()}`} />
            <Row label="Deposit"        value={tenancy.depositAmount ? `${tenancy.currency ?? '£'}${Number(tenancy.depositAmount).toLocaleString()}` : '—'} />
            <Row label="Deposit scheme" value={tenancy.depositScheme ?? '—'} />
            <Row label="Notice period"  value={`${tenancy.noticePeriodDays ?? 56} days`} />
            <Row label="Agent"          value={tenancy.agent?.firstName ? `${tenancy.agent.firstName} ${tenancy.agent.lastName}` : '—'} />

            <TouchableOpacity style={s.maintenanceBtn} onPress={() => navigation.navigate('Maintenance')} activeOpacity={0.85}>
              <Text style={s.maintenanceBtnText}>  Report Maintenance Issue</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'schedule' && (
          <View>
            {(schedule ?? []).map((entry: any) => {
              const isPaid = entry.status === 'paid';
              const isOverdue = !isPaid && new Date(entry.dueDate) < new Date();
              return (
                <View key={entry.id} style={[s.scheduleItem, isOverdue && s.scheduleOverdue, isPaid && s.schedulePaid]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.scheduleDate}>{new Date(entry.dueDate).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}</Text>
                    <Text style={s.scheduleAmt}>{tenancy.currency ?? '£'}{Number(entry.amount).toLocaleString()}</Text>
                  </View>
                  <View style={[s.scheduleBadge, { backgroundColor: isPaid ? '#f0fdf4' : isOverdue ? '#fef2f2' : '#f0f9ff' }]}>
                    <Text style={[s.scheduleBadgeText, { color: isPaid ? '#15803d' : isOverdue ? '#dc2626' : '#0369a1' }]}>
                      {isPaid ? '✓ Paid' : isOverdue ? 'Overdue' : 'Due'}
                    </Text>
                  </View>
                </View>
              );
            })}
            {(!schedule || schedule.length === 0) && <Text style={s.empty}>No rent schedule found</Text>}
          </View>
        )}

        {activeTab === 'documents' && (
          <View>
            {(docs ?? []).map((doc: any) => (
              <TouchableOpacity key={doc.id} style={s.docItem} activeOpacity={0.8}
                onPress={() => doc.pdfUrl && require('react-native').Linking.openURL(doc.pdfUrl)}>
                <Text style={s.docType}> {doc.type?.replace(/_/g,' ')}</Text>
                <View style={[s.docBadge, { backgroundColor: doc.status === 'executed' ? '#f0fdf4' : '#fffbeb' }]}>
                  <Text style={[s.docBadgeText, { color: doc.status === 'executed' ? '#15803d' : '#92400e' }]}>{doc.status}</Text>
                </View>
              </TouchableOpacity>
            ))}
            {(!docs || docs.length === 0) && <Text style={s.empty}>No documents found</Text>}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:              { flex: 1, backgroundColor: '#f8fafc' },
  center:            { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyIcon:         { fontSize: 48, marginBottom: 12 },
  emptyTitle:        { fontSize: 16, fontWeight: '700', color: NAVY, marginBottom: 6 },
  emptySub:          { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 20 },
  heroCard:          { backgroundColor: NAVY, padding: 20, paddingTop: 32 },
  heroAddress:       { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 2 },
  heroCity:          { color: 'rgba(255,255,255,0.6)', fontSize: 13, marginBottom: 12 },
  heroRow:           { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroBadge:         { backgroundColor: TEAL, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  heroBadgeText:     { color: '#fff', fontSize: 12, fontWeight: '700' },
  daysLeft:          { color: 'rgba(255,255,255,0.55)', fontSize: 12 },
  tabs:              { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  tab:               { flex: 1, paddingVertical: 13, alignItems: 'center' },
  tabActive:         { borderBottomWidth: 2, borderBottomColor: TEAL },
  tabText:           { fontSize: 13, color: '#94a3b8', fontWeight: '600' },
  tabTextActive:     { color: TEAL },
  card:              { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  row:               { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  rowLabel:          { fontSize: 13, color: '#64748b' },
  rowVal:            { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  maintenanceBtn:    { backgroundColor: '#f0fdfa', borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 16, borderWidth: 1, borderColor: '#99f6e4' },
  maintenanceBtnText:{ color: TEAL, fontWeight: '700', fontSize: 14 },
  scheduleItem:      { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  scheduleOverdue:   { borderColor: '#fecaca', backgroundColor: '#fff5f5' },
  schedulePaid:      { opacity: 0.7 },
  scheduleDate:      { fontSize: 13, color: '#64748b' },
  scheduleAmt:       { fontSize: 16, fontWeight: '700', color: NAVY, marginTop: 2 },
  scheduleBadge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  scheduleBadgeText: { fontSize: 11, fontWeight: '700' },
  docItem:           { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  docType:           { fontSize: 13, fontWeight: '600', color: '#0f172a', textTransform: 'capitalize' },
  docBadge:          { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  docBadgeText:      { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  empty:             { textAlign: 'center', color: '#94a3b8', marginTop: 40, fontSize: 14 },
});
