import React, { useState, useCallback, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, Alert, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { sessions, categoryStyle, legalAdvisors } from '../data/mockData';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';
import { useAuth } from '../context/AuthContext';
import NavActions from '../components/NavActions';

const SAVED_KEY = 'saved_sessions';
const RATINGS_KEY = 'ratings';
const APPOINTMENTS_KEY = 'appointments';

async function scheduleSessionReminder(session, t) {
  if (Platform.OS === 'web') {
    Alert.alert('', t('schedule_notif_web'));
    return;
  }
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('', t('schedule_notif_denied'));
    return;
  }
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of existing) {
    if (n.content.data?.sessionId === session.id) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${t('schedule_in_15min')} ${session.title}`,
      body: `${session.room}${session.speaker ? ` · ${session.speaker}` : ''}`,
      data: { sessionId: session.id },
      ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
    },
    trigger: { seconds: 10 },
  });
  Alert.alert(t('schedule_reminder_set'), `${session.title}\n\n${t('schedule_demo_note')}`);
}

export default function ScheduleScreen({ navigation }) {
  const { TC: C } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const s = useMemo(() => makeStyles(C), [C]);

  const [selected, setSelected] = useState(null);
  const [saved, setSaved] = useState([]);
  const [ratings, setRatings] = useState({});
  const [tab, setTab] = useState('all');
  const [appointments, setAppointments] = useState({});

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem(SAVED_KEY).then(r => r && setSaved(JSON.parse(r)));
    AsyncStorage.getItem(RATINGS_KEY).then(r => r && setRatings(JSON.parse(r)));
    AsyncStorage.getItem(APPOINTMENTS_KEY).then(r => r && setAppointments(JSON.parse(r)));
  }, []));

  async function toggleSave(id) {
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id];
    setSaved(next);
    await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(next));
  }

  async function rate(sessionId, stars) {
    const next = { ...ratings, [sessionId]: stars };
    setRatings(next);
    await AsyncStorage.setItem(RATINGS_KEY, JSON.stringify(next));
  }

  // Build lawyer consultation sessions from booked appointments
  const legalSessions = useMemo(() => {
    const result = [];
    Object.entries(appointments).forEach(([advisorId, slots]) => {
      const advisor = legalAdvisors.find(a => a.id === advisorId);
      if (!advisor) return;
      Object.entries(slots).forEach(([slot, bookedUserId]) => {
        if (bookedUserId !== user.id) return;
        result.push({
          id: `legal_${advisorId}_${slot}`,
          time: slot,
          title: `${t('schedule_consultation')}: ${advisor.name}`,
          speaker: advisor.specialty,
          room: advisor.room,
          category: 'Konsultacija',
          isLegal: true,
          advisorColor: advisor.color,
        });
      });
    });
    return result.sort((a, b) => a.time.localeCompare(b.time));
  }, [appointments, t, user.id]);

  // Merge and sort all sessions
  const allSessions = useMemo(() => {
    const merged = [...sessions, ...legalSessions];
    return merged.sort((a, b) => a.time.localeCompare(b.time));
  }, [legalSessions]);

  const displayed = tab === 'saved'
    ? allSessions.filter(s => saved.includes(s.id) || s.isLegal)
    : allSessions;

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="menu" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <View>
          <Text style={s.headerTitle}>{t('nav_program')}</Text>
          <Text style={s.headerSub}>{t('legal_cal_date')}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <NavActions navigation={navigation} />
      </View>

      <View style={s.tabs}>
        {[['all', t('schedule_all')], ['saved', `${t('schedule_saved')}${saved.length > 0 ? ` (${saved.length})` : ''}`]].map(([k, l]) => (
          <TouchableOpacity key={k} style={[s.tab, tab === k && s.tabOn]} onPress={() => setTab(k)}>
            <Text style={[s.tabText, tab === k && s.tabTextOn]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
        {tab === 'saved' && displayed.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="star-outline" size={44} color={C.border} />
            <Text style={s.emptyTitle}>{t('schedule_empty')}</Text>
            <Text style={s.emptySub}>{t('schedule_empty_sub')}</Text>
          </View>
        ) : displayed.map(item => (
          <TouchableOpacity key={item.id} style={s.row} onPress={() => setSelected(item)}>
            <View style={s.timeCol}>
              <Text style={s.time}>{item.time}</Text>
              <View style={[s.dot, { backgroundColor: item.isLegal ? item.advisorColor : (categoryStyle[item.category]?.color || C.textMuted) }]} />
              <View style={s.line} />
            </View>
            <View style={s.rowBody}>
              <View style={[s.badge, {
                backgroundColor: item.isLegal ? item.advisorColor + '20' : categoryStyle[item.category]?.bg,
              }]}>
                <Text style={[s.badgeText, {
                  color: item.isLegal ? item.advisorColor : categoryStyle[item.category]?.color,
                }]}>{item.category}</Text>
              </View>
              <Text style={s.rowTitle}>{(lang === 'en' && item.title_en) ? item.title_en : item.title}</Text>
              {item.speaker && <Text style={s.rowSpeaker}>{item.speaker}</Text>}
              <Text style={s.rowRoom}>{item.room}</Text>
              {ratings[item.id] && (
                <View style={s.starsRow}>
                  {[1,2,3,4,5].map(i => (
                    <Ionicons key={i} name={i <= ratings[item.id] ? 'star' : 'star-outline'} size={11} color={C.accent} />
                  ))}
                </View>
              )}
            </View>
            {!item.isLegal && (
              <TouchableOpacity onPress={() => toggleSave(item.id)} style={s.starBtn}>
                <Ionicons
                  name={saved.includes(item.id) ? 'star' : 'star-outline'}
                  size={18}
                  color={saved.includes(item.id) ? C.accent : C.border}
                />
              </TouchableOpacity>
            )}
            {item.isLegal && (
              <View style={[s.legalBadge, { backgroundColor: item.advisorColor + '20' }]}>
                <Ionicons name="briefcase-outline" size={14} color={item.advisorColor} />
              </View>
            )}
          </TouchableOpacity>
        ))}
        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal visible={!!selected} animationType="slide" presentationStyle="pageSheet">
        {selected && (
          <SafeAreaView style={s.modal}>
            <TouchableOpacity style={s.closeBtn} onPress={() => setSelected(null)}>
              <Ionicons name="close" size={22} color={C.textSecondary} />
            </TouchableOpacity>
            <ScrollView contentContainerStyle={s.modalScroll}>
              <View style={[s.badge, {
                backgroundColor: selected.isLegal ? selected.advisorColor + '20' : categoryStyle[selected.category]?.bg,
                alignSelf: 'flex-start',
              }]}>
                <Text style={[s.badgeText, {
                  color: selected.isLegal ? selected.advisorColor : categoryStyle[selected.category]?.color,
                }]}>{selected.category}</Text>
              </View>
              <Text style={s.modalTitle}>{(lang === 'en' && selected.title_en) ? selected.title_en : selected.title}</Text>
              <View style={s.metaList}>
                {[
                  { icon: 'time-outline', text: selected.time },
                  selected.speaker && { icon: 'person-outline', text: selected.speaker },
                  { icon: 'location-outline', text: selected.room },
                ].filter(Boolean).map((item, i) => (
                  <View key={i} style={s.metaItem}>
                    <Ionicons name={item.icon} size={15} color={C.textSecondary} />
                    <Text style={s.metaText}>{item.text}</Text>
                  </View>
                ))}
              </View>
              {selected.description && <Text style={s.desc}>{(lang === 'en' && selected.description_en) ? selected.description_en : selected.description}</Text>}

              {!selected.isLegal && (
                <>
                  <View style={s.ratingSection}>
                    <Text style={s.ratingLabel}>{t('schedule_rate')}</Text>
                    <View style={s.ratingStars}>
                      {[1,2,3,4,5].map(i => (
                        <TouchableOpacity key={i} onPress={() => rate(selected.id, i)}>
                          <Ionicons name={i <= (ratings[selected.id] || 0) ? 'star' : 'star-outline'} size={30} color={C.accent} />
                        </TouchableOpacity>
                      ))}
                    </View>
                    {ratings[selected.id] && (
                      <Text style={s.ratingDone}>{t('schedule_rated')} {ratings[selected.id]}/5 ★</Text>
                    )}
                  </View>

                  <TouchableOpacity
                    style={s.notifBtn}
                    onPress={() => scheduleSessionReminder(selected, t)}
                  >
                    <Ionicons name="notifications-outline" size={16} color={C.primary} />
                    <Text style={s.notifBtnText}>{t('schedule_reminder')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[s.saveBtn, saved.includes(selected.id) && s.saveBtnOn]}
                    onPress={() => toggleSave(selected.id)}
                  >
                    <Ionicons
                      name={saved.includes(selected.id) ? 'star' : 'star-outline'}
                      size={15}
                      color={saved.includes(selected.id) ? C.onPrimary : C.primary}
                    />
                    <Text style={[s.saveBtnText, saved.includes(selected.id) && { color: C.onPrimary }]}>
                      {saved.includes(selected.id) ? t('schedule_remove') : t('schedule_add')}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {selected.isLegal && (
                <TouchableOpacity
                  style={s.notifBtn}
                  onPress={() => { setSelected(null); navigation.navigate('Pravnici'); }}
                >
                  <Ionicons name="briefcase-outline" size={16} color={C.primary} />
                  <Text style={s.notifBtnText}>{t('nav_legal')}</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
    menuBtn: { padding: 4 },
    headerTitle: { ...font.heavy, fontSize: 26, color: C.textPrimary, letterSpacing: -0.3, lineHeight: 34 },
    headerSub: { ...font.regular, fontSize: 13, color: C.textMuted, marginTop: 3 },
    tabs: {
      flexDirection: 'row', marginHorizontal: 24, marginVertical: 14,
      backgroundColor: C.surface, borderRadius: 12, padding: 3,
      borderWidth: 1, borderColor: C.border,
    },
    tab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10 },
    tabOn: { backgroundColor: C.bg, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
    tabText: { ...font.semibold, fontSize: 13, color: C.textMuted },
    tabTextOn: { color: C.textPrimary },
    list: { paddingHorizontal: 24 },
    row: {
      flexDirection: 'row', paddingVertical: 13,
      borderBottomWidth: 1, borderBottomColor: C.surface,
    },
    timeCol: { width: 46, alignItems: 'center', marginRight: 12 },
    time: { ...font.bold, fontSize: 12, color: C.textMuted, marginBottom: 6 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    line: { flex: 1, width: 1, backgroundColor: C.border, marginTop: 4 },
    rowBody: { flex: 1 },
    badge: { alignSelf: 'flex-start', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 5 },
    badgeText: { ...font.mono, fontSize: 10 },
    rowTitle: { ...font.bold, fontSize: 14, color: C.textPrimary, marginBottom: 3 },
    rowSpeaker: { ...font.regular, fontSize: 12, color: C.textSecondary, marginBottom: 2 },
    rowRoom: { ...font.regular, fontSize: 12, color: C.textMuted },
    starsRow: { flexDirection: 'row', gap: 2, marginTop: 4 },
    starBtn: { paddingLeft: 10, paddingTop: 2 },
    legalBadge: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginLeft: 8 },
    empty: { paddingTop: 60, alignItems: 'center', gap: 8 },
    emptyTitle: { ...font.bold, fontSize: 16, color: C.textSecondary },
    emptySub: { ...font.regular, fontSize: 13, color: C.textMuted, textAlign: 'center' },
    modal: { flex: 1, backgroundColor: C.bg },
    closeBtn: { alignSelf: 'flex-end', padding: 16 },
    modalScroll: { paddingHorizontal: 24, paddingBottom: 40 },
    modalTitle: { ...font.heavy, fontSize: 22, color: C.textPrimary, marginVertical: 10, letterSpacing: -0.3, lineHeight: 30 },
    metaList: { gap: 8, marginBottom: 16 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    metaText: { ...font.regular, fontSize: 14, color: C.textSecondary },
    desc: { ...font.regular, fontSize: 14, color: C.textSecondary, lineHeight: 21, marginBottom: 24 },
    ratingSection: { alignItems: 'center', marginBottom: 20, gap: 8 },
    ratingLabel: { ...font.semibold, fontSize: 13, color: C.textMuted },
    ratingStars: { flexDirection: 'row', gap: 6 },
    ratingDone: { ...font.semibold, color: C.accent, fontSize: 13 },
    notifBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderWidth: 1, borderColor: C.primary + '40', backgroundColor: C.primaryLight,
      borderRadius: 8, paddingVertical: 13, marginBottom: 10,
    },
    notifBtnText: { ...font.semibold, color: C.primary, fontSize: 14 },
    saveBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
      borderRadius: 8, paddingVertical: 13,
    },
    saveBtnOn: { backgroundColor: C.primary, borderColor: C.primary },
    saveBtnText: { ...font.semibold, color: C.primary, fontSize: 14 },
    homeBtn: { padding: 8 },
  });
}
