import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { getAdminDashboard } from '../lib/api';
import { useAuthStore } from '../stores/auth.store';

const SECTIONS = [
  { key: 'users', label: 'Users', icon: 'people' as const, href: undefined },
  { key: 'agencies', label: 'Agencies', icon: 'business' as const, href: undefined },
  { key: 'properties', label: 'Properties', icon: 'home' as const, href: undefined },
  { key: 'audit', label: 'Audit Trail', icon: 'document-text' as const, href: undefined },
  { key: 'health', label: 'System Health', icon: 'pulse' as const, href: undefined },
  { key: 'security', label: 'Security', icon: 'shield-checkmark' as const, href: undefined },
  { key: 'billing', label: 'Billing', icon: 'card' as const, href: undefined },
  { key: 'config', label: 'Config', icon: 'settings' as const, href: undefined },
];

export default function AdminScreen() {
  const user = useAuthStore(s => s.user);
  const isAdmin = ['admin', 'super_admin'].includes(user?.role ?? '');
  const { data, isLoading, refetch } = useQuery({ queryKey: ['admin-dashboard'], queryFn: getAdminDashboard, enabled: isAdmin });

  if (!isAdmin) return <View className="flex-1 items-center justify-center bg-white"><Text className="text-slate-400">Access denied</Text></View>;

  return (
    <ScrollView className="flex-1 bg-slate-50" refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}>
      <View className="px-4 pt-12 pb-4 bg-white border-b border-slate-200">
        <Text className="text-2xl font-bold text-slate-900">Admin</Text>
        <Text className="text-sm text-slate-500 mt-0.5">{user?.role === 'super_admin' ? 'Super Administrator' : 'Platform Administrator'}</Text>
      </View>

      <View className="px-4 py-4">
        {/* KPI row */}
        {isLoading ? (
          <ActivityIndicator className="py-8" />
        ) : data ? (
          <View className="flex-row flex-wrap gap-2 mb-5">
            {[
              { label: 'Users', value: data.users?.total, color: '#3B82F6' },
              { label: 'Agencies', value: data.agencies?.total, color: '#6366F1' },
              { label: 'Properties', value: data.properties?.total, color: '#10B981' },
            ].map(k => (
              <View key={k.label} className="bg-white rounded-xl p-4 flex-1 min-w-[100px] border border-slate-100" style={{ borderTopColor: k.color, borderTopWidth: 3 }}>
                <Text className="text-2xl font-bold text-slate-900">{k.value?.toLocaleString() ?? '—'}</Text>
                <Text className="text-xs text-slate-500 mt-0.5">{k.label}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Quick actions */}
        <Text className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">Management</Text>
        <View className="flex-row flex-wrap gap-2">
          {SECTIONS.map(s => (
            <TouchableOpacity key={s.key} className="bg-white rounded-xl p-4 flex-1 min-w-[45%] border border-slate-100 active:opacity-70">
              <View className="w-10 h-10 rounded-lg bg-slate-100 items-center justify-center mb-2">
                <Ionicons name={s.icon} size={20} color="#64748B" />
              </View>
              <Text className="text-sm font-semibold text-slate-900">{s.label}</Text>
              {data?.[s.key]?.total !== undefined && (
                <Text className="text-xs text-slate-400">{data[s.key].total} total</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
