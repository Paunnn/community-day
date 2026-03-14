import React, { useState, useCallback, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';
import { sessions, categoryStyle } from '../data/mockData';
import NavActions from '../components/NavActions';

const AI_KB = [
  { keys: ['kada','koliko sati','vreme','pocetak','početak','pocinje','počinje','zavrsava','završava'], answer: 'Događaj počinje u 09:00 otvaranjem u Glavnoj sali. Večernji prijem je u 19:00 na terasi.' },
  { keys: ['ana jovanovic','ana jovanović','regulativa','zakon'], answer: 'Ana Jovanović govori u 10:00 u Sali A o regulatornim promenama u fiskalizaciji 2026.' },
  { keys: ['marko petrovic','marko petrović','pos','cloud pos'], answer: 'Marko Petrović iz RetailTech Serbia govori u 11:00 u Sali B o budućnosti POS sistema.' },
  { keys: ['rucak','ručak','jelo','gde jedem','hrana'], answer: 'Pauza za ručak je u 12:00. Restoran se nalazi na 1. spratu.' },
  { keys: ['panel','ai','vestacka','veštačka','inteligencija'], answer: 'Panel diskusija o AI u fiskalizaciji je u 15:00 u Glavnoj sali sa više govornika.' },
  { keys: ['networking','upoznam'], answer: 'Networking sesija počinje u 16:30 u foajeu u prizemlju.' },
  { keys: ['vecernji','večernji','prijem','terasa'], answer: 'Večernji prijem počinje u 19:00 na terasi na 2. spratu.' },
  { keys: ['sala a','sala b','gde je','prostor','mapa','gde'], answer: 'Sala A i Sala B su na prvom spratu. Foaje i konsultacije su u prizemlju. Terasa je na 2. spratu.' },
  { keys: ['pravnik','pravnici','konsultac','pravno'], answer: 'Pravnici za konsultacije su u prizemlju — Zona L (stolovi L-1 do L-5). Red čekanja vidite u tabu Pravnici.' },
  { keys: ['wifi','internet','mreža','mreza','lozinka'], answer: 'WiFi: CommunityDay2026 · Lozinka: fiscal2026' },
  { keys: ['parking'], answer: 'Besplatan parking je u prizemlju zgrade. Kapacitet: 80 mesta.' },
];

function getAIResponse(q, t) {
  const lower = q.toLowerCase();
  for (const entry of AI_KB) {
    if (entry.keys.some(k => lower.includes(k))) return entry.answer;
  }
  return t('home_ai_fallback');
}

export default function HomeScreen({ navigation }) {
  const { TC: C } = useTheme();
  const { t, lang } = useI18n();
  const s = useMemo(() => makeStyles(C), [C]);
  const { user } = useAuth();
  const [savedCount, setSavedCount] = useState(0);
  const [unreadBroadcasts, setUnreadBroadcasts] = useState([]);
  const [aiOpen, setAiOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [aiInput, setAiInput] = useState('');

  React.useEffect(() => {
    setMessages([{ from: 'ai', text: t('home_ai_init') }]);
  }, [t]);

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem('saved_sessions').then(raw => setSavedCount(raw ? JSON.parse(raw).length : 0));
    loadBroadcasts();
  }, []));

  async function loadBroadcasts() {
    const [bcRaw, seenRaw] = await Promise.all([
      AsyncStorage.getItem('broadcast_messages'),
      AsyncStorage.getItem(`broadcast_seen_${user?.id}`),
    ]);
    const all = bcRaw ? JSON.parse(bcRaw) : [];
    const seen = new Set(seenRaw ? JSON.parse(seenRaw) : []);
    setUnreadBroadcasts(all.filter(m => !seen.has(m.id)));
  }

  async function dismissBroadcast(id) {
    const seenRaw = await AsyncStorage.getItem(`broadcast_seen_${user?.id}`);
    const seen = seenRaw ? JSON.parse(seenRaw) : [];
    await AsyncStorage.setItem(`broadcast_seen_${user?.id}`, JSON.stringify([...seen, id]));
    setUnreadBroadcasts(prev => prev.filter(m => m.id !== id));
  }

  function sendAI() {
    const q = aiInput.trim();
    if (!q) return;
    setMessages(prev => [...prev, { from: 'user', text: q }, { from: 'ai', text: getAIResponse(q, t) }]);
    setAiInput('');
  }

  const next = sessions.find(s => s.category !== 'Pauza');

  return (
    <SafeAreaView style={s.root}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.openDrawer()} style={s.menuBtn} activeOpacity={0.7}>
            <Ionicons name="menu" size={24} color={C.textPrimary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.greeting}>{t('home_welcome')}</Text>
            <Text style={s.name}>{user?.name?.split(' ')[0]}</Text>
          </View>
          <NavActions navigation={navigation} showChat={true} />
          <TouchableOpacity
            onPress={() => navigation.navigate('Settings')}
            style={[s.avatarCircle, { backgroundColor: user?.color || C.primary }]}
            activeOpacity={0.8}
          >
            <Text style={s.avatarText}>{user?.avatar}</Text>
          </TouchableOpacity>
        </View>

        {/* Event strip */}
        <View style={s.strip}>
          <View style={s.livePill}>
            <View style={s.liveDot} />
            <Text style={s.liveText}>{t('home_live')}</Text>
          </View>
          <Text style={s.stripText}>{t('home_strip')}</Text>
        </View>

        {/* Broadcast banners */}
        {unreadBroadcasts.map(msg => (
          <View key={msg.id} style={[s.broadcastCard, { borderColor: C.primary + '60', backgroundColor: C.primaryLight }]}>
            <View style={s.broadcastHeader}>
              <View style={s.broadcastIconWrap}>
                <Ionicons name="megaphone-outline" size={16} color={C.primary} />
              </View>
              <Text style={[s.broadcastFrom, { color: C.primary }]}>{t('home_broadcast_from')}</Text>
              <TouchableOpacity onPress={() => dismissBroadcast(msg.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={16} color={C.primary} />
              </TouchableOpacity>
            </View>
            <Text style={[s.broadcastText, { color: C.textPrimary }]}>{msg.text}</Text>
          </View>
        ))}

        {/* Next session */}
        <View style={s.section}>
          <Text style={s.eyebrow}>{t('home_next')}</Text>
          <TouchableOpacity style={s.nextCard} onPress={() => navigation.navigate('Program')}>
            <View style={[s.nextStripe, { backgroundColor: categoryStyle[next?.category]?.color || C.primary }]} />
            <View style={s.nextBody}>
              <Text style={s.nextTime}>{next?.time}</Text>
              <Text style={s.nextTitle}>{next ? ((lang === 'en' && next.title_en) ? next.title_en : next.title) : ''}</Text>
              {next?.speaker && <Text style={s.nextSpeaker}>{next.speaker}</Text>}
              <Text style={s.nextRoom}>{next?.room}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={C.textMuted} style={{ marginTop: 4 }} />
          </TouchableOpacity>
        </View>

        {/* Quick pills */}
        <View style={s.section}>
          <Text style={s.eyebrow}>{t('home_quick')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Pill C={C} s={s} icon="calendar-outline" label={t('nav_program')} onPress={() => navigation.navigate('Program')} />
            <Pill C={C} s={s} icon="chatbubble-outline" label="Q&A" onPress={() => navigation.navigate('QA')} />
            <Pill C={C} s={s} icon="briefcase-outline" label={t('nav_legal')} onPress={() => navigation.navigate('Pravnici')} />
            <Pill C={C} s={s} icon="people-outline" label={t('nav_attendees')} onPress={() => navigation.navigate('Ucesnici')} />
            {savedCount > 0 && <Pill C={C} s={s} icon="star" label={`${t('schedule_saved')} (${savedCount})`} accent onPress={() => navigation.navigate('Program')} />}
          </ScrollView>
        </View>

        {/* Today */}
        <View style={s.section}>
          <View style={s.sectionRow}>
            <Text style={s.eyebrow}>{t('home_today')}</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Program')}>
              <Text style={s.seeAll}>{t('home_see_all')}</Text>
            </TouchableOpacity>
          </View>
          {sessions.map(session => (
            <View key={session.id} style={s.agendaRow}>
              <Text style={s.agendaTime}>{session.time}</Text>
              <View style={[s.agendaDot, { backgroundColor: categoryStyle[session.category]?.color || C.textMuted }]} />
              <Text style={s.agendaTitle} numberOfLines={1}>{(lang === 'en' && session.title_en) ? session.title_en : session.title}</Text>
            </View>
          ))}
        </View>

        {/* Info */}
        <View style={s.section}>
          <Text style={s.eyebrow}>{t('home_info')}</Text>
          <View style={s.infoRow}>
            {[
              { icon: 'wifi-outline', label: t('home_wifi'), main: 'CommunityDay2026', sub: 'fiscal2026' },
              { icon: 'car-outline', label: t('home_parking'), main: t('home_free'), sub: `${t('home_floor')} · 80m` },
              { icon: 'information-circle-outline', label: t('home_info_desk'), main: t('home_floor'), sub: '9:00 — 18:00' },
            ].map(item => (
              <View key={item.label} style={s.infoCard}>
                <Ionicons name={item.icon} size={18} color={C.primary} />
                <Text style={s.infoLabel}>{item.label}</Text>
                <Text style={s.infoMain}>{item.main}</Text>
                <Text style={s.infoSub}>{item.sub}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* AI FAB */}
      <TouchableOpacity style={s.fab} onPress={() => setAiOpen(true)} activeOpacity={0.85}>
        <Ionicons name="help-circle-outline" size={18} color="#fff" />
        <Text style={s.fabText}>{t('home_ask')}</Text>
      </TouchableOpacity>

      {/* AI Chat Modal */}
      <Modal visible={aiOpen} animationType={Platform.OS === 'web' ? 'none' : 'slide'} presentationStyle={Platform.OS === 'web' ? undefined : 'pageSheet'} transparent={Platform.OS === 'web'} onRequestClose={() => setAiOpen(false)}>
        <SafeAreaView style={s.aiRoot}>
          <View style={s.aiHeader}>
            <View style={s.aiHeaderLeft}>
              <View style={s.aiAvatarSmall}>
                <Ionicons name="help-circle-outline" size={18} color={C.primary} />
              </View>
              <View>
                <Text style={s.aiTitle}>{t('home_assistant')}</Text>
                <Text style={s.aiSub}>{t('home_ai_sub')}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => setAiOpen(false)} style={s.aiCloseBtn}>
              <Ionicons name="close" size={20} color={C.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={s.aiMessages}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((m, i) => (
              <View key={i} style={m.from === 'ai' ? s.aiBubble : s.userBubble}>
                <Text style={m.from === 'ai' ? s.aiBubbleText : s.userBubbleText}>{m.text}</Text>
              </View>
            ))}
          </ScrollView>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={s.aiInputBar}>
              <TextInput
                style={s.aiInput}
                placeholder={t('home_ai_ph')}
                placeholderTextColor={C.textMuted}
                value={aiInput}
                onChangeText={setAiInput}
                onSubmitEditing={sendAI}
                returnKeyType="send"
                multiline={false}
              />
              <TouchableOpacity
                style={[s.aiSendBtn, !aiInput.trim() && { opacity: 0.4 }]}
                onPress={sendAI}
                disabled={!aiInput.trim()}
              >
                <Ionicons name="arrow-up" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Pill({ C, s, icon, label, onPress, accent }) {
  return (
    <TouchableOpacity
      style={[s.pill, accent && { backgroundColor: C.accentLight, borderColor: C.accent }]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={14} color={accent ? C.accent : C.primary} />
      <Text style={[s.pillText, accent && { color: C.accent }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8,
    },
    menuBtn: { padding: 4 },
    greeting: { ...font.regular, fontSize: 13, color: C.textMuted, lineHeight: 18 },
    name: { ...font.heavy, fontSize: 26, color: C.textPrimary, letterSpacing: -0.3, marginTop: 1, lineHeight: 34 },
    avatarCircle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
    avatarText: { ...font.bold, color: '#fff', fontSize: 13 },
    strip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingBottom: 16 },
    livePill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.greenLight, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
    liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
    liveText: { ...font.bold, color: C.green, fontSize: 11 },
    stripText: { ...font.medium, fontSize: 13, color: C.textSecondary },
    section: { paddingHorizontal: 24, marginBottom: 28 },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    eyebrow: { ...font.bold, fontSize: 11, color: C.textMuted, letterSpacing: 1.2, marginBottom: 12 },
    seeAll: { ...font.semibold, fontSize: 13, color: C.primary },
    nextCard: {
      flexDirection: 'row', backgroundColor: C.surface, borderRadius: 10,
      borderWidth: 1, borderColor: C.border,
      shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
    },
    nextStripe: { width: 4, borderTopLeftRadius: 10, borderBottomLeftRadius: 10 },
    nextBody: { flex: 1, padding: 14, paddingVertical: 16 },
    nextTime: { ...font.bold, fontSize: 12, color: C.textMuted, marginBottom: 4 },
    nextTitle: { ...font.bold, fontSize: 15, color: C.textPrimary, letterSpacing: -0.2, marginBottom: 3 },
    nextSpeaker: { ...font.regular, fontSize: 13, color: C.textSecondary, marginBottom: 3 },
    nextRoom: { ...font.regular, fontSize: 12, color: C.textMuted },
    pill: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      backgroundColor: C.surface, borderRadius: 8,
      paddingHorizontal: 14, paddingVertical: 9,
      borderWidth: 1, borderColor: C.border,
    },
    pillText: { ...font.semibold, fontSize: 13, color: C.primary },
    agendaRow: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.surface,
    },
    agendaTime: { ...font.semibold, width: 42, fontSize: 12, color: C.textMuted },
    agendaDot: { width: 7, height: 7, borderRadius: 4 },
    agendaTitle: { ...font.medium, flex: 1, fontSize: 13, color: C.textPrimary },
    infoRow: { flexDirection: 'row', gap: 10 },
    infoCard: { flex: 1, backgroundColor: C.surface, borderRadius: 10, padding: 12, gap: 2, borderWidth: 1, borderColor: C.border },
    infoLabel: { ...font.bold, fontSize: 10, color: C.textMuted, letterSpacing: 0.6, marginTop: 6 },
    infoMain: { ...font.bold, fontSize: 12, color: C.textPrimary },
    infoSub: { ...font.regular, fontSize: 11, color: C.textMuted },
    fab: {
      position: 'absolute', bottom: 24, right: 24,
      borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18,
      backgroundColor: C.primary, flexDirection: 'row', alignItems: 'center', gap: 6,
      shadowColor: C.primary, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    },
    fabText: { ...font.medium, color: C.onPrimary, fontSize: 14 },
    aiRoot: { flex: 1, backgroundColor: C.bg },
    aiHeader: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingVertical: 14,
      borderBottomWidth: 1, borderBottomColor: C.border,
    },
    aiHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    aiAvatarSmall: {
      width: 34, height: 34, borderRadius: 10,
      backgroundColor: C.primaryLight, alignItems: 'center', justifyContent: 'center',
    },
    aiTitle: { ...font.bold, fontSize: 15, color: C.textPrimary },
    aiSub: { ...font.regular, fontSize: 12, color: C.textMuted },
    aiCloseBtn: {
      width: 32, height: 32, borderRadius: 16,
      backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center',
    },
    aiMessages: { flex: 1, backgroundColor: C.bg },
    aiBubble: {
      backgroundColor: C.surface, borderRadius: 14, padding: 14,
      alignSelf: 'flex-start', maxWidth: '85%',
      borderWidth: 1, borderColor: C.border,
    },
    aiBubbleText: { ...font.regular, color: C.textPrimary, fontSize: 14, lineHeight: 20 },
    userBubble: {
      backgroundColor: C.primary, borderRadius: 14, padding: 14,
      alignSelf: 'flex-end', maxWidth: '85%',
    },
    userBubbleText: { ...font.regular, color: C.onPrimary, fontSize: 14, lineHeight: 20 },
    aiInputBar: {
      flexDirection: 'row', gap: 10, padding: 16,
      borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg,
    },
    aiInput: {
      flex: 1, backgroundColor: C.surface, borderRadius: 8,
      paddingHorizontal: 16, paddingVertical: 11,
      fontSize: 15, color: C.textPrimary,
      borderWidth: 1, borderColor: C.border,
      ...font.regular,
    },
    aiSendBtn: {
      width: 42, height: 42, borderRadius: 8,
      backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center',
    },
    broadcastCard: {
      marginHorizontal: 24, marginBottom: 16,
      borderRadius: 12, borderWidth: 1.5, padding: 14, gap: 8,
    },
    broadcastHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    broadcastIconWrap: { width: 28, height: 28, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.06)', alignItems: 'center', justifyContent: 'center' },
    broadcastFrom: { ...font.bold, fontSize: 12, flex: 1 },
    broadcastText: { ...font.regular, fontSize: 14, lineHeight: 20 },
  });
}
