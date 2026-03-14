import React, { useState, useEffect, useRef, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Animated, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';
import NavActions from '../components/NavActions';

const GAME_DURATION = 60;

export default function GameScreen({ navigation }) {
  const { TC: C } = useTheme();
  const { user } = useAuth();
  const { t } = useI18n();
  const s = useMemo(() => makeStyles(C), [C]);

  const [phase, setPhase] = useState('idle'); // idle | playing | results
  const [count, setCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [bestScore, setBestScore] = useState(0);
  const [newRecord, setNewRecord] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [splashes, setSplashes] = useState([]);

  const eggScale = useRef(new Animated.Value(1)).current;
  const eggRotate = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(null);
  const countRef = useRef(0);
  const prevBestRef = useRef(0);

  useEffect(() => {
    loadScores();
    return () => clearInterval(timerRef.current);
  }, []);

  async function loadScores() {
    const raw = await AsyncStorage.getItem('game_scores');
    const scores = raw ? JSON.parse(raw) : [];
    const mine = scores.find(e => e.userId === user.id);
    if (mine) { setBestScore(mine.score); prevBestRef.current = mine.score; }
    setLeaderboard(scores.sort((a, b) => b.score - a.score).slice(0, 10));
  }

  async function saveScore(score) {
    const raw = await AsyncStorage.getItem('game_scores');
    const scores = raw ? JSON.parse(raw) : [];
    const idx = scores.findIndex(e => e.userId === user.id);
    const entry = { userId: user.id, name: user.name, avatar: user.avatar, color: user.color, score };
    if (idx >= 0) { if (score > scores[idx].score) scores[idx] = entry; }
    else scores.push(entry);
    await AsyncStorage.setItem('game_scores', JSON.stringify(scores));
    setLeaderboard(scores.sort((a, b) => b.score - a.score).slice(0, 10));
  }

  function startGame() {
    clearInterval(timerRef.current);
    countRef.current = 0;
    setCount(0);
    setTimeLeft(GAME_DURATION);
    setNewRecord(false);
    setSplashes([]);
    eggScale.setValue(1);
    eggRotate.setValue(0);
    setPhase('playing');

    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          const finalCount = countRef.current;
          const isNew = finalCount > prevBestRef.current;
          setNewRecord(isNew);
          if (isNew) { setBestScore(finalCount); prevBestRef.current = finalCount; }
          saveScore(finalCount);
          setPhase('results');
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }

  function tapEgg() {
    if (phase !== 'playing') return;
    countRef.current++;
    setCount(countRef.current);

    // Squeeze + spring bounce
    Animated.sequence([
      Animated.timing(eggScale, { toValue: 0.78, duration: 55, useNativeDriver: true }),
      Animated.spring(eggScale, { toValue: 1, friction: 2.5, tension: 200, useNativeDriver: true }),
    ]).start();

    // Slight random wobble
    const wobble = (Math.random() - 0.5) * 20;
    Animated.sequence([
      Animated.timing(eggRotate, { toValue: wobble, duration: 60, useNativeDriver: true }),
      Animated.spring(eggRotate, { toValue: 0, friction: 3, useNativeDriver: true }),
    ]).start();

    // +1 splash animation
    const id = Date.now() + Math.random();
    const ty = new Animated.Value(0);
    const op = new Animated.Value(1);
    const tx = new Animated.Value((Math.random() - 0.5) * 60);
    setSplashes(prev => [...prev.slice(-10), { id, ty, op, tx }]);
    Animated.parallel([
      Animated.timing(ty, { toValue: -70, duration: 650, useNativeDriver: true }),
      Animated.timing(op, { toValue: 0, duration: 650, useNativeDriver: true }),
    ]).start(() => setSplashes(prev => prev.filter(sp => sp.id !== id)));
  }

  function resultEmoji(n) {
    if (n >= 250) return '🏆';
    if (n >= 180) return '🔥';
    if (n >= 120) return '⚡';
    if (n >= 70)  return '👏';
    if (n >= 30)  return '💪';
    return '🥚';
  }

  const timerColor = timeLeft <= 10 ? C.red : timeLeft <= 20 ? C.accent : C.primary;
  const rotate = eggRotate.interpolate({ inputRange: [-30, 30], outputRange: ['-30deg', '30deg'] });

  return (
    <SafeAreaView style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="menu" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Tap Challenge 🥚</Text>
        <View style={{ flex: 1 }} />
        <NavActions navigation={navigation} />
      </View>

      {/* ── IDLE ── */}
      {phase === 'idle' && (
        <ScrollView contentContainerStyle={s.scrollCenter} showsVerticalScrollIndicator={false}>
          <Text style={s.eggHero}>🥚</Text>
          <Text style={s.idleTitle}>{t('game_tap_fast')}</Text>
          <Text style={s.idleSub}>60s — {t('game_tap_fast')}</Text>

          {prevBestRef.current > 0 && (
            <View style={s.myBestBox}>
              <Ionicons name="trophy-outline" size={16} color={C.accent} />
              <Text style={s.myBestText}>{t('game_your_best')} <Text style={{ color: C.accent, ...font.bold }}>{prevBestRef.current} {t('game_taps')}</Text></Text>
            </View>
          )}

          <TouchableOpacity style={s.startBtn} onPress={startGame} activeOpacity={0.85}>
            <Text style={s.startBtnText}>{t('game_start')}</Text>
          </TouchableOpacity>

          {leaderboard.length > 0 && (
            <View style={s.lb}>
              <Text style={s.lbTitle}>{t('game_leaderboard')}</Text>
              {leaderboard.map((entry, i) => (
                <View key={entry.userId} style={[s.lbRow, entry.userId === user.id && { backgroundColor: C.primaryLight, borderColor: C.primary }]}>
                  <Text style={s.lbRank}>
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                  </Text>
                  <View style={[s.lbAvatar, { backgroundColor: entry.color }]}>
                    <Text style={s.lbAvatarText}>{entry.avatar}</Text>
                  </View>
                  <Text style={s.lbName} numberOfLines={1}>{entry.name}</Text>
                  <Text style={[s.lbScore, i === 0 && { color: C.accent }]}>{entry.score}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* ── PLAYING ── */}
      {phase === 'playing' && (
        <View style={s.playArea}>
          {/* Timer + count */}
          <View style={s.statsRow}>
            <View style={s.statPill}>
              <Ionicons name="timer-outline" size={16} color={timerColor} />
              <Text style={[s.timerText, { color: timerColor }]}>{timeLeft}s</Text>
            </View>
            <View style={[s.statPill, { backgroundColor: C.primaryLight, borderColor: C.primary }]}>
              <Text style={[s.countText, { color: C.primary }]}>{count}</Text>
              <Text style={{ ...font.regular, fontSize: 12, color: C.primary }}> {t('game_taps')}</Text>
            </View>
          </View>

          {/* Egg tap zone */}
          <View style={s.eggZone}>
            {splashes.map(sp => (
              <Animated.Text
                key={sp.id}
                style={[s.splash, {
                  transform: [{ translateY: sp.ty }, { translateX: sp.tx }],
                  opacity: sp.op,
                }]}
              >
                +1
              </Animated.Text>
            ))}
            <TouchableOpacity onPress={tapEgg} activeOpacity={1} style={s.eggTouchable}>
              <Animated.Text style={[s.eggEmoji, {
                transform: [{ scale: eggScale }, { rotate }],
              }]}>
                🥚
              </Animated.Text>
            </TouchableOpacity>
          </View>

          <Text style={s.tapHint}>TAP!</Text>

          {/* Mini progress bar */}
          <View style={s.progressBg}>
            <Animated.View style={[s.progressFill, {
              width: `${(timeLeft / GAME_DURATION) * 100}%`,
              backgroundColor: timerColor,
            }]} />
          </View>
        </View>
      )}

      {/* ── RESULTS ── */}
      {phase === 'results' && (
        <ScrollView contentContainerStyle={s.scrollCenter} showsVerticalScrollIndicator={false}>
          <Text style={s.resultEmoji}>{resultEmoji(count)}</Text>
          <Text style={s.resultScore}>{count}</Text>
          <Text style={s.resultLabel}>{t('game_taps_result')}</Text>

          {newRecord && (
            <View style={[s.newRecordBadge, { backgroundColor: C.primaryLight, borderColor: C.primary }]}>
              <Text style={[s.newRecordText, { color: C.primary }]}>{t('game_new_record')}</Text>
            </View>
          )}

          <View style={s.ratingBox}>
            <Text style={s.ratingText}>
              {count >= 250 ? t('game_rating_legend')
                : count >= 180 ? t('game_rating_amazing')
                : count >= 120 ? t('game_rating_great')
                : count >= 70  ? t('game_rating_solid')
                : count >= 30  ? t('game_rating_warmup')
                : t('game_rating_try')}
            </Text>
          </View>

          <TouchableOpacity style={s.startBtn} onPress={startGame} activeOpacity={0.85}>
            <Text style={s.startBtnText}>{t('game_play_again')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.secondaryBtn} onPress={() => { setPhase('idle'); loadScores(); }} activeOpacity={0.8}>
            <Text style={s.secondaryBtnText}>{t('game_view_lb')}</Text>
          </TouchableOpacity>

          {/* Mini leaderboard in results */}
          {leaderboard.length > 0 && (
            <View style={s.lb}>
              <Text style={s.lbTitle}>{t('game_leaderboard')}</Text>
              {leaderboard.map((entry, i) => (
                <View key={entry.userId} style={[s.lbRow, entry.userId === user.id && { backgroundColor: C.primaryLight, borderColor: C.primary }]}>
                  <Text style={s.lbRank}>
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                  </Text>
                  <View style={[s.lbAvatar, { backgroundColor: entry.color }]}>
                    <Text style={s.lbAvatarText}>{entry.avatar}</Text>
                  </View>
                  <Text style={s.lbName} numberOfLines={1}>{entry.name}</Text>
                  <Text style={[s.lbScore, i === 0 && { color: C.accent }]}>{entry.score}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
    menuBtn: { padding: 4 },
    headerTitle: { ...font.heavy, fontSize: 22, color: C.textPrimary, letterSpacing: -0.3 },

    scrollCenter: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingVertical: 32, gap: 16 },

    // Idle
    eggHero: { fontSize: 100, marginBottom: 8 },
    idleTitle: { ...font.heavy, fontSize: 28, color: C.textPrimary, textAlign: 'center' },
    idleSub: { ...font.regular, fontSize: 15, color: C.textSecondary, textAlign: 'center', lineHeight: 22 },
    myBestBox: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: C.surface, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10,
      borderWidth: 1, borderColor: C.border,
    },
    myBestText: { ...font.medium, fontSize: 14, color: C.textSecondary },
    startBtn: {
      backgroundColor: C.primary, borderRadius: 14,
      paddingVertical: 16, paddingHorizontal: 48,
      shadowColor: C.primary, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
      elevation: 6, marginTop: 4,
    },
    startBtnText: { ...font.heavy, fontSize: 17, color: C.onPrimary, letterSpacing: 0.2 },
    secondaryBtn: {
      borderWidth: 1.5, borderColor: C.border,
      borderRadius: 12, paddingVertical: 12, paddingHorizontal: 32,
    },
    secondaryBtnText: { ...font.medium, fontSize: 15, color: C.textSecondary },

    // Leaderboard
    lb: { width: '100%', gap: 6, marginTop: 8 },
    lbTitle: { ...font.mono, fontSize: 10, color: C.textMuted, letterSpacing: 1, marginBottom: 4 },
    lbRow: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: C.surface, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
      borderWidth: 1, borderColor: C.border,
    },
    lbRank: { ...font.bold, fontSize: 15, width: 32, textAlign: 'center' },
    lbAvatar: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    lbAvatarText: { ...font.bold, color: '#fff', fontSize: 11 },
    lbName: { ...font.medium, fontSize: 14, color: C.textPrimary, flex: 1 },
    lbScore: { ...font.heavy, fontSize: 16, color: C.textSecondary },

    // Playing
    playArea: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 32, paddingTop: 20 },
    statsRow: { flexDirection: 'row', gap: 12, width: '100%', justifyContent: 'center' },
    statPill: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10,
      borderWidth: 1, borderColor: C.border,
    },
    timerText: { ...font.heavy, fontSize: 22, letterSpacing: -0.5 },
    countText: { ...font.heavy, fontSize: 22, letterSpacing: -0.5 },
    eggZone: { flex: 1, alignItems: 'center', justifyContent: 'center', position: 'relative', width: '100%' },
    eggTouchable: { padding: 30 },
    eggEmoji: { fontSize: 110, textAlign: 'center' },
    splash: {
      position: 'absolute', top: '50%', left: '50%',
      marginLeft: -12, marginTop: -20,
      ...font.heavy, fontSize: 22, color: C.primary,
    },
    tapHint: { ...font.heavy, fontSize: 13, color: C.textMuted, letterSpacing: 3 },
    progressBg: { width: '100%', height: 5, backgroundColor: C.surface, borderRadius: 3, overflow: 'hidden' },
    progressFill: { height: 5, borderRadius: 3 },

    // Results
    resultEmoji: { fontSize: 90 },
    resultScore: { ...font.heavy, fontSize: 80, color: C.primary, letterSpacing: -3, lineHeight: 88 },
    resultLabel: { ...font.regular, fontSize: 16, color: C.textSecondary },
    newRecordBadge: {
      borderWidth: 1, borderRadius: 10, paddingHorizontal: 20, paddingVertical: 8,
    },
    newRecordText: { ...font.bold, fontSize: 15 },
    ratingBox: {
      backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12,
      borderWidth: 1, borderColor: C.border,
    },
    ratingText: { ...font.medium, fontSize: 16, color: C.textPrimary, textAlign: 'center' },
  });
}
