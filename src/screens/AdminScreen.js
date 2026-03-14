import React, { useState, useEffect, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList, Platform,
  TextInput, KeyboardAvoidingView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/i18nContext';
import { DEMO_USERS, polls as INITIAL_POLLS } from '../data/mockData';

const TAB_KEYS = [
  { key: 'attendance', labelKey: 'admin_attendance', icon: 'people-outline' },
  { key: 'polls', labelKey: 'admin_polls_tab', icon: 'bar-chart-outline' },
  { key: 'qa', labelKey: 'admin_questions_tab', icon: 'chatbubble-outline' },
  { key: 'guestbook', labelKey: 'admin_guestbook_tab', icon: 'book-outline' },
  { key: 'broadcast', labelKey: 'admin_broadcast', icon: 'megaphone-outline' },
];

export default function AdminScreen({ navigation }) {
  const { TC: C } = useTheme();
  const { user } = useAuth();
  const { t } = useI18n();
  const s = useMemo(() => makeStyles(C), [C]);
  const [tab, setTab] = useState('attendance');
  const [attendance, setAttendance] = useState([]);
  const [polls, setPolls] = useState([]);
  const [guestbook, setGuestbook] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [broadcasts, setBroadcasts] = useState([]);
  const [broadcastText, setBroadcastText] = useState('');

  useEffect(() => {
    loadAll();
    const unsub = navigation.addListener('focus', loadAll);
    return unsub;
  }, [navigation]);

  async function loadAll() {
    // Load attendance
    const keys = await AsyncStorage.getAllKeys();
    const checkinKeys = keys.filter(k => k.startsWith('checkin_'));
    const checkins = [];
    for (const k of checkinKeys) {
      const raw = await AsyncStorage.getItem(k);
      if (raw) checkins.push(JSON.parse(raw));
    }
    // Filter out admin itself
    checkins.sort((a, b) => b.ts - a.ts);
    setAttendance(checkins.filter(c => !DEMO_USERS[c.email]?.isAdmin));

    // Load polls
    const pollsRaw = await AsyncStorage.getItem('polls_v2');
    setPolls(pollsRaw ? JSON.parse(pollsRaw) : INITIAL_POLLS);

    // Load guestbook
    const gbRaw = await AsyncStorage.getItem('guestbook');
    setGuestbook(gbRaw ? JSON.parse(gbRaw) : []);

    // Load Q&A questions
    const qaRaw = await AsyncStorage.getItem('qa_v2');
    setQuestions(qaRaw ? JSON.parse(qaRaw) : []);

    // Load broadcasts
    const bcRaw = await AsyncStorage.getItem('broadcast_messages');
    setBroadcasts(bcRaw ? JSON.parse(bcRaw) : []);
  }

  async function sendBroadcast() {
    const text = broadcastText.trim();
    if (!text) return;
    const msg = { id: Date.now().toString(), text, ts: Date.now(), from: user.name };
    const updated = [msg, ...broadcasts];
    setBroadcasts(updated);
    await AsyncStorage.setItem('broadcast_messages', JSON.stringify(updated));
    setBroadcastText('');
    Alert.alert('', t('admin_broadcast_sent'));
  }

  async function markAnswered(qId) {
    const updated = questions.map(q => q.id === qId ? { ...q, answered: true } : q);
    setQuestions(updated);
    await AsyncStorage.setItem('qa_v2', JSON.stringify(updated));
  }

  function formatTs(ts) {
    return new Date(ts).toLocaleTimeString('sr-RS', { hour: '2-digit', minute: '2-digit' });
  }

  return (
    <SafeAreaView style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-down" size={22} color={C.textSecondary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Admin Panel</Text>
          <Text style={s.headerSub}>Community Day 2026</Text>
        </View>
        <TouchableOpacity onPress={loadAll} style={{ padding: 8 }}>
          <Ionicons name="refresh-outline" size={20} color={C.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Quick stats bar */}
      <View style={s.quickStats}>
        <View style={s.qStat}>
          <Text style={[s.qStatNum, { color: C.primary }]}>{attendance.length}</Text>
          <Text style={s.qStatLabel}>{t('admin_present')}</Text>
        </View>
        <View style={s.qStatDivider} />
        <View style={s.qStat}>
          <Text style={[s.qStatNum, { color: C.green }]}>{polls.reduce((a, p) => a + p.votes.reduce((b, v) => b + v, 0), 0)}</Text>
          <Text style={s.qStatLabel}>{t('admin_votes')}</Text>
        </View>
        <View style={s.qStatDivider} />
        <View style={s.qStat}>
          <Text style={[s.qStatNum, { color: C.accent }]}>{questions.length}</Text>
          <Text style={s.qStatLabel}>{t('admin_questions_tab')}</Text>
        </View>
        <View style={s.qStatDivider} />
        <View style={s.qStat}>
          <Text style={[s.qStatNum, { color: C.secondary }]}>{guestbook.length}</Text>
          <Text style={s.qStatLabel}>{t('admin_guestbook_tab')}</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={s.tabs}>
        {TAB_KEYS.map(tb => (
          <TouchableOpacity
            key={tb.key}
            style={[s.tab, tab === tb.key && s.tabOn]}
            onPress={() => setTab(tb.key)}
            activeOpacity={0.8}
          >
            <Ionicons name={tb.icon} size={16} color={tab === tb.key ? C.primary : C.textMuted} />
            <Text style={[s.tabText, tab === tb.key && s.tabTextOn]}>{t(tb.labelKey)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {tab === 'attendance' && (
        <FlatList
          data={attendance}
          keyExtractor={item => item.userId}
          contentContainerStyle={s.list}
          ListHeaderComponent={
            <View style={s.statsBar}>
              <View style={s.statBox}>
                <Text style={[s.statNum, { color: C.primary }]}>{attendance.length}</Text>
                <Text style={s.statLabel}>{t('admin_present')}</Text>
              </View>
              <View style={s.statBox}>
                <Text style={[s.statNum, { color: C.green }]}>{Object.keys(DEMO_USERS).filter(e => !DEMO_USERS[e].isAdmin).length}</Text>
                <Text style={s.statLabel}>{t('admin_registered')}</Text>
              </View>
              <View style={s.statBox}>
                <Text style={[s.statNum, { color: C.accent }]}>
                  {Math.round((attendance.length / Math.max(Object.keys(DEMO_USERS).filter(e => !DEMO_USERS[e].isAdmin).length, 1)) * 100)}%
                </Text>
                <Text style={s.statLabel}>{t('admin_response_rate')}</Text>
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View style={s.attendeeRow}>
              <View style={[s.avatar, { backgroundColor: item.color || C.primary }]}>
                <Text style={s.avatarText}>{item.avatar}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.attName}>{item.name}</Text>
                <Text style={s.attRole}>{item.role} · {item.company}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <View style={[s.checkinBadge, { backgroundColor: C.greenLight }]}>
                  <Ionicons name="checkmark-circle" size={12} color={C.green} />
                  <Text style={[s.checkinText, { color: C.green }]}>{t('admin_checked_in')}</Text>
                </View>
                <Text style={s.attTime}>{formatTs(item.ts)}</Text>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="people-outline" size={40} color={C.border} />
              <Text style={s.emptyText}>{t('admin_no_checkins')}</Text>
            </View>
          }
        />
      )}

      {tab === 'polls' && (
        <ScrollView contentContainerStyle={s.list}>
          {polls.map(poll => {
            const total = poll.votes.reduce((a, b) => a + b, 0);
            const maxVotes = Math.max(...poll.votes, 1);
            return (
              <View key={poll.id} style={s.pollCard}>
                <Text style={s.pollQ}>{poll.question}</Text>
                <Text style={s.pollTotal}>{total} {t('admin_votes_total')}</Text>
                {poll.options.map((opt, i) => {
                  const pct = total > 0 ? Math.round((poll.votes[i] / total) * 100) : 0;
                  const isWinner = poll.votes[i] === maxVotes && total > 0;
                  return (
                    <View key={opt} style={s.pollOptRow}>
                      <View style={s.pollOptLabelRow}>
                        <Text style={[s.pollOptText, isWinner && { color: C.primary, ...font.bold }]}>{opt}</Text>
                        <Text style={[s.pollPct, isWinner && { color: C.primary }]}>{pct}% ({poll.votes[i]})</Text>
                      </View>
                      <View style={s.pollBarBg}>
                        <View style={[s.pollBarFill, { width: `${pct}%`, backgroundColor: isWinner ? C.primary : C.border }]} />
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>
      )}

      {tab === 'qa' && (
        <FlatList
          data={[...questions].sort((a, b) => b.upvotes.length - a.upvotes.length || b.ts - a.ts)}
          keyExtractor={item => item.id}
          contentContainerStyle={s.list}
          ListHeaderComponent={
            <View style={s.statsBar}>
              <View style={s.statBox}>
                <Text style={[s.statNum, { color: C.primary }]}>{questions.length}</Text>
                <Text style={s.statLabel}>{t('admin_total')}</Text>
              </View>
              <View style={s.statBox}>
                <Text style={[s.statNum, { color: C.green }]}>{questions.filter(q => q.answered).length}</Text>
                <Text style={s.statLabel}>{t('admin_answered')}</Text>
              </View>
              <View style={s.statBox}>
                <Text style={[s.statNum, { color: C.accent }]}>{questions.reduce((a, q) => a + q.upvotes.length, 0)}</Text>
                <Text style={s.statLabel}>{t('admin_votes')}</Text>
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[s.qAdminCard, item.answered && { opacity: 0.65 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <View style={[s.avatar, { backgroundColor: item.color || C.primary, width: 34, height: 34 }]}>
                  <Text style={[s.avatarText, { fontSize: 11 }]}>{item.avatar}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.attName}>{item.author}</Text>
                  <Text style={s.attRole}>{item.company}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="arrow-up-circle-outline" size={14} color={C.primary} />
                  <Text style={{ ...font.bold, fontSize: 13, color: C.primary }}>{item.upvotes.length}</Text>
                </View>
              </View>
              {item.directedTo && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 }}>
                  <Ionicons name="arrow-forward-circle-outline" size={13} color={C.secondary} />
                  <Text style={{ ...font.semibold, fontSize: 12, color: C.secondary }}>@ {item.directedTo.name}</Text>
                </View>
              )}
              <Text style={{ ...font.regular, fontSize: 14, color: C.textPrimary, lineHeight: 20, marginBottom: 10 }}>
                {item.text}
              </Text>
              {item.answered ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="checkmark-circle" size={14} color={C.green} />
                  <Text style={{ ...font.medium, fontSize: 12, color: C.green }}>{t('admin_answered_badge')}</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.greenLight, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, alignSelf: 'flex-start' }}
                  onPress={() => markAnswered(item.id)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="checkmark-outline" size={14} color={C.green} />
                  <Text style={{ ...font.medium, fontSize: 12, color: C.green }}>{t('admin_mark_answered')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="chatbubble-outline" size={40} color={C.border} />
              <Text style={s.emptyText}>{t('admin_no_questions')}</Text>
            </View>
          }
        />
      )}

      {tab === 'broadcast' && (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={s.bcCompose}>
            <TextInput
              style={s.bcInput}
              placeholder={t('admin_broadcast_ph')}
              placeholderTextColor={C.textMuted}
              value={broadcastText}
              onChangeText={setBroadcastText}
              multiline
              maxLength={500}
            />
            <View style={s.bcCharRow}>
              <Text style={{ ...font.regular, fontSize: 12, color: broadcastText.length > 450 ? C.red : C.textMuted }}>
                {broadcastText.length}/500
              </Text>
            </View>
            <TouchableOpacity
              style={[s.bcSendBtn, !broadcastText.trim() && { opacity: 0.4 }]}
              onPress={sendBroadcast}
              disabled={!broadcastText.trim()}
              activeOpacity={0.8}
            >
              <Ionicons name="megaphone-outline" size={16} color="#fff" />
              <Text style={s.bcSendBtnText}>{t('admin_broadcast_send')}</Text>
            </TouchableOpacity>
          </View>
          <Text style={s.bcHistoryLabel}>{t('admin_broadcast_history')}</Text>
          <FlatList
            data={broadcasts}
            keyExtractor={item => item.id}
            contentContainerStyle={[s.list, { paddingTop: 0 }]}
            ListEmptyComponent={
              <View style={s.empty}>
                <Ionicons name="megaphone-outline" size={40} color={C.border} />
                <Text style={s.emptyText}>{t('admin_broadcast_empty')}</Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={s.bcCard}>
                <Text style={s.bcCardText}>{item.text}</Text>
                <Text style={s.bcCardMeta}>{item.from} · {formatTs(item.ts)}</Text>
              </View>
            )}
          />
        </KeyboardAvoidingView>
      )}

      {tab === 'guestbook' && (
        <FlatList
          data={guestbook}
          keyExtractor={item => item.id}
          contentContainerStyle={s.list}
          ListHeaderComponent={
            guestbook.length > 0 ? (
              <View style={s.gbStats}>
                <Text style={s.gbStatsText}>
                  {guestbook.filter(e => e.type === 'praise').length} {t('admin_praise')} · {guestbook.filter(e => e.type === 'critique').length} {t('admin_critique')} · {guestbook.filter(e => e.type === 'suggestion').length} {t('admin_suggestion')}
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <View style={s.gbCard}>
              <View style={s.gbCardHeader}>
                <View style={[s.avatar, { backgroundColor: item.color || C.primary, width: 34, height: 34 }]}>
                  <Text style={[s.avatarText, { fontSize: 11 }]}>{item.avatar || item.name?.slice(0, 2)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.gbName}>{item.name}</Text>
                  <Text style={s.gbCompany}>{item.company}</Text>
                </View>
                <View style={[s.gbTypeBadge, { backgroundColor: item.type === 'praise' ? C.greenLight : item.type === 'critique' ? C.redLight : C.primaryLight }]}>
                  <Text style={[s.gbTypeText, { color: item.type === 'praise' ? C.green : item.type === 'critique' ? C.red : C.primary }]}>
                    {item.type === 'praise' ? t('admin_praise') : item.type === 'critique' ? t('admin_critique') : t('admin_suggestion')}
                  </Text>
                </View>
              </View>
              <Text style={s.gbText}>{item.text}</Text>
              <Text style={s.gbTime}>{formatTs(item.ts)}</Text>
            </View>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="book-outline" size={40} color={C.border} />
              <Text style={s.emptyText}>{t('admin_no_feedback')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border },
    backBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { ...font.bold, fontSize: 17, color: C.textPrimary },
    headerSub: { ...font.regular, fontSize: 12, color: C.textMuted, marginTop: 1 },
    tabs: { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 12, gap: 8 },
    tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
    tabOn: { backgroundColor: C.primaryLight, borderColor: C.primary },
    tabText: { ...font.medium, fontSize: 12, color: C.textMuted },
    tabTextOn: { color: C.primary },
    list: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
    statsBar: { flexDirection: 'row', gap: 10, marginBottom: 4 },
    statBox: { flex: 1, backgroundColor: C.surface, borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
    statNum: { ...font.heavy, fontSize: 28, letterSpacing: -1 },
    statLabel: { ...font.regular, fontSize: 11, color: C.textMuted, marginTop: 2 },
    attendeeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.surface },
    avatar: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    avatarText: { ...font.bold, color: '#fff', fontSize: 13 },
    attName: { ...font.bold, fontSize: 14, color: C.textPrimary },
    attRole: { ...font.regular, fontSize: 12, color: C.textSecondary, marginTop: 1 },
    attTime: { ...font.regular, fontSize: 11, color: C.textMuted, marginTop: 3 },
    checkinBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    checkinText: { ...font.bold, fontSize: 11 },
    empty: { paddingTop: 60, alignItems: 'center', gap: 8 },
    emptyText: { ...font.regular, fontSize: 14, color: C.textMuted },
    pollCard: { backgroundColor: C.surface, borderRadius: 10, padding: 16, borderWidth: 1, borderColor: C.border, gap: 10 },
    pollQ: { ...font.bold, fontSize: 15, color: C.textPrimary, lineHeight: 20 },
    pollTotal: { ...font.regular, fontSize: 12, color: C.textMuted },
    pollOptRow: { gap: 4 },
    pollOptLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    pollOptText: { ...font.medium, fontSize: 13, color: C.textPrimary, flex: 1 },
    pollPct: { ...font.bold, fontSize: 13, color: C.textSecondary },
    pollBarBg: { height: 6, backgroundColor: C.bg, borderRadius: 3, overflow: 'hidden' },
    pollBarFill: { height: 6, borderRadius: 3 },
    gbStats: { paddingVertical: 8, marginBottom: 4 },
    gbStatsText: { ...font.medium, fontSize: 13, color: C.textSecondary },
    gbCard: { backgroundColor: C.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: C.border, gap: 8 },
    gbCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    gbName: { ...font.bold, fontSize: 13, color: C.textPrimary },
    gbCompany: { ...font.regular, fontSize: 11, color: C.textMuted },
    gbTypeBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
    gbTypeText: { ...font.bold, fontSize: 11 },
    gbText: { ...font.regular, fontSize: 14, color: C.textPrimary, lineHeight: 20 },
    gbTime: { ...font.regular, fontSize: 11, color: C.textMuted },
    quickStats: {
      flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 12,
      backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border,
    },
    qStat: { flex: 1, alignItems: 'center' },
    qStatNum: { ...font.heavy, fontSize: 22, letterSpacing: -0.5 },
    qStatLabel: { ...font.regular, fontSize: 10, color: C.textMuted, marginTop: 1 },
    qStatDivider: { width: 1, backgroundColor: C.border, marginVertical: 4 },
    qAdminCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 14,
      borderWidth: 1, borderColor: C.border,
    },
    bcCompose: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
    bcInput: {
      ...font.regular, backgroundColor: C.surface, borderRadius: 12, padding: 16,
      fontSize: 15, color: C.textPrimary, minHeight: 100, textAlignVertical: 'top',
      borderWidth: 1, borderColor: C.border,
    },
    bcCharRow: { alignItems: 'flex-end', marginTop: 4, marginBottom: 10 },
    bcSendBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      backgroundColor: C.primary, borderRadius: 10, paddingVertical: 13,
      shadowColor: C.primary, shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    bcSendBtnText: { ...font.medium, color: '#fff', fontSize: 15 },
    bcHistoryLabel: {
      ...font.mono, fontSize: 10, color: C.textMuted, letterSpacing: 1,
      paddingHorizontal: 20, marginBottom: 10, marginTop: 4,
    },
    bcCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 14,
      borderWidth: 1, borderColor: C.border, gap: 6,
    },
    bcCardText: { ...font.regular, fontSize: 14, color: C.textPrimary, lineHeight: 20 },
    bcCardMeta: { ...font.regular, fontSize: 11, color: C.textMuted },
  });
}
