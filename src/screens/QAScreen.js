import React, { useState, useEffect, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
  Modal, Alert, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useAuth } from '../context/AuthContext';
import { polls as INITIAL_POLLS, sessions, attendees } from '../data/mockData';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';
import NavActions from '../components/NavActions';

export default function QAScreen({ navigation }) {
  const { TC: C } = useTheme();
  const { t } = useI18n();
  const s = useMemo(() => makeStyles(C), [C]);
  const { user } = useAuth();
  const [tab, setTab] = useState('qa');
  const [questions, setQuestions] = useState([]);
  const [polls, setPolls] = useState(INITIAL_POLLS);
  const [votedPolls, setVotedPolls] = useState({});
  const [showAsk, setShowAsk] = useState(false);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('all');
  const [directedTo, setDirectedTo] = useState(null);
  const [showTargetPicker, setShowTargetPicker] = useState(false);
  const [speakerRequests, setSpeakerRequests] = useState([]);
  const [selectedSpeaker, setSelectedSpeaker] = useState(null);
  const [requestText, setRequestText] = useState('');
  const [showRequestForm, setShowRequestForm] = useState(false);

  // Speakers deduplicated, enriched with attendee data
  const speakerList = useMemo(() => {
    const map = {};
    sessions.filter(se => se.speaker && se.speaker !== 'Više govornika').forEach(se => {
      if (!map[se.speaker]) {
        const att = attendees.find(a => a.name === se.speaker);
        map[se.speaker] = {
          name: se.speaker,
          avatar: att?.avatar || se.speaker.split(' ').map(w => w[0]).join('').slice(0, 2),
          color: att?.color || '#7C3AED',
          role: att?.role || t('qa_speaker_role'),
          company: att?.company || '',
          sessions: [],
        };
      }
      map[se.speaker].sessions.push({ id: se.id, time: se.time, title: se.title, room: se.room });
    });
    return Object.values(map);
  }, [t]);

  // For directed-to picker (QA)
  const speakers = sessions
    .filter(s => s.speaker && s.speaker !== 'Više govornika')
    .map(s => ({ id: `speaker_${s.id}`, name: s.speaker, subtitle: s.title, type: 'speaker' }))
    .filter((v, i, arr) => arr.findIndex(x => x.name === v.name) === i);

  const attendeeTargets = attendees.map(a => ({
    id: `attendee_${a.id}`, name: a.name, subtitle: a.role + ' · ' + a.company, type: 'attendee', color: a.color, avatar: a.avatar,
  }));

  // Is current user a speaker?
  const iAmSpeaker = speakerList.some(sp => sp.name === user.name);
  const myIncoming = speakerRequests.filter(r => r.speakerName === user.name);
  const mySpeakerInfo = iAmSpeaker ? speakerList.find(sp => sp.name === user.name) : null;

  // Questions directed at current speaker (sorted by upvotes)
  const myDirectedQuestions = useMemo(() =>
    questions
      .filter(q => q.directedTo && q.directedTo.name === user.name)
      .sort((a, b) => b.upvotes.length - a.upvotes.length || b.ts - a.ts),
    [questions, user.name]
  );

  const pollVotesKey = `poll_votes_${user.id}`;

  useEffect(() => {
    function loadData() {
      AsyncStorage.getItem('qa_v2').then(r => r && setQuestions(JSON.parse(r)));
      AsyncStorage.getItem(pollVotesKey).then(r => r && setVotedPolls(JSON.parse(r)));
      AsyncStorage.getItem('polls_v2').then(r => {
        if (r) {
          const stored = JSON.parse(r);
          const storedIds = new Set(stored.map(p => p.id));
          const merged = [...stored, ...INITIAL_POLLS.filter(p => !storedIds.has(p.id))];
          setPolls(merged);
          if (merged.length > stored.length) AsyncStorage.setItem('polls_v2', JSON.stringify(merged));
        }
      });
      AsyncStorage.getItem('speaker_requests').then(r => r && setSpeakerRequests(JSON.parse(r)));
    }
    loadData();
    const unsub = navigation.addListener('focus', loadData);
    return unsub;
  }, [navigation]);

  async function saveQs(q) { setQuestions(q); await AsyncStorage.setItem('qa_v2', JSON.stringify(q)); }

  async function sendSpeakerRequest() {
    if (!selectedSpeaker || !requestText.trim()) return;
    const req = {
      id: Date.now().toString(),
      fromId: user.id, fromName: user.name, fromCompany: user.company || '',
      fromAvatar: user.avatar, fromColor: user.color,
      speakerName: selectedSpeaker.name, sessionTitle: selectedSpeaker.sessions[0]?.title || '',
      message: requestText.trim(), ts: Date.now(), read: false,
    };
    const updated = [...speakerRequests, req];
    setSpeakerRequests(updated);
    await AsyncStorage.setItem('speaker_requests', JSON.stringify(updated));
    if (Platform.OS !== 'web') {
      Notifications.scheduleNotificationAsync({
        content: {
          title: `${t('qa_request_sent')} — ${selectedSpeaker.name}`,
          body: t('qa_speaker_notified'),
          channelId: 'default',
        },
        trigger: { seconds: 1 },
      }).catch(() => {});
    }
    setRequestText('');
    setShowRequestForm(false);
    setSelectedSpeaker(null);
  }

  async function markRead(reqId) {
    const updated = speakerRequests.map(r => r.id === reqId ? { ...r, read: true } : r);
    setSpeakerRequests(updated);
    await AsyncStorage.setItem('speaker_requests', JSON.stringify(updated));
  }

  async function doPost() {
    const q = {
      id: Date.now().toString(), text: text.trim(),
      author: user.name, authorId: user.id, company: user.company,
      avatar: user.avatar, color: user.color,
      upvotes: [], answered: false, ts: Date.now(),
      directedTo: directedTo || null,
    };
    await saveQs([q, ...questions]);
    setText(''); setShowAsk(false); setDirectedTo(null);
  }

  async function postQuestion() {
    const similar = questions.find(q => q.text.toLowerCase().includes(text.toLowerCase().slice(0, 25)));
    if (similar) {
      Alert.alert(t('qa_similar_exists'), `"${similar.text}"\n\n${t('qa_send_anyway')}`, [
        { text: t('qa_cancel'), style: 'cancel' },
        { text: t('qa_send'), onPress: doPost },
      ]);
    } else doPost();
  }

  async function upvote(id) {
    const updated = questions.map(q => {
      if (q.id !== id) return q;
      const has = q.upvotes.includes(user.id);
      return { ...q, upvotes: has ? q.upvotes.filter(x => x !== user.id) : [...q.upvotes, user.id] };
    });
    await saveQs(updated);
  }

  async function votePoll(pollId, optionIdx) {
    if (votedPolls[pollId] !== undefined) return;
    const newPolls = polls.map(p => {
      if (p.id !== pollId) return p;
      const votes = [...p.votes]; votes[optionIdx]++; return { ...p, votes };
    });
    const newVoted = { ...votedPolls, [pollId]: optionIdx };
    setPolls(newPolls); setVotedPolls(newVoted);
    await AsyncStorage.setItem('polls_v2', JSON.stringify(newPolls));
    await AsyncStorage.setItem(pollVotesKey, JSON.stringify(newVoted));
  }

  const displayed = questions
    .filter(q => filter === 'mine' ? q.authorId === user.id : filter === 'answered' ? q.answered : true)
    .sort((a, b) => b.upvotes.length - a.upvotes.length || b.ts - a.ts);

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="menu" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('qa_title')}</Text>
        <View style={{ flex: 1 }} />
        <NavActions navigation={navigation} />
      </View>

      <View style={s.tabs}>
        {(iAmSpeaker
          ? [
              ['qa', `${t('qa_questions')} (${questions.length})`],
              ['polls', t('qa_polls')],
              ['myqa', t('qa_active_event')],
            ]
          : [
              ['qa', `${t('qa_questions')} (${questions.length})`],
              ['polls', t('qa_polls')],
              ['speakers', t('qa_ask_speaker')],
            ]
        ).map(([k, l]) => (
          <TouchableOpacity key={k} style={[s.tab, tab === k && s.tabOn]} onPress={() => setTab(k)}>
            <Text style={[s.tabText, tab === k && s.tabTextOn]} numberOfLines={1}>{l}</Text>
            {k === 'myqa' && myIncoming.filter(r => !r.read).length > 0 && (
              <View style={s.tabBadge}>
                <Text style={s.tabBadgeText}>{myIncoming.filter(r => !r.read).length}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'qa' ? (
        <>
          <View style={s.qaBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ flex: 1 }}>
              {[['all', t('qa_filter_all')], ['mine', t('qa_filter_mine')], ['answered', t('qa_filter_answered')]].map(([k, l]) => (
                <TouchableOpacity key={k} style={[s.chip, filter === k && s.chipOn]} onPress={() => setFilter(k)}>
                  <Text style={[s.chipText, filter === k && s.chipTextOn]}>{l}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={s.addBtn} onPress={() => setShowAsk(true)}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={s.addBtnText}>{t('qa_ask_btn')}</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={displayed}
            keyExtractor={i => i.id}
            contentContainerStyle={s.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item, index }) => (
              <View style={[s.qCard, index === 0 && item.upvotes.length > 0 && s.qCardTop]}>
                {index === 0 && item.upvotes.length > 0 && (
                  <View style={s.topBadge}>
                    <Text style={s.topBadgeText}>{t('qa_most_popular')}</Text>
                  </View>
                )}
                <View style={s.qHeader}>
                  <View style={[s.qAvatar, { backgroundColor: item.color }]}>
                    <Text style={s.qAvatarText}>{item.avatar}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.qAuthor}>{item.author}</Text>
                    <Text style={s.qCompany}>{item.company}</Text>
                  </View>
                  <Text style={s.qTime}>{timeAgo(item.ts, t)}</Text>
                </View>
                {item.directedTo && (
                  <View style={s.directedRow}>
                    <Ionicons name="arrow-forward-circle-outline" size={13} color={C.primary} />
                    <Text style={s.directedText}>@ {item.directedTo.name}</Text>
                  </View>
                )}
                <Text style={s.qText}>{item.text}</Text>
                {item.answered && (
                  <View style={s.answeredRow}>
                    <Ionicons name="checkmark-circle" size={13} color={C.green} />
                    <Text style={s.answeredText}>{t('qa_answered_badge')}</Text>
                  </View>
                )}
                <View style={s.qFooter}>
                  <TouchableOpacity style={s.upvoteBtn} onPress={() => upvote(item.id)} activeOpacity={0.7}>
                    <Ionicons
                      name={item.upvotes.includes(user.id) ? 'arrow-up-circle' : 'arrow-up-circle-outline'}
                      size={20}
                      color={item.upvotes.includes(user.id) ? C.primary : C.border}
                    />
                    <Text style={[s.upvoteCount, item.upvotes.includes(user.id) && { color: C.primary }]}>
                      {item.upvotes.length}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            ListEmptyComponent={
              <View style={s.empty}>
                <Text style={s.emptyTitle}>{t('qa_no_questions')}</Text>
                <Text style={s.emptySub}>{t('qa_no_questions_sub')}</Text>
              </View>
            }
          />
        </>
      ) : tab === 'polls' ? (
        <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
          {polls.map(poll => {
            const voted = votedPolls[poll.id];
            const total = poll.votes.reduce((a, b) => a + b, 0);
            return (
              <View key={poll.id} style={s.pollCard}>
                <Text style={s.pollQ}>{poll.question}</Text>
                {poll.options.map((opt, i) => {
                  const pct = total > 0 ? Math.round((poll.votes[i] / total) * 100) : 0;
                  const isVoted = voted === i;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[s.pollOpt, isVoted && s.pollOptOn]}
                      onPress={() => votePoll(poll.id, i)}
                      disabled={voted !== undefined}
                      activeOpacity={0.75}
                    >
                      {voted !== undefined && (
                        <View style={[s.pollBar, { width: `${pct}%` }]} />
                      )}
                      <Text style={[s.pollOptText, isVoted && { ...font.bold, color: C.primary }]}>{opt}</Text>
                      {voted !== undefined && <Text style={s.pollPct}>{pct}%</Text>}
                    </TouchableOpacity>
                  );
                })}
                <Text style={s.pollTotal}>{total} {t('qa_votes_label')}</Text>
              </View>
            );
          })}
        </ScrollView>
      ) : tab === 'myqa' ? (
        /* ── SPEAKER ACTIVE EVENT TAB ── */
        <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
          {/* My sessions */}
          {mySpeakerInfo && mySpeakerInfo.sessions.map(se => (
            <View key={se.id} style={[s.pollCard, { backgroundColor: C.primaryLight, borderColor: C.primary }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="mic" size={18} color={C.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...font.bold, fontSize: 14, color: C.primary }}>{se.title}</Text>
                  <Text style={{ ...font.regular, fontSize: 12, color: C.textSecondary, marginTop: 2 }}>{se.time} · {se.room}</Text>
                </View>
              </View>
            </View>
          ))}

          {/* Questions directed at me */}
          <Text style={s.speakerSectionLabel}>{t('qa_directed_title')} ({myDirectedQuestions.length})</Text>
          {myDirectedQuestions.length === 0 ? (
            <View style={s.speakerEmptyBox}>
              <Ionicons name="chatbubble-outline" size={28} color={C.textMuted} />
              <Text style={{ ...font.regular, fontSize: 13, color: C.textMuted, marginTop: 6 }}>
                {t('qa_no_directed')}
              </Text>
            </View>
          ) : myDirectedQuestions.map((item, index) => (
            <View key={item.id} style={[s.qCard, index === 0 && item.upvotes.length > 0 && s.qCardTop]}>
              {index === 0 && item.upvotes.length > 0 && (
                <View style={s.topBadge}><Text style={s.topBadgeText}>{t('qa_most_popular')}</Text></View>
              )}
              <View style={s.qHeader}>
                <View style={[s.qAvatar, { backgroundColor: item.color }]}>
                  <Text style={s.qAvatarText}>{item.avatar}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.qAuthor}>{item.author}</Text>
                  <Text style={s.qCompany}>{item.company}</Text>
                </View>
                <Text style={s.qTime}>{timeAgo(item.ts, t)}</Text>
              </View>
              <Text style={s.qText}>{item.text}</Text>
              {item.answered && (
                <View style={s.answeredRow}>
                  <Ionicons name="checkmark-circle" size={13} color={C.green} />
                  <Text style={s.answeredText}>{t('qa_answered_badge')}</Text>
                </View>
              )}
              <View style={s.qFooter}>
                <TouchableOpacity style={s.upvoteBtn} onPress={() => upvote(item.id)} activeOpacity={0.7}>
                  <Ionicons
                    name={item.upvotes.includes(user.id) ? 'arrow-up-circle' : 'arrow-up-circle-outline'}
                    size={20}
                    color={item.upvotes.includes(user.id) ? C.primary : C.border}
                  />
                  <Text style={[s.upvoteCount, item.upvotes.includes(user.id) && { color: C.primary }]}>
                    {item.upvotes.length}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Incoming speaker requests */}
          <Text style={[s.speakerSectionLabel, { marginTop: 16 }]}>{t('qa_requests_title')} ({myIncoming.length})</Text>
          {myIncoming.length === 0 ? (
            <View style={s.speakerEmptyBox}>
              <Ionicons name="chatbubble-ellipses-outline" size={28} color={C.textMuted} />
              <Text style={{ ...font.regular, fontSize: 13, color: C.textMuted, marginTop: 6 }}>
                {t('qa_no_requests')}
              </Text>
            </View>
          ) : myIncoming.map(req => (
            <TouchableOpacity
              key={req.id}
              style={[s.requestCard, !req.read && { borderColor: C.primary }]}
              onPress={() => markRead(req.id)}
              activeOpacity={0.8}
            >
              {!req.read && <View style={[s.unreadDot, { backgroundColor: C.primary }]} />}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <View style={[s.reqAvatar, { backgroundColor: req.fromColor }]}>
                  <Text style={s.reqAvatarText}>{req.fromAvatar}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...font.bold, fontSize: 14, color: C.textPrimary }}>{req.fromName}</Text>
                  <Text style={{ ...font.regular, fontSize: 12, color: C.textMuted }}>{req.fromCompany}</Text>
                </View>
                <Text style={{ ...font.regular, fontSize: 11, color: C.textMuted }}>{timeAgo(req.ts, t)}</Text>
              </View>
              <Text style={{ ...font.regular, fontSize: 14, color: C.textPrimary, lineHeight: 20 }}>
                {req.message}
              </Text>
              {!req.read && (
                <Text style={{ ...font.medium, fontSize: 11, color: C.primary, marginTop: 8 }}>
                  {t('qa_read_hint')}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        /* ── SPEAKERS TAB (non-speakers: send requests) ── */
        <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
          {/* Speaker list for everyone */}
          <Text style={s.speakerSectionLabel}>{t('qa_speakers_section')}</Text>
          {speakerList.map(sp => {
            const alreadySent = speakerRequests.some(r => r.fromId === user.id && r.speakerName === sp.name);
            const isMe = sp.name === user.name;
            return (
              <View key={sp.name} style={s.speakerCard}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={[s.spAvatar, { backgroundColor: sp.color }]}>
                    <Text style={s.spAvatarText}>{sp.avatar}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...font.bold, fontSize: 15, color: C.textPrimary }}>{sp.name}</Text>
                    <Text style={{ ...font.regular, fontSize: 12, color: C.textMuted }}>{sp.role} · {sp.company}</Text>
                    {sp.sessions.map(se => (
                      <View key={se.id} style={s.spSessionRow}>
                        <Ionicons name="time-outline" size={12} color={C.secondary} />
                        <Text style={s.spSessionText}>{se.time} · {se.title}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                {!isMe && (
                  <TouchableOpacity
                    style={[s.askBtn, alreadySent && s.askBtnSent]}
                    onPress={() => {
                      if (!alreadySent) {
                        setSelectedSpeaker(sp);
                        setShowRequestForm(true);
                      }
                    }}
                    activeOpacity={alreadySent ? 1 : 0.8}
                  >
                    <Ionicons
                      name={alreadySent ? 'checkmark-circle-outline' : 'chatbubble-ellipses-outline'}
                      size={15}
                      color={alreadySent ? C.green : C.primary}
                    />
                    <Text style={[s.askBtnText, alreadySent && { color: C.green }]}>
                      {alreadySent ? t('qa_request_sent') : t('qa_send_request')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      <Modal visible={showAsk} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={s.modal}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{t('qa_ask')}</Text>
              <TouchableOpacity onPress={() => { setShowAsk(false); setText(''); setDirectedTo(null); }} style={s.modalCloseBtn}>
                <Ionicons name="close" size={20} color={C.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={s.modalHint}>{t('qa_ask_hint')}</Text>

            {/* Target picker button */}
            <TouchableOpacity
              style={[s.targetBtn, directedTo && { borderColor: C.primary, backgroundColor: C.primaryLight }]}
              onPress={() => { setShowAsk(false); setTimeout(() => setShowTargetPicker(true), 300); }}
              activeOpacity={0.8}
            >
              <Ionicons name="person-circle-outline" size={18} color={directedTo ? C.primary : C.textMuted} />
              <Text style={[s.targetBtnText, directedTo && { color: C.primary }]}>
                {directedTo ? `@ ${directedTo.name}` : t('qa_direct_opt')}
              </Text>
              {directedTo ? (
                <TouchableOpacity onPress={(e) => { e.stopPropagation(); setDirectedTo(null); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={16} color={C.primary} />
                </TouchableOpacity>
              ) : (
                <Ionicons name="chevron-down" size={16} color={C.textMuted} />
              )}
            </TouchableOpacity>

            <TextInput
              style={s.textArea}
              placeholder={t('qa_question_ph')}
              placeholderTextColor={C.textMuted}
              multiline value={text} onChangeText={setText} autoFocus maxLength={300}
            />
            <View style={s.charRow}>
              <Text style={{ ...font.regular, color: text.length > 270 ? C.red : C.textMuted, fontSize: 12 }}>{text.length}/300</Text>
            </View>
            <TouchableOpacity
              style={[s.postBtn, !text.trim() && { opacity: 0.4 }]}
              onPress={postQuestion} disabled={!text.trim()} activeOpacity={0.8}
            >
              <Text style={s.postBtnText}>{t('qa_submit_question')}</Text>
            </TouchableOpacity>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* ── SPEAKER REQUEST FORM ── */}
      <Modal
        visible={showRequestForm}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => { setShowRequestForm(false); setSelectedSpeaker(null); setRequestText(''); }}
      >
        <SafeAreaView style={s.modal}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <View style={s.modalHeader}>
              <View>
                <Text style={s.modalTitle}>{t('qa_send_request')}</Text>
                {selectedSpeaker && (
                  <Text style={{ ...font.regular, fontSize: 13, color: C.textMuted, marginTop: 2 }}>
                    {t('qa_speaker_label')} {selectedSpeaker.name}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => { setShowRequestForm(false); setSelectedSpeaker(null); setRequestText(''); }}
                style={s.modalCloseBtn}
              >
                <Ionicons name="close" size={20} color={C.textSecondary} />
              </TouchableOpacity>
            </View>
            {selectedSpeaker && (
              <View style={[s.speakerMiniCard, { marginHorizontal: 0, marginBottom: 16 }]}>
                <View style={[s.spAvatar, { backgroundColor: selectedSpeaker.color }]}>
                  <Text style={s.spAvatarText}>{selectedSpeaker.avatar}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  {selectedSpeaker.sessions.map(se => (
                    <Text key={se.id} style={{ ...font.regular, fontSize: 12, color: C.textMuted }}>
                      {se.time} · {se.title}
                    </Text>
                  ))}
                </View>
              </View>
            )}
            <Text style={s.modalHint}>{t('qa_request_ph')}</Text>
            <TextInput
              style={s.textArea}
              placeholder={t('qa_request_example')}
              placeholderTextColor={C.textMuted}
              multiline
              value={requestText}
              onChangeText={setRequestText}
              autoFocus
              maxLength={300}
            />
            <View style={s.charRow}>
              <Text style={{ ...font.regular, color: requestText.length > 270 ? C.red : C.textMuted, fontSize: 12 }}>
                {requestText.length}/300
              </Text>
            </View>
            <TouchableOpacity
              style={[s.postBtn, !requestText.trim() && { opacity: 0.4 }]}
              onPress={sendSpeakerRequest}
              disabled={!requestText.trim()}
              activeOpacity={0.8}
            >
              <Text style={s.postBtnText}>{t('qa_send_to_speaker')}</Text>
            </TouchableOpacity>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Target picker modal — must be OUTSIDE the ask modal (iOS forbids nested modals) */}
      <Modal
        visible={showTargetPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => { setShowTargetPicker(false); setShowAsk(true); }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border }}>
            <TouchableOpacity
              onPress={() => { setShowTargetPicker(false); setShowAsk(true); }}
              style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}
            >
              <Ionicons name="chevron-back" size={20} color={C.textSecondary} />
            </TouchableOpacity>
            <Text style={{ ...font.heavy, fontSize: 18, color: C.textPrimary, flex: 1 }}>{t('qa_direct_to')}</Text>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12 }}>
            {/* Speakers section */}
            <Text style={{ ...font.bold, fontSize: 11, color: C.textMuted, letterSpacing: 1, marginBottom: 8 }}>{t('qa_speakers_section')}</Text>
            {speakers.map(target => (
              <TouchableOpacity
                key={target.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.surface }}
                onPress={() => { setDirectedTo(target); setShowTargetPicker(false); setShowAsk(true); }}
                activeOpacity={0.75}
              >
                <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="mic-outline" size={18} color={C.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...font.bold, fontSize: 14, color: C.textPrimary }}>{target.name}</Text>
                  <Text style={{ ...font.regular, fontSize: 12, color: C.textMuted }} numberOfLines={1}>{target.subtitle}</Text>
                </View>
                {directedTo?.id === target.id && <Ionicons name="checkmark-circle" size={20} color={C.primary} />}
              </TouchableOpacity>
            ))}
            {/* Attendees section */}
            <Text style={{ ...font.bold, fontSize: 11, color: C.textMuted, letterSpacing: 1, marginTop: 20, marginBottom: 8 }}>{t('qa_attendees_section')}</Text>
            {attendeeTargets.map(target => (
              <TouchableOpacity
                key={target.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.surface }}
                onPress={() => { setDirectedTo(target); setShowTargetPicker(false); setShowAsk(true); }}
                activeOpacity={0.75}
              >
                <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: target.color || C.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ ...font.bold, color: '#fff', fontSize: 12 }}>{target.avatar}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...font.bold, fontSize: 14, color: C.textPrimary }}>{target.name}</Text>
                  <Text style={{ ...font.regular, fontSize: 12, color: C.textMuted }} numberOfLines={1}>{target.subtitle}</Text>
                </View>
                {directedTo?.id === target.id && <Ionicons name="checkmark-circle" size={20} color={C.primary} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function timeAgo(ts, t) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return t('qa_just_now');
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h`;
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
    menuBtn: { padding: 4 },
    headerTitle: { ...font.heavy, fontSize: 26, color: C.textPrimary, letterSpacing: -0.3, lineHeight: 34 },
    tabs: {
      flexDirection: 'row', marginHorizontal: 24, marginVertical: 14,
      backgroundColor: C.surface, borderRadius: 12, padding: 3,
    },
    tab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10, position: 'relative', paddingHorizontal: 4 },
    tabOn: { backgroundColor: C.bg, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4 },
    tabText: { ...font.semibold, fontSize: 13, color: C.textMuted },
    tabTextOn: { color: C.textPrimary },
    qaBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, marginBottom: 10, gap: 10 },
    chip: {
      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
      backgroundColor: C.bg, borderWidth: 1, borderColor: C.border,
    },
    chipOn: { backgroundColor: C.primaryLight, borderColor: C.primary },
    chipText: { ...font.medium, fontSize: 13, color: C.textSecondary },
    chipTextOn: { color: C.primary },
    addBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 5,
      backgroundColor: C.primary, borderRadius: 10,
      paddingHorizontal: 14, paddingVertical: 9,
      shadowColor: C.primary, shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    addBtnText: { ...font.medium, color: C.onPrimary, fontSize: 13 },
    list: { paddingHorizontal: 24, paddingBottom: 40, gap: 10 },
    qCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 16,
      borderWidth: 1, borderColor: C.border,
      shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
    },
    qCardTop: { borderColor: C.secondary },
    topBadge: {
      backgroundColor: C.primaryLight, borderRadius: 6, paddingHorizontal: 9,
      paddingVertical: 3, alignSelf: 'flex-start', marginBottom: 10,
    },
    topBadgeText: { ...font.semibold, fontSize: 11, color: C.primary },
    qHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
    qAvatar: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    qAvatarText: { ...font.bold, color: '#fff', fontSize: 12 },
    qAuthor: { ...font.semibold, fontSize: 13, color: C.textPrimary },
    qCompany: { ...font.regular, fontSize: 11, color: C.textMuted },
    qTime: { ...font.regular, fontSize: 11, color: C.textMuted },
    qText: { ...font.regular, fontSize: 14, color: C.textPrimary, lineHeight: 20, marginBottom: 10 },
    answeredRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
    answeredText: { ...font.medium, fontSize: 12, color: C.green },
    qFooter: { flexDirection: 'row', justifyContent: 'flex-end' },
    upvoteBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    upvoteCount: { ...font.bold, fontSize: 14, color: C.border },
    empty: { paddingTop: 60, alignItems: 'center', gap: 6 },
    emptyTitle: { ...font.bold, fontSize: 16, color: C.textSecondary },
    emptySub: { ...font.regular, fontSize: 13, color: C.textMuted },
    pollCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 16,
      borderWidth: 1, borderColor: C.border, gap: 8,
      shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
    },
    pollQ: { ...font.bold, fontSize: 15, color: C.textPrimary, lineHeight: 20, marginBottom: 4 },
    pollOpt: {
      borderRadius: 8, borderWidth: 1, borderColor: C.border,
      paddingHorizontal: 16, paddingVertical: 11, overflow: 'hidden',
      flexDirection: 'row', alignItems: 'center',
    },
    pollOptOn: { borderColor: C.primary, backgroundColor: C.primaryLight },
    pollBar: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: C.primaryLight, borderRadius: 10 },
    pollOptText: { ...font.medium, flex: 1, fontSize: 14, color: C.textPrimary },
    pollPct: { ...font.bold, fontSize: 13, color: C.textSecondary },
    pollTotal: { ...font.regular, fontSize: 12, color: C.textMuted, textAlign: 'right' },
    modal: { flex: 1, backgroundColor: C.bg, padding: 24 },
    modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    modalTitle: { ...font.heavy, fontSize: 18, color: C.textPrimary },
    modalCloseBtn: {
      width: 32, height: 32, borderRadius: 10,
      backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center',
    },
    modalHint: { ...font.regular, fontSize: 13, color: C.textSecondary, marginBottom: 16, lineHeight: 18 },
    textArea: {
      ...font.regular,
      backgroundColor: C.surface, borderRadius: 12, padding: 16, fontSize: 15,
      color: C.textPrimary, minHeight: 140, textAlignVertical: 'top',
      borderWidth: 1, borderColor: C.border,
    },
    charRow: { alignItems: 'flex-end', marginTop: 4, marginBottom: 16 },
    postBtn: {
      backgroundColor: C.primary, borderRadius: 10,
      paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center',
      shadowColor: C.primary, shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    postBtnText: { ...font.medium, color: C.onPrimary, fontSize: 15 },
    directedRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
    directedText: { ...font.semibold, fontSize: 12, color: C.primary },
    targetBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.border,
      paddingHorizontal: 14, paddingVertical: 11, marginBottom: 12,
    },
    targetBtnText: { ...font.medium, fontSize: 14, color: C.textMuted, flex: 1 },

    // Tabs badge
    tabBadge: {
      position: 'absolute', top: 4, right: 4,
      width: 16, height: 16, borderRadius: 8,
      backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center',
    },
    tabBadgeText: { ...font.bold, fontSize: 9, color: '#fff' },

    // Speakers tab
    speakerSectionLabel: {
      ...font.mono, fontSize: 10, color: C.textMuted,
      letterSpacing: 1.0, marginBottom: 10, marginTop: 4,
    },
    speakerEmptyBox: {
      alignItems: 'center', padding: 24, backgroundColor: C.surface,
      borderRadius: 10, borderWidth: 1, borderColor: C.border, marginBottom: 8,
    },
    speakerCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 14,
      borderWidth: 1, borderColor: C.border,
      shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
      elevation: 2, gap: 10,
    },
    spAvatar: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    spAvatarText: { ...font.bold, color: '#fff', fontSize: 13 },
    spSessionRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
    spSessionText: { ...font.regular, fontSize: 11, color: C.textSecondary, flex: 1 },
    askBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderWidth: 1.5, borderColor: C.primary, backgroundColor: C.primaryLight,
      borderRadius: 8, paddingVertical: 10,
    },
    askBtnSent: { borderColor: C.green, backgroundColor: C.greenLight },
    askBtnText: { ...font.medium, fontSize: 13, color: C.primary },

    // Request cards (speaker incoming)
    requestCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 14,
      borderWidth: 1.5, borderColor: C.border, position: 'relative',
    },
    unreadDot: {
      position: 'absolute', top: 12, right: 12,
      width: 8, height: 8, borderRadius: 4,
    },
    reqAvatar: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    reqAvatarText: { ...font.bold, color: '#fff', fontSize: 12 },
    speakerMiniCard: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: C.surface, borderRadius: 8, padding: 12,
      borderWidth: 1, borderColor: C.border,
    },
  });
}
