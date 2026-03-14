import React, { useState, useEffect, useRef, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';

function chatKey(id1, id2) {
  return `chat_${[id1, id2].sort().join('__')}`;
}

export default function ChatScreen({ navigation, route }) {
  const { user } = useAuth();
  const { TC: C } = useTheme();
  const { t } = useI18n();
  const s = useMemo(() => makeStyles(C), [C]);
  const { peer } = route.params;
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const listRef = useRef(null);
  const key = chatKey(user.id, peer.id);

  useEffect(() => {
    load();
    const interval = setInterval(load, 2000);
    return () => clearInterval(interval);
  }, []);

  async function load() {
    const raw = await AsyncStorage.getItem(key);
    if (raw) setMessages(JSON.parse(raw));
  }

  async function send() {
    const t = text.trim();
    if (!t) return;
    const msg = { id: Date.now().toString(), from: user.id, text: t, ts: Date.now() };
    const updated = [...messages, msg];
    setMessages(updated);
    await AsyncStorage.setItem(key, JSON.stringify(updated));
    if (Platform.OS !== 'web') {
      Notifications.scheduleNotificationAsync({
        content: {
          title: peer.name,
          body: t,
          data: { type: 'chat', peerId: user.id, peerName: user.name },
          channelId: 'default',
        },
        trigger: { seconds: 2 },
      }).catch(() => {});
    }
    setText('');
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  }

  const isMe = (msg) => msg.from === user.id;

  return (
    <SafeAreaView style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={20} color={C.textSecondary} />
        </TouchableOpacity>
        <View style={[s.peerAvatar, { backgroundColor: peer.color }]}>
          <Text style={s.peerAvatarText}>{peer.avatar}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.peerName}>{peer.name}</Text>
          <Text style={s.peerCompany}>{peer.company}</Text>
        </View>
      </View>

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={m => m.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={s.empty}>
            <View style={[s.emptyAvatar, { backgroundColor: peer.color }]}>
              <Text style={s.emptyAvatarText}>{peer.avatar}</Text>
            </View>
            <Text style={s.emptyName}>{peer.name}</Text>
            <Text style={s.emptyHint}>{t('chat_send_first')}</Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const me = isMe(item);
          const prevMsg = messages[index - 1];
          const showTime = !prevMsg || item.ts - prevMsg.ts > 5 * 60 * 1000;
          return (
            <View>
              {showTime && (
                <Text style={s.timestamp}>{formatTime(item.ts)}</Text>
              )}
              <View style={[s.bubbleWrap, me && s.bubbleWrapMe]}>
                {!me && (
                  <View style={[s.smallAvatar, { backgroundColor: peer.color }]}>
                    <Text style={s.smallAvatarText}>{peer.avatar}</Text>
                  </View>
                )}
                <View style={[s.bubble, me ? s.bubbleMe : s.bubblePeer]}>
                  <Text style={me ? s.bubbleMeText : s.bubblePeerText}>{item.text}</Text>
                </View>
              </View>
            </View>
          );
        }}
      />

      {/* Input */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.inputBar}>
          <TextInput
            style={s.input}
            placeholder={`${t('chat_msg_ph')} ${peer.name.split(' ')[0]}...`}
            placeholderTextColor={C.textMuted}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[s.sendBtn, !text.trim() && { opacity: 0.35 }]}
            onPress={send}
            disabled={!text.trim()}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-up" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('sr-RS', { hour: '2-digit', minute: '2-digit' });
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      paddingHorizontal: 16, paddingVertical: 12,
      borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg,
    },
    backBtn: {
      width: 36, height: 36, borderRadius: 10,
      backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center',
      marginRight: 2,
    },
    peerAvatar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    peerAvatarText: { ...font.bold, color: '#fff', fontSize: 13 },
    peerName: { ...font.bold, fontSize: 15, color: C.textPrimary },
    peerCompany: { ...font.regular, fontSize: 12, color: C.textMuted },
    list: { paddingHorizontal: 16, paddingVertical: 16, gap: 4 },
    timestamp: { ...font.regular, fontSize: 11, color: C.textMuted, textAlign: 'center', marginVertical: 10 },
    bubbleWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginBottom: 2 },
    bubbleWrapMe: { flexDirection: 'row-reverse' },
    smallAvatar: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
    smallAvatarText: { ...font.bold, color: '#fff', fontSize: 9 },
    bubble: {
      maxWidth: '75%', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    },
    bubbleMe: {
      backgroundColor: C.primary,
      borderBottomRightRadius: 4,
    },
    bubblePeer: {
      backgroundColor: C.surface,
      borderBottomLeftRadius: 4,
      borderWidth: 1, borderColor: C.border,
    },
    bubbleMeText: { ...font.regular, color: C.onPrimary, fontSize: 14, lineHeight: 20 },
    bubblePeerText: { ...font.regular, color: C.textPrimary, fontSize: 14, lineHeight: 20 },
    empty: { paddingTop: 60, alignItems: 'center', gap: 10 },
    emptyAvatar: { width: 64, height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    emptyAvatarText: { ...font.heavy, color: '#fff', fontSize: 22 },
    emptyName: { ...font.bold, fontSize: 16, color: C.textPrimary },
    emptyHint: { ...font.regular, fontSize: 13, color: C.textMuted },
    inputBar: {
      flexDirection: 'row', gap: 10, padding: 12,
      borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg,
      alignItems: 'flex-end',
    },
    input: {
      ...font.regular, flex: 1, backgroundColor: C.surface, borderRadius: 8,
      paddingHorizontal: 16, paddingVertical: 10, paddingTop: 10,
      fontSize: 15, color: C.textPrimary,
      borderWidth: 1, borderColor: C.border, maxHeight: 100,
    },
    sendBtn: {
      width: 42, height: 42, borderRadius: 8,
      backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center',
    },
  });
}
