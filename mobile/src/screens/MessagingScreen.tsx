import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../lib/api';
import { WS_URL } from '../lib/config';
import { useAuthStore } from '../stores/auth.store';

const TEAL = '#0E7490';
const NAVY = '#0F2942';

// ── Conversation list screen ───────────────────────────────
function ConversationList({ navigation }: any) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api.get('/messaging/conversations?page=1&limit=30').then(r => r.data),
    staleTime: 20_000,
    refetchInterval: 30_000,
  });
  const convs: any[] = data?.results ?? [];

  const ctxIcon = (type: string) => ({ lead:'', tenancy:'', maintenance:'', contract:'', general:'' }[type] ?? '');

  const formatTime = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso), now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 86400000) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  if (isLoading) return <View style={s.center}><ActivityIndicator color={TEAL} /></View>;

  return (
    <FlatList
      data={convs}
      keyExtractor={i => i.id}
      style={{ backgroundColor: '#f8fafc' }}
      contentContainerStyle={{ flexGrow: 1 }}
      renderItem={({ item }) => (
        <TouchableOpacity style={s.convItem}
          onPress={() => navigation.navigate('ChatRoom', { convId: item.id, title: item.title ?? item.context?.title ?? 'Chat' })}
          activeOpacity={0.8}>
          <View style={s.convIcon}><Text style={{ fontSize: 20 }}>{ctxIcon(item.context?.type)}</Text></View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={s.convTitle} numberOfLines={1}>{item.title ?? item.context?.title ?? 'Conversation'}</Text>
              <Text style={s.convTime}>{formatTime(item.lastAt)}</Text>
            </View>
            <Text style={s.convLast} numberOfLines={1}>{item.lastMessage ?? 'No messages yet'}</Text>
          </View>
          {(item.unreadCount ?? 0) > 0 && (
            <View style={s.unreadBadge}><Text style={s.unreadText}>{item.unreadCount}</Text></View>
          )}
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        <View style={s.center}>
          <Text style={{ fontSize: 40, marginBottom: 10 }}></Text>
          <Text style={s.emptyTitle}>No conversations yet</Text>
          <Text style={s.emptySub}>Conversations with your agent, landlord or contractors will appear here.</Text>
        </View>
      }
    />
  );
}

// ── Chat room screen ───────────────────────────────────────
function ChatRoom({ route, navigation }: any) {
  const { convId, title } = route.params;
  const { user }         = useAuthStore();
  const socketRef        = useRef<Socket | null>(null);
  const flatRef          = useRef<FlatList>(null);
  const [messages, setMessages]   = useState<any[]>([]);
  const [text,     setText]       = useState('');
  const [sending,  setSending]    = useState(false);
  const [isTyping, setIsTyping]   = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    navigation.setOptions({ title });

    // Fetch history
    api.get(`/messaging/conversations/${convId}/messages?page=1&limit=50`)
      .then(r => {
        const msgs = r.data?.results ?? [];
        setMessages(msgs);
        setTimeout(() => flatRef.current?.scrollToEnd({ animated: false }), 100);
      }).catch(() => {});

    // WebSocket
    AsyncStorage.getItem('nr:at').then(token => {
      if (!token) return;
      const socket = io(
        WS_URL,
        { auth: { token }, transports: ['websocket'] },
      );
      socketRef.current = socket;
      socket.emit('chat:join', { conversationId: convId }, (res: any) => {
        if (res?.messages) setMessages(res.messages);
      });
      socket.on('chat:message', (msg: any) => {
        if (msg.conversationId === convId) {
          setMessages(prev => [...prev, msg]);
          setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 50);
        }
      });
      socket.on('chat:typing', ({ userId, typing }: any) => {
        if (userId !== user?.id) setIsTyping(typing);
      });
    });

    return () => {
      socketRef.current?.emit('chat:leave', { conversationId: convId });
      socketRef.current?.disconnect();
    };
  }, [convId]);

  const sendMessage = () => {
    const content = text.trim();
    if (!content || !socketRef.current) return;
    setSending(true);
    setText('');
    socketRef.current.emit('chat:send', { conversationId: convId, content }, () => setSending(false));
  };

  const handleTyping = () => {
    socketRef.current?.emit('chat:typing', { conversationId: convId, typing: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socketRef.current?.emit('chat:typing', { conversationId: convId, typing: false });
    }, 2000);
  };

  const formatTime = (iso: string) => iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#f8fafc' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={i => i.id ?? String(Math.random())}
        contentContainerStyle={{ padding: 12, gap: 4 }}
        onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => {
          const mine = item.senderId === user?.id;
          return (
            <View style={[s.msgWrap, mine && s.msgWrapMine]}>
              <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleOther]}>
                <Text style={[s.bubbleText, mine && { color: '#fff' }]}>{item.content}</Text>
              </View>
              <Text style={[s.msgTime, mine && { textAlign: 'right' }]}>{formatTime(item.createdAt)}</Text>
            </View>
          );
        }}
        ListFooterComponent={isTyping ? (
          <View style={s.typingIndicator}>
            <Text style={s.typingDot}>●</Text>
            <Text style={s.typingDot}>●</Text>
            <Text style={s.typingDot}>●</Text>
          </View>
        ) : null}
      />

      <View style={s.inputBar}>
        <TextInput
          style={s.msgInput}
          placeholder="Type a message…"
          placeholderTextColor="#94a3b8"
          value={text}
          onChangeText={v => { setText(v); handleTyping(); }}
          onSubmitEditing={sendMessage}
          multiline
          maxLength={1000}
        />
        <TouchableOpacity style={[s.sendBtn, (!text.trim() || sending) && { opacity: 0.4 }]}
          onPress={sendMessage} disabled={!text.trim() || sending}>
          {sending ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.sendIcon}>▶</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ── Main export — stack with list + room ──────────────────
import { createNativeStackNavigator } from '@react-navigation/native-stack';
const MsgStack = createNativeStackNavigator();

export default function MessagingScreen() {
  return (
    <MsgStack.Navigator screenOptions={{ headerStyle: { backgroundColor: NAVY }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: '700' } }}>
      <MsgStack.Screen name="ConversationList" component={ConversationList} options={{ title: 'Messages' }} />
      <MsgStack.Screen name="ChatRoom"         component={ChatRoom} />
    </MsgStack.Navigator>
  );
}

const s = StyleSheet.create({
  center:           { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle:       { fontSize: 16, fontWeight: '700', color: NAVY, marginBottom: 6 },
  emptySub:         { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 20 },
  convItem:         { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', gap: 12 },
  convIcon:         { width: 44, height: 44, borderRadius: 14, backgroundColor: '#f0fdfa', alignItems: 'center', justifyContent: 'center' },
  convTitle:        { fontSize: 14, fontWeight: '600', color: '#0f172a', flex: 1 },
  convTime:         { fontSize: 11, color: '#94a3b8' },
  convLast:         { fontSize: 12, color: '#64748b', marginTop: 2 },
  unreadBadge:      { backgroundColor: TEAL, borderRadius: 99, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  unreadText:       { color: '#fff', fontSize: 10, fontWeight: '700' },
  msgWrap:          { marginBottom: 2 },
  msgWrapMine:      { alignItems: 'flex-end' },
  bubble:           { maxWidth: '78%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  bubbleMine:       { backgroundColor: TEAL, borderBottomRightRadius: 4 },
  bubbleOther:      { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', borderBottomLeftRadius: 4 },
  bubbleText:       { fontSize: 14, color: '#0f172a', lineHeight: 20 },
  msgTime:          { fontSize: 10, color: '#94a3b8', marginTop: 2, marginHorizontal: 4 },
  typingIndicator:  { flexDirection: 'row', gap: 3, padding: 12, alignItems: 'center' },
  typingDot:        { color: '#94a3b8', fontSize: 12 },
  inputBar:         { flexDirection: 'row', alignItems: 'flex-end', padding: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0', gap: 8, paddingBottom: Platform.OS === 'ios' ? 28 : 10 },
  msgInput:         { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#0f172a', maxHeight: 120 },
  sendBtn:          { width: 40, height: 40, borderRadius: 20, backgroundColor: TEAL, alignItems: 'center', justifyContent: 'center' },
  sendIcon:         { color: '#fff', fontSize: 14, fontWeight: '700' },
});
