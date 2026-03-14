import React, { useState, useEffect, useMemo } from 'react';
import { font } from '../theme';
import { useTheme } from '../context/ThemeContext';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { legalAdvisors } from '../data/mockData';
import { useQueue } from '../context/QueueContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/i18nContext';
import NavActions from '../components/NavActions';

// ALL_COUNTRIES built dynamically with t() inside component

export default function LegalScreen({ navigation }) {
  const { TC: C } = useTheme();
  const s = useMemo(() => makeStyles(C), [C]);
  const { user } = useAuth();
  const { t } = useI18n();
  const { getQueue, getPosition, joinQueue, leaveQueue } = useQueue();
  const allCountries = useMemo(() => [t('legal_all'), ...new Set(legalAdvisors.flatMap(a => a.countries))], [t]);
  const [country, setCountry] = useState(null);
  const [selected, setSelected] = useState(null);
  const [appointments, setAppointments] = useState({});
  const [modalTab, setModalTab] = useState('queue');

  useEffect(() => {
    AsyncStorage.getItem('appointments').then(raw => {
      if (raw) {
        try { setAppointments(JSON.parse(raw)); } catch (_) {}
      }
    });
  }, []);

  const filtered = !country || country === t('legal_all')
    ? legalAdvisors
    : legalAdvisors.filter(a => a.countries.includes(country));

  function myPos(advisor) {
    const pos = getPosition(advisor.id, user.id);
    return pos >= 0 ? pos + 1 : null;
  }

  async function handleJoin(advisor) {
    await joinQueue(advisor.id, user);
    setSelected(null);
  }

  async function handleLeave(advisor) {
    Alert.alert(t('legal_leave_q_title'), t('legal_confirm_q'), [
      { text: t('legal_no'), style: 'cancel' },
      { text: t('legal_yes'), style: 'destructive', onPress: () => leaveQueue(advisor.id, user.id) },
    ]);
  }

  function generateSlots(consultTime) {
    const slots = [];
    let hour = 9;
    let minute = 0;
    while (hour < 17) {
      const hh = String(hour).padStart(2, '0');
      const mm = String(minute).padStart(2, '0');
      slots.push(`${hh}:${mm}`);
      minute += consultTime;
      if (minute >= 60) {
        hour += Math.floor(minute / 60);
        minute = minute % 60;
      }
    }
    return slots;
  }

  async function bookSlot(advisorId, slot) {
    const next = {
      ...appointments,
      [advisorId]: {
        ...(appointments[advisorId] || {}),
        [slot]: user.id,
      },
    };
    setAppointments(next);
    await AsyncStorage.setItem('appointments', JSON.stringify(next));
    Alert.alert(t('legal_appt_booked_title'), `${slot} · ${t('legal_cal_date')}`);
  }

  async function cancelSlot(advisorId, slot) {
    const adv = { ...(appointments[advisorId] || {}) };
    delete adv[slot];
    const next = { ...appointments, [advisorId]: adv };
    setAppointments(next);
    await AsyncStorage.setItem('appointments', JSON.stringify(next));
  }

  function mySlot(advisorId) {
    const adv = appointments[advisorId] || {};
    const found = Object.entries(adv).find(([, uid]) => uid === user.id);
    return found ? found[0] : null;
  }

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="menu" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <View>
          <Text style={s.headerTitle}>Pravnici</Text>
          <Text style={s.headerSub}>Zona L · Prizemlje, desno od info pulta</Text>
        </View>
        <View style={{ flex: 1 }} />
        <NavActions navigation={navigation} />
      </View>

      {/* Country filter */}
      <View style={s.filterBox}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterScroll}>
          {allCountries.map(c => (
            <TouchableOpacity
              key={c}
              style={[s.chip, country === c && s.chipOn]}
              onPress={() => setCountry(c)}
            >
              <Text style={[s.chipText, country === c && s.chipTextOn]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
        {filtered.map(advisor => {
          const queue = getQueue(advisor.id);
          const ticket = myPos(advisor);
          const inQueue = ticket !== null;
          const wait = ((inQueue ? ticket - 1 : queue.length) * advisor.consultTime);

          return (
            <TouchableOpacity key={advisor.id} style={s.card} onPress={() => { setModalTab('queue'); setSelected(advisor); }}>
              <View style={[s.cardLeft, { backgroundColor: advisor.color + '15' }]}>
                <Text style={[s.cardAvatar, { color: advisor.color }]}>{advisor.avatar}</Text>
                {inQueue && (
                  <View style={[s.ticketBadge, { backgroundColor: advisor.color }]}>
                    <Text style={s.ticketBadgeText}>#{ticket}</Text>
                  </View>
                )}
              </View>
              <View style={s.cardBody}>
                <Text style={s.advisorName}>{advisor.name}</Text>
                <Text style={s.specialty}>{advisor.specialty}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4, marginTop: 6 }}>
                  {advisor.countries.map(c => (
                    <View key={c} style={s.countryTag}>
                      <Text style={s.countryTagText}>{c}</Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
              <View style={s.cardRight}>
                <View style={[s.queueCircle, queue.length > 3 && s.queueCircleBusy]}>
                  <Text style={[s.queueNum, queue.length > 3 && { color: '#92400E' }]}>{queue.length}</Text>
                  <Text style={[s.queueLabel, queue.length > 3 && { color: '#92400E' }]}>{t('legal_in_q')}</Text>
                </View>
                <Text style={s.waitText}>~{wait}min</Text>
                <Ionicons name="chevron-forward" size={14} color={C.textMuted} />
              </View>
            </TouchableOpacity>
          );
        })}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Detail Modal */}
      <Modal visible={!!selected} animationType="slide" presentationStyle="pageSheet">
        {selected && (() => {
          const queue = getQueue(selected.id);
          const ticket = myPos(selected);
          const inQueue = ticket !== null;
          const wait = ((inQueue ? ticket - 1 : queue.length) * selected.consultTime);
          const slots = generateSlots(selected.consultTime);
          const advAppointments = appointments[selected.id] || {};
          const bookedSlot = mySlot(selected.id);

          return (
            <SafeAreaView style={s.modal}>
              <TouchableOpacity style={s.closeBtn} onPress={() => { setSelected(null); setModalTab('queue'); }}>
                <Ionicons name="close" size={22} color={C.textSecondary} />
              </TouchableOpacity>

              {/* Tab row */}
              <View style={s.tabRow}>
                <TouchableOpacity
                  style={[s.tabBtn, modalTab === 'queue' && s.tabBtnActive]}
                  onPress={() => setModalTab('queue')}
                  activeOpacity={0.8}
                >
                  <Text style={[s.tabBtnText, modalTab === 'queue' && s.tabBtnTextActive]}>{t('legal_queue_tab')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.tabBtn, modalTab === 'calendar' && s.tabBtnActive]}
                  onPress={() => setModalTab('calendar')}
                  activeOpacity={0.8}
                >
                  <Text style={[s.tabBtnText, modalTab === 'calendar' && s.tabBtnTextActive]}>{t('legal_calendar_tab')}</Text>
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={s.modalScroll}>
                <View style={s.modalTop}>
                  <View style={[s.modalAvatar, { backgroundColor: selected.color + '15' }]}>
                    <Text style={[s.modalAvatarText, { color: selected.color }]}>{selected.avatar}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.modalName}>{selected.name}</Text>
                    <Text style={s.modalSpecialty}>{selected.specialty}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {selected.countries.map(c => (
                        <View key={c} style={[s.countryTag, { backgroundColor: selected.color + '15', borderColor: selected.color + '40' }]}>
                          <Text style={[s.countryTagText, { color: selected.color }]}>{c}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
                <Text style={s.bio}>{selected.bio}</Text>

                <View style={s.metaRow}>
                  {[
                    { icon: 'location-outline', label: t('legal_loc'), val: selected.seat },
                    { icon: 'time-outline', label: t('legal_dur'), val: `~${selected.consultTime} min` },
                    { icon: 'people-outline', label: t('legal_in_queue_label'), val: `${getQueue(selected.id).length} ${t('legal_persons')}` },
                  ].map(m => (
                    <View key={m.label} style={s.metaCard}>
                      <Ionicons name={m.icon} size={16} color={C.textSecondary} />
                      <Text style={s.metaLabel}>{m.label}</Text>
                      <Text style={s.metaVal}>{m.val}</Text>
                    </View>
                  ))}
                </View>

                {/* Queue tab */}
                {modalTab === 'queue' && (
                  inQueue ? (
                    <View style={s.ticketBox}>
                      <Text style={s.ticketTitle}>{t('legal_my_ticket')}</Text>
                      <Text style={[s.ticketNum, { color: selected.color }]}>#{ticket}</Text>
                      <Text style={s.ticketWait}>{t('legal_est_wait')}{wait} min</Text>
                      {queue.slice(0, 4).map((e, i) => (
                        <View key={e.userId} style={s.queueRow}>
                          <View style={[s.qAvatar, { backgroundColor: e.color }]}>
                            <Text style={s.qAvatarText}>{e.avatar}</Text>
                          </View>
                          <Text style={[s.qName, i === 0 && { color: C.textPrimary, ...font.bold }]}>
                            {i === 0 ? `▶ ${t('legal_on_deck')}` : `#${i + 1}  ${e.name}`}
                          </Text>
                        </View>
                      ))}
                      <TouchableOpacity style={s.leaveBtn} onPress={() => { setSelected(null); setModalTab('queue'); handleLeave(selected); }}>
                        <Text style={s.leaveBtnText}>{t('legal_leave_btn')}</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={s.joinBox}>
                      <Text style={s.joinWait}>
                        {queue.length === 0 ? t('legal_no_wait') : `~${wait} min`}
                      </Text>
                      <TouchableOpacity style={[s.joinBtn, { backgroundColor: selected.color }]} onPress={() => handleJoin(selected)}>
                        <Ionicons name="add-circle-outline" size={18} color="#fff" />
                        <Text style={s.joinBtnText}>{t('legal_join_btn')}</Text>
                      </TouchableOpacity>
                    </View>
                  )
                )}

                {/* Calendar tab */}
                {modalTab === 'calendar' && (
                  <View style={s.calendarBox}>
                    <Text style={s.calDate}>{t('legal_cal_date')}</Text>

                    {/* Booked slot highlight */}
                    {bookedSlot && (
                      <View style={s.bookedBox}>
                        <View style={s.bookedRow}>
                          <Ionicons name="checkmark-circle" size={20} color={C.green} />
                          <Text style={s.bookedTime}>{bookedSlot}</Text>
                        </View>
                        <Text style={s.bookedLabel}>{t('legal_my_appt')}</Text>
                        <TouchableOpacity
                          style={s.cancelSlotBtn}
                          onPress={() => {
                            Alert.alert(t('legal_cancel_title'), `${bookedSlot}?`, [
                              { text: t('legal_no'), style: 'cancel' },
                              { text: t('legal_yes'), style: 'destructive', onPress: () => cancelSlot(selected.id, bookedSlot) },
                            ]);
                          }}
                        >
                          <Text style={s.cancelSlotBtnText}>{t('legal_cancel_btn')}</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Slots grid */}
                    <View style={s.slotsGrid}>
                      {slots.map(slot => {
                        const takenBy = advAppointments[slot];
                        const isMine = takenBy === user.id;
                        const isTaken = takenBy && takenBy !== user.id;

                        return (
                          <TouchableOpacity
                            key={slot}
                            disabled={isTaken}
                            activeOpacity={0.75}
                            style={[
                              s.slotBtn,
                              isMine && { backgroundColor: selected.color, borderColor: selected.color },
                              isTaken && { backgroundColor: C.surface, opacity: 0.5, borderColor: C.border },
                              !isMine && !isTaken && { backgroundColor: C.surface, borderColor: C.border },
                            ]}
                            onPress={() => {
                              if (isMine) {
                                Alert.alert(t('legal_cancel_title'), `${slot}?`, [
                                  { text: t('legal_no'), style: 'cancel' },
                                  { text: t('legal_yes'), style: 'destructive', onPress: () => cancelSlot(selected.id, slot) },
                                ]);
                              } else {
                                bookSlot(selected.id, slot);
                              }
                            }}
                          >
                            <Text
                              style={[
                                s.slotText,
                                isMine && { color: C.onPrimary },
                                isTaken && { color: C.textMuted, textDecorationLine: 'line-through' },
                                !isMine && !isTaken && { color: C.textPrimary },
                              ]}
                            >
                              {isMine ? '✓ ' : ''}{slot}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}
              </ScrollView>
            </SafeAreaView>
          );
        })()}
      </Modal>
    </SafeAreaView>
  );
}

function makeStyles(C) { return StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  menuBtn: { padding: 4 },
  headerTitle: { ...font.heavy, fontSize: 26, color: C.textPrimary, letterSpacing: -0.3, lineHeight: 34 },
  headerSub: { ...font.regular, fontSize: 13, color: C.textMuted, marginTop: 3 },
  filterBox: { backgroundColor: C.surface, paddingVertical: 12 },
  filterScroll: { paddingHorizontal: 24, gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8,
    backgroundColor: C.bg, borderWidth: 1, borderColor: C.border,
  },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { ...font.semibold, fontSize: 13, color: C.textSecondary },
  chipTextOn: { color: C.onPrimary },
  list: { paddingHorizontal: 24, paddingTop: 12, gap: 12 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.border,
  },
  cardLeft: {
    width: 64, alignSelf: 'stretch', alignItems: 'center',
    justifyContent: 'center', position: 'relative', paddingVertical: 16,
    borderTopLeftRadius: 10, borderBottomLeftRadius: 10,
  },
  cardAvatar: { ...font.heavy, fontSize: 18 },
  ticketBadge: {
    position: 'absolute', bottom: 8, borderRadius: 8,
    paddingHorizontal: 6, paddingVertical: 2,
  },
  ticketBadgeText: { ...font.bold, color: '#fff', fontSize: 10 },
  cardBody: { flex: 1, paddingVertical: 14 },
  advisorName: { ...font.bold, fontSize: 14, color: C.textPrimary },
  specialty: { ...font.regular, fontSize: 12, color: C.textSecondary, marginTop: 2 },
  countryTag: {
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2,
    backgroundColor: C.primaryLight, borderWidth: 1, borderColor: C.secondary + '40',
  },
  countryTagText: { ...font.semibold, fontSize: 11, color: C.primary },
  cardRight: { alignItems: 'center', paddingRight: 14, gap: 3 },
  queueCircle: {
    backgroundColor: C.primaryLight, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center',
  },
  queueCircleBusy: { backgroundColor: C.accentLight },
  queueNum: { ...font.heavy, fontSize: 16, color: C.primary },
  queueLabel: { ...font.medium, fontSize: 9, color: C.primary },
  waitText: { ...font.regular, fontSize: 11, color: C.textMuted },

  modal: { flex: 1, backgroundColor: C.bg },
  closeBtn: { alignSelf: 'flex-end', padding: 16 },

  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 24,
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: C.surface,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 9,
    alignItems: 'center', backgroundColor: C.surface,
  },
  tabBtnActive: { backgroundColor: C.primary },
  tabBtnText: { ...font.semibold, fontSize: 13, color: C.textSecondary },
  tabBtnTextActive: { color: C.onPrimary },

  modalScroll: { paddingHorizontal: 24, paddingBottom: 40 },
  modalTop: { flexDirection: 'row', gap: 14, marginBottom: 12 },
  modalAvatar: { width: 64, height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modalAvatarText: { ...font.heavy, fontSize: 20 },
  modalName: { ...font.heavy, fontSize: 20, color: C.textPrimary },
  modalSpecialty: { ...font.regular, fontSize: 13, color: C.textSecondary, marginTop: 2 },
  bio: { ...font.regular, fontSize: 14, color: C.textSecondary, lineHeight: 20, marginBottom: 20 },
  metaRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  metaCard: {
    flex: 1, backgroundColor: C.surface, borderRadius: 12, padding: 12,
    alignItems: 'center', gap: 4,
  },
  metaLabel: { ...font.semibold, fontSize: 10, color: C.textMuted, letterSpacing: 0.5 },
  metaVal: { ...font.bold, fontSize: 12, color: C.textPrimary, textAlign: 'center' },

  ticketBox: {
    backgroundColor: C.surface, borderRadius: 10, padding: 20,
    alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: C.border,
  },
  ticketTitle: { ...font.bold, fontSize: 15, color: C.textPrimary },
  ticketNum: { ...font.heavy, fontSize: 52, letterSpacing: -2 },
  ticketWait: { ...font.regular, fontSize: 13, color: C.textSecondary, marginBottom: 6 },
  queueRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch' },
  qAvatar: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  qAvatarText: { ...font.bold, color: '#fff', fontSize: 9 },
  qName: { ...font.regular, fontSize: 13, color: C.textSecondary },
  leaveBtn: {
    borderWidth: 1, borderColor: C.redLight, backgroundColor: C.redLight,
    borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24, marginTop: 4,
  },
  leaveBtnText: { ...font.semibold, color: C.red, fontSize: 14 },
  joinBox: { alignItems: 'center', gap: 12 },
  joinWait: { ...font.regular, fontSize: 14, color: C.textSecondary, textAlign: 'center' },
  joinBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 8, paddingVertical: 14, paddingHorizontal: 28,
  },
  joinBtnText: { ...font.bold, color: '#fff', fontSize: 15 },

  calendarBox: { gap: 16 },
  calDate: { ...font.mono, fontSize: 13, color: C.textMuted, marginBottom: 4 },
  bookedBox: {
    backgroundColor: C.greenLight, borderWidth: 1, borderColor: C.green,
    borderRadius: 10, padding: 16, gap: 6, alignItems: 'center',
  },
  bookedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bookedTime: { ...font.heavy, fontSize: 22, color: C.green },
  bookedLabel: { ...font.regular, fontSize: 13, color: C.green },
  cancelSlotBtn: {
    marginTop: 4, borderWidth: 1, borderColor: C.red,
    borderRadius: 10, paddingVertical: 8, paddingHorizontal: 20,
  },
  cancelSlotBtnText: { ...font.semibold, color: C.red, fontSize: 13 },
  slotsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
  },
  slotBtn: {
    width: '30%', paddingVertical: 12,
    borderRadius: 10, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  slotText: { ...font.mono, fontSize: 13 },
}); }
