import React, { useState, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  Alert, ScrollView, Switch, Platform, Modal, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';

const FAQ_MORE_URL = 'https://fiscal-solutions.com/fiscal-portal/';

const FAQ_ITEMS = [
  {
    q: 'Da li je e-fiskalizacija obavezna za sve firme?',
    q_en: 'Is e-fiscalisation mandatory for all companies?',
    a: 'Da, od 2022. e-fiskalizacija je obavezna za sve obveznike PDV-a i lica koja ostvaruju prihode od prometa dobara i usluga u Republici Srbiji.',
    a_en: 'Yes, since 2022 e-fiscalisation is mandatory for all VAT payers and businesses that generate revenue from the sale of goods and services in the Republic of Serbia.',
  },
  {
    q: 'Koji je rok za ispostavljanje fiskalnog računa?',
    q_en: 'What is the deadline for issuing a fiscal receipt?',
    a: 'Fiskalni račun mora biti ispostavljen u trenutku transakcije — pre ili u momentu preuzimanja robe, odnosno završetka pružanja usluge.',
    a_en: 'A fiscal receipt must be issued at the time of the transaction — before or at the moment the goods are collected or the service is completed.',
  },
  {
    q: 'Šta se dešava u slučaju kvara fiskalnog uređaja?',
    q_en: 'What happens if the fiscal device malfunctions?',
    a: 'U slučaju kvara potrebno je odmah kontaktirati ovlašćeni servis i privremeno prestati sa prometom dok se uređaj ne popravi ili zameni. Rok za prijavu kvara je 24 sata.',
    a_en: 'In case of a malfunction, you must immediately contact an authorised service centre and temporarily halt sales until the device is repaired or replaced. The fault must be reported within 24 hours.',
  },
  {
    q: 'Da li se online prodaja mora fiskalizovati?',
    q_en: 'Does online sales activity need to be fiscalised?',
    a: 'Da, svaki promet robe i usluga, uključujući online prodaju, podleže obavezi fiskalizacije ukoliko je plaćanje gotovinom, karticom ili nekim drugim sredstvom.',
    a_en: 'Yes, all sales of goods and services, including online sales, are subject to fiscalisation obligations regardless of whether payment is made by cash, card or other means.',
  },
  {
    q: 'Kolika je kazna za rad bez fiskalnog uređaja?',
    q_en: 'What is the penalty for operating without a fiscal device?',
    a: 'Kazna za pravno lice iznosi od 200.000 do 2.000.000 dinara, a za odgovorno lice u pravnom licu od 50.000 do 150.000 dinara.',
    a_en: 'The fine for a legal entity ranges from RSD 200,000 to RSD 2,000,000, and for the responsible person within the entity from RSD 50,000 to RSD 150,000.',
  },
  {
    q: 'Da li POS terminal mora biti sertifikovan?',
    q_en: 'Does a POS terminal need to be certified?',
    a: 'Da, svi POS uređaji koji se koriste za fiskalizaciju moraju biti odobreni od strane Poreske uprave i upisani u registar fiskalnih uređaja.',
    a_en: 'Yes, all POS devices used for fiscalisation must be approved by the Tax Administration and registered in the fiscal device register.',
  },
];

export default function SettingsScreen({ navigation }) {
  const { user, logout, passkeyEnabled, enablePasskey, disablePasskey, changePassword } = useAuth();
  const { TC: C } = useTheme();
  const { t, lang } = useI18n();

  const [activeTab, setActiveTab] = useState('profile');
  const [expandedFaq, setExpandedFaq] = useState(null);
  const [section, setSection] = useState(null); // 'password' | null
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);
  const [gbOpen, setGbOpen] = useState(false);
  const [gbType, setGbType] = useState('praise');
  const [gbText, setGbText] = useState('');
  const [gbLoading, setGbLoading] = useState(false);

  const s = useMemo(() => makeStyles(C), [C]);

  async function handlePasskeyToggle(val) {
    setLoading(true);
    try {
      if (val) await enablePasskey();
      else await disablePasskey();
    } catch (e) {
      Alert.alert(t('err_title'), e.message);
    }
    setLoading(false);
  }

  async function handleChangePassword() {
    if (!currentPwd || !newPwd || !confirmPwd) {
      Alert.alert('', t('err_fill_all')); return;
    }
    if (newPwd !== confirmPwd) {
      Alert.alert('', t('err_pw_mismatch')); return;
    }
    setLoading(true);
    try {
      await changePassword(currentPwd, newPwd);
      Alert.alert(t('success_title'), t('success_pw'));
      setSection(null);
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    } catch (e) {
      Alert.alert(t('err_title'), e.message);
    }
    setLoading(false);
  }

  async function submitGuestBook() {
    if (!gbText.trim()) return;
    setGbLoading(true);
    const raw = await AsyncStorage.getItem('guestbook');
    const all = raw ? JSON.parse(raw) : [];
    all.push({
      id: Date.now().toString(),
      userId: user.id, name: user.name, company: user.company || '',
      avatar: user.avatar, color: user.color,
      text: gbText.trim(), type: gbType, ts: Date.now(),
    });
    await AsyncStorage.setItem('guestbook', JSON.stringify(all));
    setGbLoading(false);
    setGbOpen(false);
    setGbText('');
    Alert.alert(t('settings_thanks'), t('settings_feedback_saved'));
  }

  return (
    <SafeAreaView style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-down" size={22} color={C.textSecondary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('settings_title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tab bar */}
      <View style={s.tabBar}>
        {[
          { key: 'profile', label: t('settings_profile_tab'), icon: 'person-outline' },
          { key: 'faq', label: t('settings_faq_tab'), icon: 'help-circle-outline' },
        ].map(tb => (
          <TouchableOpacity
            key={tb.key}
            style={[s.tabBtn, activeTab === tb.key && s.tabBtnOn]}
            onPress={() => setActiveTab(tb.key)}
            activeOpacity={0.8}
          >
            <Ionicons name={tb.icon} size={16} color={activeTab === tb.key ? C.primary : C.textMuted} />
            <Text style={[s.tabBtnText, activeTab === tb.key && s.tabBtnTextOn]}>{tb.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'faq' ? (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <Text style={[s.sectionLabel, { marginTop: 20 }]}>{t('settings_faq_label')}</Text>
          {FAQ_ITEMS.map((item, i) => {
            const isOpen = expandedFaq === i;
            const question = lang === 'en' ? item.q_en : item.q;
            const answer = lang === 'en' ? item.a_en : item.a;
            return (
              <TouchableOpacity
                key={i}
                style={[s.faqCard, isOpen && { borderColor: C.primary + '60' }]}
                onPress={() => setExpandedFaq(isOpen ? null : i)}
                activeOpacity={0.8}
              >
                <View style={s.faqRow}>
                  <Text style={[s.faqQ, isOpen && { color: C.primary }]}>{question}</Text>
                  <Ionicons
                    name={isOpen ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={isOpen ? C.primary : C.textMuted}
                  />
                </View>
                {isOpen && (
                  <Text style={s.faqA}>{answer}</Text>
                )}
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={s.faqMoreBtn}
            onPress={() => Linking.openURL(FAQ_MORE_URL)}
            activeOpacity={0.8}
          >
            <Ionicons name="open-outline" size={15} color={C.primary} />
            <Text style={s.faqMoreText}>{t('settings_faq_more')}</Text>
          </TouchableOpacity>
          <Text style={s.faqMoreHint}>{t('settings_faq_more_hint')}</Text>

          <View style={{ height: 40 }} />
        </ScrollView>
      ) : (

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Profile card */}
        <View style={s.profileCard}>
          <View style={[s.avatarCircle, { backgroundColor: user?.color || C.primary }]}>
            <Text style={s.avatarText}>{user?.avatar}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.profileName}>{user?.name}</Text>
            <Text style={s.profileRole}>{user?.role}</Text>
            <Text style={s.profileCompany}>{user?.company}</Text>
            {user?.city && (
              <Text style={[s.profileCompany, { color: C.textMuted }]}>{user.city}</Text>
            )}
          </View>
        </View>

        {/* Bio section */}
        {user?.bio && (
          <View style={s.bioCard}>
            <Text style={s.bioText}>{user.bio}</Text>
          </View>
        )}

        {/* Expertise */}
        {user?.expertise?.length > 0 && (
          <View style={{ marginBottom: 16 }}>
            <Text style={s.sectionLabel}>{t('settings_expertise')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {user.expertise.map(e => (
                <View key={e} style={[s.expertiseChip, { backgroundColor: C.primaryLight }]}>
                  <Text style={[s.expertiseText, { color: C.primary }]}>{e}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── SECURITY ── */}
        <Text style={s.sectionLabel}>{t('settings_security')}</Text>

        {/* Passkey toggle */}
        <View style={s.row}>
          <View style={s.rowLeft}>
            <View style={s.rowIcon}>
              <Ionicons name="finger-print-outline" size={18} color={C.primary} />
            </View>
            <View>
              <Text style={s.rowTitle}>{t('settings_face_id')}</Text>
              <Text style={s.rowSub}>
                {passkeyEnabled ? t('settings_biometric_on') : (Platform.OS === 'web' ? 'Passkey / WebAuthn' : t('settings_biometric_off'))}
              </Text>
            </View>
          </View>
          <Switch
            value={passkeyEnabled}
            onValueChange={handlePasskeyToggle}
            trackColor={{ false: C.border, true: C.secondary + '80' }}
            thumbColor={passkeyEnabled ? C.primary : '#fff'}
            disabled={loading}
          />
        </View>

        {/* Change password */}
        <TouchableOpacity
          style={[s.row, section === 'password' && { borderBottomWidth: 0 }]}
          onPress={() => setSection(section === 'password' ? null : 'password')}
          activeOpacity={0.75}
        >
          <View style={s.rowLeft}>
            <View style={s.rowIcon}>
              <Ionicons name="lock-closed-outline" size={18} color={C.primary} />
            </View>
            <View>
              <Text style={s.rowTitle}>{t('settings_change_pw')}</Text>
              <Text style={s.rowSub}>{t('settings_change_pw_sub')}</Text>
            </View>
          </View>
          <Ionicons
            name={section === 'password' ? 'chevron-up' : 'chevron-forward'}
            size={16}
            color={C.textMuted}
          />
        </TouchableOpacity>

        {section === 'password' && (
          <View style={s.pwdForm}>
            <PwdField
              label={t('settings_current_pw')}
              value={currentPwd}
              onChangeText={setCurrentPwd}
              show={showCurrent}
              onToggle={() => setShowCurrent(!showCurrent)}
              C={C}
            />
            <PwdField
              label={t('settings_new_pw')}
              value={newPwd}
              onChangeText={setNewPwd}
              show={showNew}
              onToggle={() => setShowNew(!showNew)}
              C={C}
            />
            <PwdField
              label={t('settings_confirm_pw')}
              value={confirmPwd}
              onChangeText={setConfirmPwd}
              show={showNew}
              onToggle={() => setShowNew(!showNew)}
              C={C}
            />
            <TouchableOpacity
              style={[s.saveBtn, loading && { opacity: 0.5 }]}
              onPress={handleChangePassword}
              disabled={loading}
              activeOpacity={0.8}
            >
              <Text style={s.saveBtnText}>{t('settings_save_pw')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── ACCOUNT ── */}
        <Text style={s.sectionLabel}>{t('settings_account')}</Text>

        <View style={s.infoRow}>
          <Text style={s.infoLabel}>{t('settings_email')}</Text>
          <Text style={s.infoVal}>{user?.email}</Text>
        </View>
        <View style={s.infoRow}>
          <Text style={s.infoLabel}>{t('settings_company')}</Text>
          <Text style={s.infoVal}>{user?.company || '—'}</Text>
        </View>
        <View style={s.infoRow}>
          <Text style={s.infoLabel}>{t('settings_position')}</Text>
          <Text style={s.infoVal}>{user?.role || '—'}</Text>
        </View>
        {user?.city && (
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>{t('settings_city')}</Text>
            <Text style={s.infoVal}>{user.city}</Text>
          </View>
        )}
        {user?.phone && (
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>{t('settings_phone')}</Text>
            <Text style={s.infoVal}>{user.phone}</Text>
          </View>
        )}
        {user?.linkedin && (
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>LinkedIn</Text>
            <Text style={s.infoVal}>{user.linkedin}</Text>
          </View>
        )}
        {user?.website && (
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>{t('settings_web')}</Text>
            <Text style={s.infoVal}>{user.website}</Text>
          </View>
        )}
        {user?.years_experience > 0 && (
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>{t('settings_experience')}</Text>
            <Text style={s.infoVal}>{user.years_experience} {t('settings_years')}</Text>
          </View>
        )}
        {user?.languages_spoken?.length > 0 && (
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>{t('settings_languages')}</Text>
            <Text style={s.infoVal}>{user.languages_spoken.join(', ')}</Text>
          </View>
        )}

        {/* Assistant hints */}
        <Text style={s.sectionLabel}>{t('settings_assistant')}</Text>
        <View style={s.hintCard}>
          {[
            'When does the AI panel start?',
            'Where is the lunch hall?',
            'Who speaks at 11:00?',
            'What is the WiFi password?',
            'Where are the legal advisors?',
            'Is there parking?',
            'When is the networking session?',
            'Where is the evening reception?',
          ].map(q => (
            <View key={q} style={s.hintRow}>
              <Ionicons name="chevron-forward" size={12} color={C.secondary} />
              <Text style={s.hintText}>{q}</Text>
            </View>
          ))}
        </View>

        {/* Admin panel button */}
        {user?.isAdmin && (
          <TouchableOpacity
            style={s.adminBtn}
            onPress={() => navigation.navigate('Admin')}
            activeOpacity={0.8}
          >
            <Ionicons name="shield-checkmark-outline" size={16} color={C.onPrimary} />
            <Text style={s.adminBtnText}>Admin Panel</Text>
          </TouchableOpacity>
        )}

        {/* Guest book button */}
        <TouchableOpacity
          style={s.gbBtn}
          onPress={() => setGbOpen(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="book-outline" size={16} color={C.primary} />
          <Text style={s.gbBtnText}>{t('settings_leave_feedback')}</Text>
        </TouchableOpacity>

        {/* Logout */}
        <TouchableOpacity style={s.logoutBtn} onPress={logout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={16} color={C.red} />
          <Text style={s.logoutText}>{t('settings_logout')}</Text>
        </TouchableOpacity>

        <Modal visible={gbOpen} animationType={Platform.OS === 'web' ? 'none' : 'slide'} presentationStyle={Platform.OS === 'web' ? undefined : 'pageSheet'} onRequestClose={() => setGbOpen(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border }}>
              <TouchableOpacity onPress={() => setGbOpen(false)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                <Ionicons name="chevron-down" size={20} color={C.textSecondary} />
              </TouchableOpacity>
              <Text style={{ ...font.bold, fontSize: 17, color: C.textPrimary }}>{t('settings_leave_feedback')}</Text>
            </View>
            <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
              <Text style={{ ...font.regular, fontSize: 14, color: C.textSecondary, lineHeight: 20 }}>
                {t('settings_feedback_desc')}
              </Text>
              {/* Type selector */}
              <View style={{ gap: 8 }}>
                <Text style={{ ...font.bold, fontSize: 11, color: C.textMuted, letterSpacing: 1 }}>{t('settings_feedback_type')}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { key: 'praise', label: t('settings_praise'), color: C.green, bg: C.greenLight },
                    { key: 'critique', label: t('settings_critique'), color: C.red, bg: C.redLight },
                    { key: 'suggestion', label: t('settings_suggestion'), color: C.primary, bg: C.primaryLight },
                  ].map(t => (
                    <TouchableOpacity
                      key={t.key}
                      style={{
                        flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center',
                        backgroundColor: gbType === t.key ? t.bg : C.surface,
                        borderWidth: 1.5,
                        borderColor: gbType === t.key ? t.color : C.border,
                      }}
                      onPress={() => setGbType(t.key)}
                      activeOpacity={0.8}
                    >
                      <Text style={{ ...font.semibold, fontSize: 12, color: gbType === t.key ? t.color : C.textSecondary }}>
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {/* Text input */}
              <View style={{ gap: 8 }}>
                <Text style={{ ...font.bold, fontSize: 11, color: C.textMuted, letterSpacing: 1 }}>{t('settings_your_msg')}</Text>
                <TextInput
                  style={{
                    ...font.regular,
                    backgroundColor: C.surface, borderRadius: 10, padding: 16,
                    fontSize: 15, color: C.textPrimary, minHeight: 140,
                    textAlignVertical: 'top',
                    borderWidth: 1, borderColor: C.border,
                  }}
                  placeholder={t('settings_feedback_ph')}
                  placeholderTextColor={C.textMuted}
                  multiline
                  value={gbText}
                  onChangeText={setGbText}
                  maxLength={500}
                  autoFocus
                />
                <Text style={{ ...font.regular, fontSize: 12, color: gbText.length > 450 ? C.red : C.textMuted, alignSelf: 'flex-end' }}>
                  {gbText.length}/500
                </Text>
              </View>
              <TouchableOpacity
                style={{
                  backgroundColor: C.primary, borderRadius: 10, paddingVertical: 14, alignItems: 'center',
                  opacity: !gbText.trim() || gbLoading ? 0.5 : 1,
                }}
                onPress={submitGuestBook}
                disabled={!gbText.trim() || gbLoading}
                activeOpacity={0.8}
              >
                <Text style={{ ...font.bold, color: C.onPrimary, fontSize: 15 }}>
                  {gbLoading ? t('settings_submitting') : t('settings_submit_feedback')}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </Modal>

        <View style={{ height: 40 }} />
      </ScrollView>
      )}
    </SafeAreaView>
  );
}

function PwdField({ label, value, onChangeText, show, onToggle, C }) {
  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={{ ...font.semibold, fontSize: 11, color: C.textMuted, letterSpacing: 0.6, marginBottom: 6 }}>
        {label}
      </Text>
      <View style={{
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: C.bg, borderRadius: 8,
        borderWidth: 1, borderColor: C.border, paddingHorizontal: 12,
      }}>
        <TextInput
          style={{ ...font.regular, flex: 1, fontSize: 14, color: C.textPrimary, paddingVertical: 11 }}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!show}
          placeholder="••••••••"
          placeholderTextColor={C.textMuted}
          autoCapitalize="none"
        />
        <TouchableOpacity onPress={onToggle} style={{ padding: 4 }}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={16} color={C.textMuted} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingVertical: 14,
      borderBottomWidth: 1, borderBottomColor: C.border,
    },
    backBtn: {
      width: 40, height: 40, borderRadius: 10,
      backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center',
    },
    headerTitle: { ...font.bold, fontSize: 16, color: C.textPrimary },
    scroll: { paddingHorizontal: 20 },
    profileCard: {
      flexDirection: 'row', alignItems: 'center', gap: 14,
      backgroundColor: C.surface, borderRadius: 10, padding: 16,
      marginTop: 20, marginBottom: 28,
      borderWidth: 1, borderColor: C.border,
    },
    avatarCircle: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    avatarText: { ...font.bold, color: '#fff', fontSize: 16 },
    profileName: { ...font.bold, fontSize: 16, color: C.textPrimary },
    profileRole: { ...font.regular, fontSize: 13, color: C.textSecondary, marginTop: 2 },
    profileCompany: { ...font.regular, fontSize: 12, color: C.textMuted, marginTop: 1 },
    sectionLabel: {
      ...font.mono, fontSize: 11, color: C.textMuted,
      letterSpacing: 1.0, marginBottom: 8, marginTop: 4,
    },
    row: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      backgroundColor: C.bg, paddingVertical: 14,
      borderBottomWidth: 1, borderBottomColor: C.surface,
    },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
    rowIcon: {
      width: 36, height: 36, borderRadius: 8,
      backgroundColor: C.primaryLight, alignItems: 'center', justifyContent: 'center',
    },
    rowTitle: { ...font.medium, fontSize: 15, color: C.textPrimary },
    rowSub: { ...font.regular, fontSize: 12, color: C.textMuted, marginTop: 1 },

    // Password form
    pwdForm: {
      backgroundColor: C.surface, borderRadius: 10, padding: 16,
      marginBottom: 4, gap: 12,
      borderWidth: 1, borderColor: C.border,
    },
    saveBtn: {
      backgroundColor: C.primary, borderRadius: 8,
      paddingVertical: 12, alignItems: 'center', marginTop: 4,
    },
    saveBtnText: { ...font.medium, color: C.onPrimary, fontSize: 14 },

    // Account info
    infoRow: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.surface,
    },
    infoLabel: { ...font.regular, fontSize: 14, color: C.textSecondary },
    infoVal: { ...font.medium, fontSize: 14, color: C.textPrimary },

    // Assistant hints
    hintCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 14, gap: 8, marginBottom: 28,
      borderWidth: 1, borderColor: C.border,
    },
    hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    hintText: { ...font.regular, fontSize: 13, color: C.textSecondary, flex: 1, lineHeight: 18 },

    // Bio & expertise
    bioCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 14,
      marginBottom: 20, borderWidth: 1, borderColor: C.border,
    },
    bioText: { ...font.regular, fontSize: 14, color: C.textSecondary, lineHeight: 20 },
    expertiseChip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
    expertiseText: { ...font.medium, fontSize: 12 },

    // Logout
    logoutBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderWidth: 1, borderColor: C.red + '50', backgroundColor: C.redLight,
      borderRadius: 8, paddingVertical: 12, paddingHorizontal: 18,
    },
    logoutText: { ...font.medium, color: C.red, fontSize: 14 },
    gbBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderWidth: 1, borderColor: C.primary + '50', backgroundColor: C.primaryLight,
      borderRadius: 8, paddingVertical: 12, paddingHorizontal: 18, marginBottom: 10,
    },
    gbBtnText: { ...font.medium, color: C.primary, fontSize: 14 },
    adminBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      backgroundColor: C.primary, borderRadius: 8,
      paddingVertical: 12, paddingHorizontal: 18, marginBottom: 10,
    },
    adminBtnText: { ...font.medium, color: C.onPrimary, fontSize: 14 },

    // Tab bar
    tabBar: {
      flexDirection: 'row', marginHorizontal: 20, marginTop: 14, marginBottom: 4,
      backgroundColor: C.surface, borderRadius: 12, padding: 3,
      borderWidth: 1, borderColor: C.border,
    },
    tabBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, paddingVertical: 9, borderRadius: 10,
    },
    tabBtnOn: { backgroundColor: C.bg, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
    tabBtnText: { ...font.semibold, fontSize: 13, color: C.textMuted },
    tabBtnTextOn: { color: C.primary },

    // FAQ
    faqCard: {
      backgroundColor: C.surface, borderRadius: 10, padding: 16,
      borderWidth: 1, borderColor: C.border, marginBottom: 8,
    },
    faqRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    faqQ: { ...font.semibold, fontSize: 14, color: C.textPrimary, flex: 1, lineHeight: 20 },
    faqA: { ...font.regular, fontSize: 14, color: C.textSecondary, lineHeight: 21, marginTop: 10 },
    faqMoreBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      borderWidth: 1, borderColor: C.primary + '50', backgroundColor: C.primaryLight,
      borderRadius: 10, paddingVertical: 13, marginTop: 8,
    },
    faqMoreText: { ...font.semibold, color: C.primary, fontSize: 14 },
    faqMoreHint: { ...font.regular, fontSize: 12, color: C.textMuted, textAlign: 'center', marginTop: 8 },
  });
}
