import React, { useState, useMemo } from 'react';
import { font } from '../theme';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Pressable,
  TextInput, Modal, ScrollView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { attendees } from '../data/mockData';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../context/i18nContext';
import NavActions from '../components/NavActions';


export default function NetworkingScreen({ navigation }) {
  const { TC: C } = useTheme();
  const s = useMemo(() => makeStyles(C), [C]);
  const { user } = useAuth();
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [connected, setConnected] = useState([]);
  const [activeTag, setActiveTag] = useState(null);

  const me = {
    id: user.id, name: user.name, company: user.company || '',
    role: user.role || t('net_default_role'), interests: user.expertise || [], avatar: user.avatar, color: user.color, isMe: true,
  };
  // Filter out the logged-in user from attendees to avoid duplicates
  const all = [me, ...attendees.filter(a => a.id !== user.id)];

  // Collect unique tags from all attendees
  const allTags = useMemo(() => {
    const set = new Set();
    all.forEach(a => (a.interests || []).forEach(t => set.add(t)));
    return Array.from(set).sort();
  }, []);

  const filtered = all.filter(a => {
    const matchSearch = !search ||
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.company.toLowerCase().includes(search.toLowerCase()) ||
      (a.interests || []).some(i => i.toLowerCase().includes(search.toLowerCase()));
    const matchTag = !activeTag || (a.interests || []).includes(activeTag);
    return matchSearch && matchTag;
  });

  const toggleConnect = (id) =>
    setConnected(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);


  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="menu" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <View>
          <Text style={s.headerTitle}>Učesnici</Text>
          <Text style={s.headerSub}>{all.length} {t('net_registered')} · {connected.length} {t('net_connected')}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <NavActions navigation={navigation} />
      </View>

      <View style={s.searchWrap}>
        <Ionicons name="search-outline" size={16} color={C.textMuted} />
        <TextInput
          style={s.searchInput}
          placeholder={t('net_search_ph')}
          placeholderTextColor={C.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={16} color={C.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 8, gap: 6 }}
        style={{ flexShrink: 0 }}
      >
        <Pressable
          style={[s.filterChip, !activeTag && s.filterChipOn]}
          onPress={() => setActiveTag(null)}
        >
          <Text style={[s.filterChipText, !activeTag && s.filterChipTextOn]}>{t('net_all')}</Text>
        </Pressable>
        {allTags.map(tag => (
          <Pressable
            key={tag}
            style={[s.filterChip, activeTag === tag && s.filterChipOn]}
            onPress={() => setActiveTag(activeTag === tag ? null : tag)}
          >
            <Text style={[s.filterChipText, activeTag === tag && s.filterChipTextOn]}>{tag}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={i => i.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={s.card}>
            <TouchableOpacity
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
              onPress={() => !item.isMe && setSelected(item)}
              activeOpacity={item.isMe ? 1 : 0.75}
            >
              <View style={[s.avatar, { backgroundColor: item.color }]}>
                <Text style={s.avatarText}>{item.avatar}</Text>
                {item.isMe && <View style={s.onlineDot} />}
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={s.name}>{item.name}</Text>
                  {item.isMe && <View style={s.youChip}><Text style={s.youText}>{t('net_you')}</Text></View>}
                </View>
                <Text style={s.role}>{item.role}</Text>
                <Text style={s.company}>{item.company}</Text>
                {(item.interests || []).length > 0 && (
                  <View style={s.tags}>
                    {item.interests.map(t => (
                      <View key={t} style={s.tag}><Text style={s.tagText}>{t}</Text></View>
                    ))}
                  </View>
                )}
              </View>
            </TouchableOpacity>
            {!item.isMe && (
              <TouchableOpacity
                onPress={() => toggleConnect(item.id)}
                style={[s.connectChip, connected.includes(item.id) && s.connectChipOn]}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={connected.includes(item.id) ? 'checkmark' : 'person-add-outline'}
                  size={14}
                  color={connected.includes(item.id) ? C.green : C.primary}
                />
                <Text style={[s.connectChipText, connected.includes(item.id) && { color: C.green }]}>
                  {connected.includes(item.id) ? t('net_added') : t('net_add')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        ListEmptyComponent={<View style={s.empty}><Text style={s.emptyText}>{t('net_no_results')}</Text></View>}
      />

      <Modal
        visible={!!selected}
        animationType={Platform.OS === 'web' ? 'fade' : 'slide'}
        transparent={Platform.OS === 'web'}
        presentationStyle={Platform.OS === 'web' ? undefined : 'pageSheet'}
      >
        {selected && (
          <SafeAreaView style={s.modal}>
            <TouchableOpacity style={s.closeBtn} onPress={() => setSelected(null)}>
              <Ionicons name="close" size={22} color={C.textSecondary} />
            </TouchableOpacity>
            <ScrollView contentContainerStyle={s.modalContent} showsVerticalScrollIndicator={false}>
              <View style={[s.avatarLg, { backgroundColor: selected.color }]}>
                <Text style={s.avatarLgText}>{selected.avatar}</Text>
              </View>
              <Text style={s.modalName}>{selected.name}</Text>
              <Text style={s.modalRole}>{selected.role}</Text>
              <Text style={s.modalCompany}>{selected.company}</Text>
              {selected.city && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                  <Ionicons name="location-outline" size={13} color={C.textMuted} />
                  <Text style={{ ...font.regular, fontSize: 13, color: C.textMuted }}>{selected.city}</Text>
                  {selected.years_experience > 0 && (
                    <Text style={{ ...font.regular, fontSize: 13, color: C.textMuted }}>
                      · {selected.years_experience} {t('net_yrs_exp')}
                    </Text>
                  )}
                </View>
              )}
              {(selected.interests || []).length > 0 && (
                <View style={s.modalTags}>
                  {selected.interests.map(t => (
                    <View key={t} style={[s.tag, { backgroundColor: selected.color + '15' }]}>
                      <Text style={[s.tagText, { color: selected.color }]}>{t}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Bio */}
              {selected.bio && (
                <View style={[s.detailSection, { width: '100%' }]}>
                  <Text style={s.detailSectionLabel}>{t('net_about')}</Text>
                  <Text style={s.detailBio}>{selected.bio}</Text>
                </View>
              )}

              {/* Expertise */}
              {selected.expertise?.length > 0 && (
                <View style={[s.detailSection, { width: '100%' }]}>
                  <Text style={s.detailSectionLabel}>{t('net_expertise_label')}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {selected.expertise.map(e => (
                      <View key={e} style={[s.tag, { backgroundColor: C.primaryLight }]}>
                        <Text style={[s.tagText, { color: C.primary }]}>{e}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Languages */}
              {selected.languages_spoken?.length > 0 && (
                <View style={[s.detailSection, { width: '100%' }]}>
                  <Text style={s.detailSectionLabel}>{t('net_languages_label')}</Text>
                  <Text style={s.detailBio}>{selected.languages_spoken.join(' · ')}</Text>
                </View>
              )}

              {/* Contact info */}
              {(selected.phone || selected.linkedin || selected.website) && (
                <View style={[s.detailSection, { width: '100%' }]}>
                  <Text style={s.detailSectionLabel}>{t('net_contact_label')}</Text>
                  {selected.phone ? (
                    <View style={s.detailRow}>
                      <Ionicons name="call-outline" size={14} color={C.textMuted} />
                      <Text style={s.detailVal}>{selected.phone}</Text>
                    </View>
                  ) : null}
                  {selected.linkedin ? (
                    <View style={s.detailRow}>
                      <Ionicons name="logo-linkedin" size={14} color={C.textMuted} />
                      <Text style={s.detailVal}>{selected.linkedin}</Text>
                    </View>
                  ) : null}
                  {selected.website ? (
                    <View style={s.detailRow}>
                      <Ionicons name="globe-outline" size={14} color={C.textMuted} />
                      <Text style={s.detailVal}>{selected.website}</Text>
                    </View>
                  ) : null}
                </View>
              )}

              <View style={s.modalActions}>
                <TouchableOpacity
                  style={[s.connectBtn, connected.includes(selected.id) && s.connectBtnOn]}
                  onPress={() => toggleConnect(selected.id)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={connected.includes(selected.id) ? 'checkmark-circle-outline' : 'person-add-outline'}
                    size={16}
                    color={connected.includes(selected.id) ? C.green : '#fff'}
                  />
                  <Text style={[s.connectBtnText, connected.includes(selected.id) && { color: C.green }]}>
                    {connected.includes(selected.id) ? t('net_connected_state') : t('net_connect_action')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.chatBtn}
                  activeOpacity={0.8}
                  onPress={() => {
                    const peer = selected;
                    setSelected(null);
                    setTimeout(() => navigation.navigate('Chat', { peer }), 300);
                  }}
                >
                  <Ionicons name="chatbubble-outline" size={16} color={C.primary} />
                  <Text style={s.chatBtnText}>{t('net_send_message')}</Text>
                </TouchableOpacity>
              </View>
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
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
    menuBtn: { padding: 4 },
    headerTitle: { ...font.heavy, fontSize: 26, color: C.textPrimary, letterSpacing: -0.3, lineHeight: 34 },
    headerSub: { ...font.regular, fontSize: 13, color: C.textMuted, marginTop: 3 },
    homeBtn: { padding: 8 },
    searchWrap: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: C.surface, marginHorizontal: 24, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 11, marginBottom: 4,
    },
    searchInput: { ...font.regular, flex: 1, fontSize: 14, color: C.textPrimary },
    list: { paddingHorizontal: 24, paddingBottom: 40 },
    card: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.surface,
    },
    avatar: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', position: 'relative' },
    avatarText: { ...font.bold, color: '#fff', fontSize: 13 },
    onlineDot: { position: 'absolute', bottom: -1, right: -1, width: 11, height: 11, borderRadius: 6, backgroundColor: C.green, borderWidth: 2, borderColor: C.bg },
    name: { ...font.bold, fontSize: 14, color: C.textPrimary },
    youChip: { backgroundColor: C.primaryLight, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
    youText: { ...font.bold, fontSize: 10, color: C.primary },
    role: { ...font.regular, fontSize: 12, color: C.textSecondary, marginTop: 1 },
    company: { ...font.regular, fontSize: 12, color: C.textMuted, marginTop: 1 },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
    tag: { backgroundColor: C.primaryLight, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
    tagText: { ...font.medium, fontSize: 11, color: C.primary },
    connectChip: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
      borderWidth: 1, borderColor: C.primary, borderRadius: 8,
      paddingVertical: 6, width: 86,
    },
    connectChipOn: { borderColor: C.green, backgroundColor: C.greenLight },
    connectChipText: { ...font.medium, fontSize: 12, color: C.primary },
    empty: { paddingTop: 50, alignItems: 'center' },
    emptyText: { ...font.regular, color: C.textMuted, fontSize: 14 },
    filterChip: {
      paddingHorizontal: 14, height: 30, borderRadius: 15,
      backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
      alignItems: 'center', justifyContent: 'center',
      ...Platform.select({ web: { outline: 'none', userSelect: 'none', cursor: 'pointer' } }),
    },
    filterChipOn: { backgroundColor: C.primaryLight, borderColor: C.primary },
    filterChipText: { ...font.medium, fontSize: 12, color: C.textSecondary, lineHeight: 16 },
    filterChipTextOn: { color: C.primary },
    modal: { flex: 1, backgroundColor: C.bg },
    closeBtn: { alignSelf: 'flex-end', padding: 16 },
    modalContent: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 40 },
    detailSection: { marginBottom: 16 },
    detailSectionLabel: { ...font.mono, fontSize: 10, color: C.textMuted, letterSpacing: 1.0, marginBottom: 6 },
    detailBio: { ...font.regular, fontSize: 14, color: C.textSecondary, lineHeight: 20 },
    detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
    detailVal: { ...font.regular, fontSize: 13, color: C.textSecondary },
    avatarLg: { width: 80, height: 80, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
    avatarLgText: { ...font.heavy, color: '#fff', fontSize: 26 },
    modalName: { ...font.heavy, fontSize: 22, color: C.textPrimary, letterSpacing: -0.4 },
    modalRole: { ...font.regular, fontSize: 14, color: C.textSecondary, marginTop: 4 },
    modalCompany: { ...font.regular, fontSize: 14, color: C.textMuted, marginTop: 2, marginBottom: 16 },
    modalTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 28 },
    modalActions: { flexDirection: 'row', gap: 10, marginTop: 0 },
    connectBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      backgroundColor: C.primary, borderRadius: 10,
      paddingVertical: 12, paddingHorizontal: 14,
      shadowColor: C.primary, shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    connectBtnOn: { backgroundColor: C.greenLight },
    connectBtnText: { ...font.medium, color: C.onPrimary, fontSize: 13 },
    chatBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      borderWidth: 1.5, borderColor: C.primary, backgroundColor: C.primaryLight,
      borderRadius: 10, paddingVertical: 12, paddingHorizontal: 14,
    },
    chatBtnText: { ...font.medium, color: C.primary, fontSize: 13 },
  });
}
