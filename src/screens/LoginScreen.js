import React, { useState, useEffect, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';

export default function LoginScreen() {
  const { login, loginPasskey } = useAuth();
  const { TC: C } = useTheme();
  const { t } = useI18n();
  const s = useMemo(() => makeStyles(C), [C]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passkeyAvailable, setPasskeyAvailable] = useState(false);

  useEffect(() => {
    async function checkPasskey() {
      // Check passkey_last_uid — persists even after logout
      const lastUid = await AsyncStorage.getItem('passkey_last_uid');
      if (lastUid) {
        const pk = await AsyncStorage.getItem(`passkey_enabled_${lastUid}`);
        if (pk === 'true') { setPasskeyAvailable(true); return; }
      }
      // Fallback: active session
      const raw = await AsyncStorage.getItem('session');
      if (!raw) return;
      const u = JSON.parse(raw);
      const pk = await AsyncStorage.getItem(`passkey_enabled_${u.id}`);
      if (pk === 'true') setPasskeyAvailable(true);
    }
    checkPasskey();
  }, []);

  async function handleLogin() {
    if (!email || !password) { Alert.alert('', t('login_fill_fields')); return; }
    setLoading(true);
    try { await login(email, password); }
    catch (e) { Alert.alert(t('login_failed'), e.message); }
    setLoading(false);
  }

  async function handlePasskey() {
    setLoading(true);
    try { await loginPasskey(); }
    catch (e) { Alert.alert(t('login_error'), e.message); }
    setLoading(false);
  }

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={s.inner}>

          {/* Branding */}
          <View style={s.brand}>
            <View style={s.logoBox}>
              <Image
                source={require('../../assets/fs_logo.png')}
                style={{ width: 120, height: 74 }}
                resizeMode="contain"
              />
            </View>
            <Text style={s.eventName}>Community Day</Text>
            <Text style={s.eventMeta}>Fiscal Solutions · Novi Sad · {t('legal_cal_date')}</Text>
          </View>

          {/* Form */}
          <View style={s.form}>
            <Text style={s.formTitle}>{t('login_title')}</Text>
            <Text style={s.formHint}>{t('login_hint')}</Text>

            <View style={s.inputGroup}>
              <Text style={s.inputLabel}>{t('login_email_label')}</Text>
              <TextInput
                style={s.input}
                placeholder={t('login_email_ph')}
                placeholderTextColor={C.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={s.inputGroup}>
              <Text style={s.inputLabel}>{t('login_password_label')}</Text>
              <View style={s.inputRow}>
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  placeholder="••••••••"
                  placeholderTextColor={C.textMuted}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity style={s.eyeBtn} onPress={() => setShowPass(!showPass)}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={C.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[s.loginBtn, loading && { opacity: 0.6 }]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading
                ? <ActivityIndicator color={C.onPrimary} />
                : <Text style={s.loginBtnText}>{t('login_btn')}</Text>
              }
            </TouchableOpacity>

            {passkeyAvailable && (
              <>
                <View style={s.divider}>
                  <View style={s.divLine} />
                  <Text style={s.divText}>{t('login_or')}</Text>
                  <View style={s.divLine} />
                </View>
                <TouchableOpacity
                  style={s.passkeyBtn}
                  onPress={handlePasskey}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <Ionicons name={Platform.OS === 'web' ? 'key-outline' : 'finger-print-outline'} size={20} color={C.primary} />
                  <Text style={s.passkeyText}>{Platform.OS === 'web' ? t('login_passkey_web') : t('login_passkey_native')}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Demo quick-login buttons */}
          <View style={s.demoSection}>
            <Text style={s.demoTitle}>{t('login_demo_title')}</Text>
            <View style={s.demoGrid}>
              {[
                { email: 'demo@community.day',        name: 'Demo',   color: '#7C3AED', pw: 'cd2026' },
                { email: 'nikola@cloudpos.rs',         name: 'Nikola', color: '#0D9488', pw: 'cd2026' },
                { email: 'stefan@possolutions.rs',     name: 'Stefan', color: '#059669', pw: 'cd2026' },
                { email: 'admin@community.day',        name: 'Admin',  color: '#1F2937', pw: 'cdadmin2026' },
              ].map(u => (
                <TouchableOpacity
                  key={u.email}
                  style={[s.demoBtn, { borderColor: u.color }]}
                  onPress={() => login(u.email, u.pw).catch(() => login(u.email, '1234'))}
                  activeOpacity={0.8}
                >
                  <View style={[s.demoDot, { backgroundColor: u.color }]} />
                  <Text style={[s.demoBtnText, { color: u.color }]}>{u.name}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Speaker accounts */}
            <Text style={[s.demoTitle, { marginTop: 12 }]}>{t('login_speakers_title')}</Text>
            <View style={s.demoGrid}>
              {[
                { email: 'ana@fiskalpro.rs',       name: 'Ana Jovanović',  subtitle: '10:00 · Regulativa', color: '#F43F5E', pw: 'cd2026' },
                { email: 'marko@retailtech.rs',    name: 'Marko Petrović', subtitle: '11:00 · POS sistemi', color: '#3B6EF8', pw: 'cd2026' },
                { email: 'jelena@omega.rs',        name: 'Jelena Simić',   subtitle: '13:30 · Retail tech', color: '#F59E0B', pw: 'cd2026' },
              ].map(u => (
                <TouchableOpacity
                  key={u.email}
                  style={[s.speakerBtn, { borderColor: u.color }]}
                  onPress={() => login(u.email, u.pw).catch(() => login(u.email, '1234'))}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                    <Ionicons name="mic-outline" size={12} color={u.color} />
                    <Text style={[s.demoBtnText, { color: u.color }]}>{u.name}</Text>
                  </View>
                  <Text style={[s.speakerSubText, { color: u.color + 'AA' }]}>{u.subtitle}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    inner: { flex: 1, paddingHorizontal: 28, justifyContent: 'center' },
    brand: { alignItems: 'center', marginBottom: 40 },
    logoBox: {
      backgroundColor: '#FFFFFF', borderRadius: 14,
      paddingHorizontal: 16, paddingVertical: 12, marginBottom: 14,
      shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4,
    },
    eventName: { ...font.bold, fontSize: 22, color: C.textPrimary, letterSpacing: -0.4 },
    eventMeta: { ...font.regular, fontSize: 13, color: C.textMuted, marginTop: 4 },
    form: {
      backgroundColor: C.surface, borderRadius: 10,
      padding: 24, borderWidth: 1, borderColor: C.border,
      shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
    },
    formTitle: { ...font.bold, fontSize: 18, color: C.textPrimary, marginBottom: 4 },
    formHint: { ...font.regular, fontSize: 13, color: C.textSecondary, marginBottom: 20, lineHeight: 18 },
    inputGroup: { marginBottom: 14 },
    inputLabel: { ...font.bold, fontSize: 11, color: C.textMuted, marginBottom: 6, letterSpacing: 0.8 },
    input: {
      ...font.regular,
      backgroundColor: C.bg, borderRadius: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      fontSize: 15, color: C.textPrimary,
      borderWidth: 1, borderColor: C.border,
    },
    inputRow: { flexDirection: 'row', alignItems: 'center' },
    eyeBtn: { padding: 10 },
    loginBtn: {
      backgroundColor: C.primary, borderRadius: 8,
      paddingVertical: 12, paddingHorizontal: 18,
      alignItems: 'center', marginTop: 6,
      shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
    },
    loginBtnText: { ...font.medium, color: C.onPrimary, fontSize: 15 },
    divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 },
    divLine: { flex: 1, height: 1, backgroundColor: C.border },
    divText: { ...font.regular, color: C.textMuted, fontSize: 12 },
    passkeyBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
      borderWidth: 1.5, borderColor: C.border, backgroundColor: C.surface,
      borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18,
    },
    passkeyText: { ...font.medium, color: C.primary, fontSize: 14 },
    demoSection: { marginTop: 28 },
    demoTitle: { ...font.bold, fontSize: 11, color: C.textMuted, letterSpacing: 1, textAlign: 'center', marginBottom: 12 },
    demoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
    demoBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      borderWidth: 1, borderRadius: 8,
      paddingHorizontal: 14, paddingVertical: 8,
      backgroundColor: C.surface,
    },
    demoDot: { width: 8, height: 8, borderRadius: 4 },
    demoBtnText: { ...font.medium, fontSize: 13 },
    speakerBtn: {
      borderWidth: 1.5, borderRadius: 8,
      paddingHorizontal: 14, paddingVertical: 9,
      backgroundColor: C.surface, flex: 1, minWidth: '30%',
    },
    speakerSubText: { ...font.regular, fontSize: 10 },
  });
}
