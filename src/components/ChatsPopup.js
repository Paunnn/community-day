import React, { useState, useEffect } from 'react';
import { Modal, View, Text, FlatList, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { attendees, DEMO_USERS } from '../data/mockData';
import { font } from '../theme';

function getAllPeers() {
  const allUsers = [
    ...attendees,
    ...Object.entries(DEMO_USERS).map(([email, u]) => ({ id: email, ...u })),
  ];
  const unique = {};
  allUsers.forEach(u => { unique[u.id] = u; });
  return unique;
}

function formatTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('sr-RS', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('sr-RS', { day: '2-digit', month: '2-digit' });
}

// ── Mobile version (full-screen sheet) ──────────────────────────────────────
function MobileChatsPopup({ visible, onClose, navigation, chats, user, C }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border }}>
          <TouchableOpacity
            onPress={onClose}
            style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}
          >
            <Ionicons name="close" size={20} color={C.textSecondary} />
          </TouchableOpacity>
          <Text style={{ ...font.bold, fontSize: 17, color: C.textPrimary, flex: 1 }}>Poruke</Text>
          <Text style={{ ...font.regular, fontSize: 13, color: C.textMuted }}>{chats.length} razgovora</Text>
        </View>
        <ChatList chats={chats} user={user} C={C} onSelect={(peer) => {
          onClose();
          setTimeout(() => navigation.navigate('Chat', { peer }), 300);
        }} />
      </SafeAreaView>
    </Modal>
  );
}

// ── Web version (Messenger-style right sidebar) ──────────────────────────────
function WebChatsPopup({ visible, onClose, navigation, chats, user, C }) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableOpacity
        style={{ flex: 1 }}
        activeOpacity={1}
        onPress={onClose}
      >
        <View
          style={{
            position: 'absolute',
            top: 56,
            right: 12,
            width: 340,
            maxHeight: 500,
            borderRadius: 16,
            backgroundColor: C.bg,
            borderWidth: 1,
            borderColor: C.border,
            overflow: 'hidden',
            shadowColor: '#000',
            shadowOpacity: 0.3,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 8 },
          }}
        >
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="chatbubbles" size={18} color={C.primary} />
              <Text style={{ ...font.bold, fontSize: 15, color: C.textPrimary }}>Poruke</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ ...font.regular, fontSize: 12, color: C.textMuted }}>{chats.length}</Text>
              <TouchableOpacity onPress={onClose} style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={16} color={C.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
          <ChatList chats={chats} user={user} C={C} compact onSelect={(peer) => {
            onClose();
            navigation.navigate('Chat', { peer });
          }} />
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Shared chat list ──────────────────────────────────────────────────────────
function ChatList({ chats, user, C, onSelect, compact }) {
  if (chats.length === 0) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 }}>
        <Ionicons name="chatbubbles-outline" size={36} color={C.textMuted} />
        <Text style={{ ...font.medium, fontSize: 15, color: C.textPrimary }}>Nema poruka</Text>
        <Text style={{ ...font.regular, fontSize: 13, color: C.textMuted, textAlign: 'center' }}>
          Pišite učesnicima iz tabele Učesnici
        </Text>
      </View>
    );
  }
  return (
    <FlatList
      data={chats}
      keyExtractor={item => item.key}
      contentContainerStyle={{ paddingHorizontal: compact ? 12 : 20, paddingVertical: 8 }}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: compact ? 10 : 13, borderBottomWidth: 1, borderBottomColor: C.surface }}
          onPress={() => onSelect(item.peer)}
          activeOpacity={0.75}
        >
          <View style={{ width: compact ? 38 : 44, height: compact ? 38 : 44, borderRadius: 10, backgroundColor: item.peer.color || C.primary, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Text style={{ ...font.bold, color: '#fff', fontSize: compact ? 11 : 13 }}>
              {item.peer.avatar || item.peer.name?.slice(0, 2)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ ...font.bold, fontSize: compact ? 13 : 14, color: C.textPrimary }} numberOfLines={1}>{item.peer.name}</Text>
              <Text style={{ ...font.regular, fontSize: 11, color: C.textMuted, flexShrink: 0, marginLeft: 6 }}>{formatTime(item.lastMsg.ts)}</Text>
            </View>
            <Text style={{ ...font.regular, fontSize: 12, color: C.textSecondary, marginTop: 1 }} numberOfLines={1}>
              {item.lastMsg.from === user?.id ? 'Vi: ' : ''}{item.lastMsg.text}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={14} color={C.textMuted} />
        </TouchableOpacity>
      )}
    />
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function ChatsPopup({ visible, onClose, navigation }) {
  const { user } = useAuth();
  const { TC: C } = useTheme();
  const [chats, setChats] = useState([]);

  useEffect(() => {
    if (!visible || !user) return;
    loadChats();
  }, [visible, user]);

  async function loadChats() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const chatKeys = keys.filter(k => k.startsWith('chat_') && k.includes(user.id));
      const peerMap = getAllPeers();
      const chatData = [];

      for (const key of chatKeys) {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) continue;
        const msgs = JSON.parse(raw);
        if (!msgs?.length) continue;

        const parts = key.replace('chat_', '').split('__');
        const peerId = parts[0] === user.id ? parts[1] : parts[0];
        const peer = peerMap[peerId];
        if (!peer) continue;

        chatData.push({ key, peer, lastMsg: msgs[msgs.length - 1], msgCount: msgs.length });
      }

      chatData.sort((a, b) => b.lastMsg.ts - a.lastMsg.ts);
      setChats(chatData);
    } catch (e) {
      console.warn('ChatsPopup error:', e);
    }
  }

  if (Platform.OS === 'web') {
    return <WebChatsPopup visible={visible} onClose={onClose} navigation={navigation} chats={chats} user={user} C={C} />;
  }
  return <MobileChatsPopup visible={visible} onClose={onClose} navigation={navigation} chats={chats} user={user} C={C} />;
}

