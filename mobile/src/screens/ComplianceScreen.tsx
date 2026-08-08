import React from 'react';
import {
  View, Text, SectionList, TouchableOpacity,
  StyleSheet, RefreshControl, Linking,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { SectionGuide, InlineHint } from '../components/HelpTooltip';

const C = { navy:'#0B1F33', teal:'#14B8A6', white:'#FFFFFF', slate50:'#F8FAFC', slate200:'#E2E8F0', slate500:'#64748B', red:'#EF4444', amber:'#F59E0B', green:'#10B981' };

const STATUS_STYLE: Record<string, { color: string; bg: string; icon: string }> = {
  overdue:      { color: C.red,   bg: '#FEF2F2', icon: 'close-circle' },
  expiring_soon:{ color: C.amber, bg: '#FFFBEB', icon: 'warning' },
  compliant:    { color: C.green, bg: '#F0FDF4', icon: 'checkmark-circle' },
};

export default function ComplianceScreen() {
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['compliance-summary'],
    queryFn: () => api.get('/compliance/summary').then(r => r.data),
  });

  const sections = data ? [
    { title: '🔴 Overdue', data: data.overdue ?? [], key: 'overdue' },
    { title: '🟡 Expiring Soon', data: data.expiring_soon ?? [], key: 'expiring_soon' },
    { title: '✅ Compliant', data: data.compliant ?? [], key: 'compliant' },
  ].filter(s => s.data.length > 0) : [];

  const totalItems = (data?.overdue?.length ?? 0) + (data?.expiring_soon?.length ?? 0) + (data?.compliant?.length ?? 0);

  return (
    <View style={s.root}>
      <SectionList
        sections={sections}
        keyExtractor={i => i.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={C.teal}/>}
        ListHeaderComponent={() => (
          <View style={s.header}>
            <Text style={s.title}>Compliance</Text>
            <Text style={s.sub}>{totalItems} certificates tracked</Text>
            <SectionGuide
              title="Compliance tracker"
              body="UK law requires Gas Safety (annual), EPC (10yr), EICR (5yr HMO). You'll get alerts 90 and 30 days before expiry."
            />
            {(data?.overdue?.length ?? 0) > 0 && (
              <View style={s.alert}>
                <Ionicons name="warning" size={16} color={C.red}/>
                <Text style={s.alertText}>{data.overdue.length} certificate(s) overdue — action required</Text>
              </View>
            )}
          </View>
        )}
        renderSectionHeader={({ section }) => (
          <Text style={s.sectionTitle}>{section.title}</Text>
        )}
        renderItem={({ item, section }: any) => {
          const st = STATUS_STYLE[section.key] ?? STATUS_STYLE.compliant;
          return (
            <TouchableOpacity
              style={[s.card, { borderLeftColor: st.color, borderLeftWidth: 3 }]}
              onPress={() => item.documentUrl && Linking.openURL(item.documentUrl)}
            >
              <View style={s.cardRow}>
                <View style={[s.iconBox, { backgroundColor: st.bg }]}>
                  <Ionicons name={st.icon as any} size={18} color={st.color}/>
                </View>
                <View style={s.cardBody}>
                  <Text style={s.certType}>{item.type?.replace(/_/g,' ')}</Text>
                  <Text style={s.propAddr} numberOfLines={1}>{item.propertyAddress}</Text>
                  <Text style={[s.expiry, { color: st.color }]}>
                    {section.key === 'overdue'
                      ? `Expired ${new Date(item.expiryDate).toLocaleDateString('en-GB')}`
                      : section.key === 'expiring_soon'
                      ? `Expires ${new Date(item.expiryDate).toLocaleDateString('en-GB')} — ${item.daysUntilExpiry}d`
                      : `Valid until ${new Date(item.expiryDate).toLocaleDateString('en-GB')}`
                    }
                  </Text>
                </View>
                {section.key !== 'compliant' && (
                  <TouchableOpacity style={s.renewBtn}>
                    <Text style={s.renewText}>Renew</Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={{ paddingBottom: 32 }}
        ListEmptyComponent={() => !isLoading ? (
          <View style={s.empty}>
            <Ionicons name="shield-checkmark-outline" size={48} color={C.slate200}/>
            <Text style={s.emptyText}>No compliance items found</Text>
          </View>
        ) : null}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.slate50 },
  header:      { padding: 20, paddingBottom: 8 },
  title:       { fontSize: 24, fontWeight: '800', color: C.navy, letterSpacing: -0.5, marginBottom: 2 },
  sub:         { fontSize: 13, color: C.slate500, marginBottom: 12 },
  alert:       { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF2F2', padding: 10, borderRadius: 10, marginBottom: 4 },
  alertText:   { fontSize: 13, color: C.red, fontWeight: '600', flex: 1 },
  sectionTitle:{ fontSize: 12, fontWeight: '700', color: C.slate500, letterSpacing: 0.05, paddingHorizontal: 20, paddingVertical: 8, backgroundColor: C.slate50 },
  card:        { backgroundColor: C.white, marginHorizontal: 16, marginBottom: 8, borderRadius: 14, padding: 14, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardRow:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox:     { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardBody:    { flex: 1 },
  certType:    { fontSize: 14, fontWeight: '700', color: C.navy, textTransform: 'capitalize', marginBottom: 1 },
  propAddr:    { fontSize: 12, color: C.slate500, marginBottom: 2 },
  expiry:      { fontSize: 12, fontWeight: '600' },
  renewBtn:    { backgroundColor: C.teal, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  renewText:   { color: C.white, fontSize: 12, fontWeight: '700' },
  empty:       { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText:   { fontSize: 14, color: C.slate500 },
});
