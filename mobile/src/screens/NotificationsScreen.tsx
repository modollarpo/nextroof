import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

interface Notification {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  type: string;
}

export default function NotificationsScreen() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications?limit=50').then(r => r.data.results),
  });
  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const notifications: Notification[] = data ?? [];
  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <View style={s.container}>
      {isLoading ? (
        <View style={s.center}><ActivityIndicator color="#0E7490" size="large" /></View>
      ) : error ? (
        <View style={s.center}>
          <Text style={s.emoji}>⚠</Text>
          <Text style={s.msgTitle}>Failed to load notifications</Text>
          <Text style={s.msgBody}>Pull down to retry.</Text>
        </View>
      ) : (
        <>
          {unreadCount > 0 && (
            <View style={s.unreadBar}>
              <Text style={s.unreadBarText}>{unreadCount} unread notification{unreadCount > 1 ? 's' : ''}</Text>
            </View>
          )}
          <FlatList
            data={notifications}
            keyExtractor={i => i.id}
            refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0E7490" />}
            contentContainerStyle={{ flexGrow: 1 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[s.item, !item.read && s.unread]}
                onPress={() => markRead.mutate(item.id)}
                activeOpacity={0.7}>
                <View style={s.iconArea}>
                  <View style={[s.typeDot, { backgroundColor: item.read ? '#e2e8f0' : '#0e7490' }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.title, !item.read && s.titleUnread]}>{item.title}</Text>
                  <Text style={s.body} numberOfLines={2}>{item.body}</Text>
                  <Text style={s.time}>{formatRelativeTime(item.createdAt)}</Text>
                </View>
                {!item.read && <View style={s.dot} />}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={s.center}>
                <Text style={s.emoji}>🔔</Text>
                <Text style={s.msgTitle}>All caught up</Text>
                <Text style={s.msgBody}>New notifications will appear here.</Text>
              </View>
            }
          />
        </>
      )}
    </View>
  );
}

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const d = new Date(dateStr).getTime();
  const diff = now - d;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  unreadBar: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#f0fdfa', borderBottomWidth: 1, borderBottomColor: '#ccfbf1' },
  unreadBarText: { fontSize: 13, fontWeight: '600', color: '#0f766e' },
  item: { flexDirection: 'row', alignItems: 'flex-start', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', gap: 12 },
  unread: { backgroundColor: '#f0fdfa', borderLeftWidth: 3, borderLeftColor: '#0e7490' },
  iconArea: { paddingTop: 2 },
  typeDot: { width: 10, height: 10, borderRadius: 5 },
  title: { fontSize: 14, fontWeight: '500', color: '#0f172a', marginBottom: 2 },
  titleUnread: { fontWeight: '700' },
  body: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  time: { fontSize: 11, color: '#94a3b8', marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0e7490', marginTop: 6 },
  emoji: { fontSize: 32, marginBottom: 12 },
  msgTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  msgBody: { fontSize: 13, color: '#64748b', textAlign: 'center' },
});
