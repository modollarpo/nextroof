import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Modal, TextInput, ActivityIndicator, Alert, RefreshControl, ScrollView } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { walletApi, api } from '../lib/api';
import { FieldHelp, InlineHint, SectionGuide, KikiBadge } from '../components/HelpTooltip';

const TEAL = '#0E7490'; const NAVY = '#0F2942';

const TX_ICON: Record<string, string> = {
  rent:'', deposit:'', topup:'', transfer:'↔️', payout:'',
  maintenance:'', refund:'↩️', fee:'', default:'',
};

export default function WalletScreen({ navigation }: any) {
  const qc = useQueryClient();
  const [topupVisible, setTopupVisible] = useState(false);
  const [topupAmount,  setTopupAmount]  = useState('');

  const { data: wallet, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['wallet'],
    queryFn:  walletApi.getMine,
    staleTime: 30_000,
  });

  const { data: txData } = useQuery({
    queryKey: ['transactions', wallet?.id],
    queryFn:  () => walletApi.getTransactions(wallet!.id),
    enabled:  !!wallet?.id,
    staleTime: 30_000,
  });
  const transactions: any[] = txData?.results ?? txData ?? [];

  const topup = useMutation({
    mutationFn: () => walletApi.topup(wallet!.id, parseFloat(topupAmount), 'stripe'),
    onSuccess: (data) => {
      if (data.checkoutUrl) {
        require('react-native').Linking.openURL(data.checkoutUrl);
      }
      setTopupVisible(false);
      setTopupAmount('');
      qc.invalidateQueries({ queryKey: ['wallet'] });
    },
    onError: () => Alert.alert('Error', 'Top-up failed. Please try again.'),
  });

  const sym = wallet?.currency === 'NGN' ? '₦' : wallet?.currency === 'GHS' ? '₵' : wallet?.currency === 'ZAR' ? 'R' : '£';

  if (isLoading) return <View style={s.center}><ActivityIndicator color={TEAL} size="large" /></View>;

  return (
    <View style={s.root}>
      {/* Balance card */}
      <View style={s.balanceCard}>
        <Text style={s.balanceLabel}>Available Balance</Text>
        <Text style={s.balanceAmount}>{sym}{Number(wallet?.balance ?? 0).toLocaleString()}</Text>
        {(wallet?.frozenBalance ?? 0) > 0 && (
          <Text style={s.frozen}> {sym}{Number(wallet.frozenBalance).toLocaleString()} held in escrow</Text>
        )}
        <View style={s.btnRow}>
          <TouchableOpacity style={s.actionBtn} onPress={() => setTopupVisible(true)}>
            <Text style={s.actionBtnText}>+ Top Up</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.actionBtn, s.actionBtnOutline]} onPress={() => navigation.navigate('Transfer')}>
            <Text style={[s.actionBtnText, { color: '#fff' }]}>↔ Transfer</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Transactions */}
      <Text style={s.txTitle}>Transactions</Text>
      <FlatList
        data={transactions}
        keyExtractor={i => i.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={TEAL} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 80, gap: 8 }}
        renderItem={({ item }) => {
          const isCredit = item.direction === 'credit';
          const icon = TX_ICON[item.type] ?? TX_ICON.default;
          return (
            <View style={s.txItem}>
              <View style={s.txIcon}><Text style={s.txIconText}>{icon}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.txDesc} numberOfLines={1}>{item.description ?? item.type}</Text>
                <Text style={s.txDate}>{new Date(item.createdAt).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}</Text>
              </View>
              <Text style={[s.txAmount, { color: isCredit ? '#10b981' : '#0f172a' }]}>
                {isCredit ? '+' : '-'}{sym}{Number(item.amount).toLocaleString()}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={<Text style={s.empty}>No transactions yet</Text>}
      />

      {/* Top-up modal */}
      <Modal visible={topupVisible} transparent animationType="slide" onRequestClose={() => setTopupVisible(false)}>
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={() => setTopupVisible(false)}>
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <Text style={s.sheetTitle}>Top Up Wallet</Text>
            <Text style={s.sheetSub}>Funds will be available immediately</Text>
            <Text style={s.lbl}>Amount ({wallet?.currency ?? 'GBP'})</Text>
            <View style={s.amountRow}>
              {['50', '100', '250', '500'].map(amt => (
                <TouchableOpacity key={amt} style={[s.presetBtn, topupAmount === amt && s.presetActive]} onPress={() => setTopupAmount(amt)}>
                  <Text style={[s.presetText, topupAmount === amt && { color: '#fff' }]}>{sym}{amt}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={s.input} placeholder={`Other amount…`} placeholderTextColor="#94a3b8"
              value={topupAmount} onChangeText={setTopupAmount} keyboardType="numeric" />
            <TouchableOpacity style={[s.confirmBtn, (!topupAmount || topup.isPending) && { opacity: 0.6 }]}
              onPress={() => topup.mutate()} disabled={!topupAmount || topup.isPending}>
              {topup.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.confirmBtnText}>Continue to Payment</Text>}
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root:           { flex: 1, backgroundColor: '#f8fafc' },
  center:         { flex: 1, alignItems: 'center', justifyContent: 'center' },
  balanceCard:    { backgroundColor: NAVY, padding: 24, paddingTop: 40 },
  balanceLabel:   { color: 'rgba(255,255,255,0.55)', fontSize: 13, marginBottom: 6 },
  balanceAmount:  { color: '#fff', fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  frozen:         { color: 'rgba(255,255,255,0.45)', fontSize: 12, marginTop: 6 },
  btnRow:         { flexDirection: 'row', gap: 10, marginTop: 20 },
  actionBtn:      { flex: 1, backgroundColor: TEAL, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  actionBtnOutline:{ backgroundColor: 'rgba(255,255,255,0.15)' },
  actionBtnText:  { color: '#fff', fontWeight: '700', fontSize: 14 },
  txTitle:        { fontSize: 13, fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.8, margin: 16, marginBottom: 8 },
  txItem:         { backgroundColor: '#fff', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  txIcon:         { width: 40, height: 40, borderRadius: 12, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  txIconText:     { fontSize: 18 },
  txDesc:         { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  txDate:         { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  txAmount:       { fontSize: 14, fontWeight: '700' },
  empty:          { textAlign: 'center', color: '#94a3b8', marginTop: 40, fontSize: 14 },
  overlay:        { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet:          { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  sheetHandle:    { width: 36, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  sheetTitle:     { fontSize: 18, fontWeight: '800', color: NAVY, marginBottom: 4 },
  sheetSub:       { fontSize: 13, color: '#64748b', marginBottom: 20 },
  lbl:            { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  amountRow:      { flexDirection: 'row', gap: 8, marginBottom: 12 },
  presetBtn:      { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center' },
  presetActive:   { backgroundColor: TEAL },
  presetText:     { fontSize: 14, fontWeight: '600', color: '#374151' },
  input:          { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: '#0f172a', marginBottom: 16 },
  confirmBtn:     { backgroundColor: TEAL, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  confirmBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
