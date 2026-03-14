import React, { useState } from 'react';
import {
  View, TouchableOpacity, Modal, FlatList, Text, Platform,
  ScrollView, TextInput, KeyboardAvoidingView, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useI18n, LANGUAGES } from '../context/i18nContext';
import { font } from '../theme';
import ChatsPopup from './ChatsPopup';

const AI_KB = [
  { keys: ['kada','koliko sati','vreme','pocetak','početak','pocinje','počinje','zavrsava','završava'], answer: 'Događaj počinje u 09:00 otvaranjem u Glavnoj sali. Večernji prijem je u 19:00 na terasi.' },
  { keys: ['ana jovanovic','ana jovanović','regulativa','zakon'], answer: 'Ana Jovanović govori u 10:00 u Sali A o regulatornim promenama u fiskalizaciji 2026.' },
  { keys: ['marko petrovic','marko petrović','pos','cloud pos'], answer: 'Marko Petrović iz RetailTech Serbia govori u 11:00 u Sali B o budućnosti POS sistema.' },
  { keys: ['rucak','ručak','jelo','hrana'], answer: 'Pauza za ručak je u 12:00. Restoran se nalazi na 1. spratu.' },
  { keys: ['panel','ai','vestacka','veštačka','inteligencija'], answer: 'Panel diskusija o AI u fiskalizaciji je u 15:00 u Glavnoj sali sa više govornika.' },
  { keys: ['networking','upoznam'], answer: 'Networking sesija počinje u 16:30 u foajeu u prizemlju.' },
  { keys: ['vecernji','večernji','prijem','terasa'], answer: 'Večernji prijem počinje u 19:00 na terasi na 2. spratu.' },
  { keys: ['sala a','sala b','gde je','prostor','mapa','gde'], answer: 'Sala A i Sala B su na prvom spratu. Foaje i konsultacije su u prizemlju. Terasa je na 2. spratu.' },
  { keys: ['pravnik','pravnici','konsultac','pravno'], answer: 'Pravnici za konsultacije su u prizemlju — Zona L (stolovi L-1 do L-5).' },
  { keys: ['wifi','internet','mreža','mreza','lozinka'], answer: 'WiFi: CommunityDay2026 · Lozinka: fiscal2026' },
  { keys: ['parking'], answer: 'Besplatan parking je u prizemlju zgrade. Kapacitet: 80 mesta.' },
];

function getAIResponse(q) {
  const lower = q.toLowerCase();
  for (const entry of AI_KB) {
    if (entry.keys.some(k => lower.includes(k))) return entry.answer;
  }
  return 'Nemam konkretan odgovor. Pitajte organizatore na info pultu u prizemlju.';
}

// Web-friendly modal wrapper: shows as centered popup on web, native sheet on mobile
function PopupModal({ visible, onClose, children, maxWidth = 480, maxHeight = '85%' }) {
  const { TC } = useTheme();
  const insets = useSafeAreaInsets();

  if (Platform.OS === 'web') {
    if (!visible) return null;
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={{
              width: '100%', maxWidth, maxHeight,
              backgroundColor: TC.bg, borderRadius: 16,
              overflow: 'hidden',
              borderWidth: 1, borderColor: TC.border,
              shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20,
            }}
          >
            {children}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {children}
    </Modal>
  );
}

export default function NavActions({ navigation }) {
  const { TC, isDark, toggleTheme } = useTheme();
  const { lang, switchLang } = useI18n();
  const [langOpen, setLangOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMessages, setAiMessages] = useState([
    { from: 'ai', text: 'Zdravo! Pitajte me o programu, prostoru, WiFi-u ili govornicima.' }
  ]);
  const [aiInput, setAiInput] = useState('');
  const insets = useSafeAreaInsets();
  const currentLang = LANGUAGES.find(l => l.code === lang) || LANGUAGES[0];

  function sendAI() {
    const q = aiInput.trim();
    if (!q) return;
    setAiMessages(prev => [...prev, { from: 'user', text: q }, { from: 'ai', text: getAIResponse(q) }]);
    setAiInput('');
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {/* AI assistant button */}
      <TouchableOpacity onPress={() => setAiOpen(true)} style={{ padding: 8 }}>
        <Ionicons name="help-circle-outline" size={22} color={TC.textSecondary} />
      </TouchableOpacity>

      {/* Chat button */}
      <TouchableOpacity onPress={() => setChatOpen(true)} style={{ padding: 8 }}>
        <Ionicons name="chatbubbles-outline" size={20} color={TC.textSecondary} />
      </TouchableOpacity>

      {/* Language button */}
      <TouchableOpacity onPress={() => setLangOpen(true)} style={{ padding: 8 }}>
        <Text style={{ fontSize: 12, color: TC.textSecondary, fontFamily: 'DMSans_500Medium' }}>
          {currentLang.code.toUpperCase()}
        </Text>
      </TouchableOpacity>

      {/* Theme toggle */}
      <TouchableOpacity onPress={toggleTheme} style={{ padding: 8 }}>
        <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={TC.textSecondary} />
      </TouchableOpacity>

      {/* === LANGUAGE MODAL === */}
      <Modal
        visible={langOpen}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setLangOpen(false)}
      >
        {Platform.OS === 'web' ? (
          <TouchableOpacity
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 }}
            activeOpacity={1}
            onPress={() => setLangOpen(false)}
          >
            <TouchableOpacity activeOpacity={1} onPress={() => {}} style={{
              width: '100%', maxWidth: 360, maxHeight: '80%',
              backgroundColor: TC.bg, borderRadius: 16, overflow: 'hidden',
              borderWidth: 1, borderColor: TC.border,
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: TC.border }}>
                <Text style={{ ...font.bold, fontSize: 16, color: TC.textPrimary }}>Language</Text>
                <TouchableOpacity onPress={() => setLangOpen(false)}>
                  <Ionicons name="close" size={22} color={TC.textSecondary} />
                </TouchableOpacity>
              </View>
              <FlatList
                data={LANGUAGES}
                keyExtractor={l => l.code}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: TC.surface }}
                    onPress={() => { switchLang(item.code); setLangOpen(false); }}
                  >
                    <Text style={{ ...font.regular, fontSize: 15, color: item.code === lang ? TC.primary : TC.textPrimary }}>{item.label}</Text>
                    {item.code === lang && <Ionicons name="checkmark" size={18} color={TC.primary} />}
                  </TouchableOpacity>
                )}
              />
            </TouchableOpacity>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} activeOpacity={1} onPress={() => setLangOpen(false)}>
            <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: TC.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '70%', paddingBottom: insets.bottom + 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: TC.border }}>
                <Text style={{ ...font.bold, fontSize: 16, color: TC.textPrimary }}>Language</Text>
                <TouchableOpacity onPress={() => setLangOpen(false)}>
                  <Ionicons name="close" size={22} color={TC.textSecondary} />
                </TouchableOpacity>
              </View>
              <FlatList
                data={LANGUAGES}
                keyExtractor={l => l.code}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: TC.surface }}
                    onPress={() => { switchLang(item.code); setLangOpen(false); }}
                  >
                    <Text style={{ ...font.regular, fontSize: 15, color: item.code === lang ? TC.primary : TC.textPrimary }}>{item.label}</Text>
                    {item.code === lang && <Ionicons name="checkmark" size={18} color={TC.primary} />}
                  </TouchableOpacity>
                )}
              />
            </View>
          </TouchableOpacity>
        )}
      </Modal>

      {/* === CHAT POPUP === */}
      <ChatsPopup
        visible={chatOpen}
        onClose={() => setChatOpen(false)}
        navigation={navigation}
      />

      {/* === AI ASSISTANT === */}
      <PopupModal visible={aiOpen} onClose={() => setAiOpen(false)} maxWidth={500} maxHeight="85%">
        <View style={{ flex: Platform.OS !== 'web' ? 1 : undefined, height: Platform.OS === 'web' ? 520 : undefined, backgroundColor: TC.bg }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: TC.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: TC.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="help-circle-outline" size={18} color={TC.primary} />
              </View>
              <View>
                <Text style={{ ...font.bold, fontSize: 15, color: TC.textPrimary }}>Asistent</Text>
                <Text style={{ ...font.regular, fontSize: 12, color: TC.textMuted }}>Program · Prostor · Govornici</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => setAiOpen(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: TC.surface, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={20} color={TC.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Messages */}
          <ScrollView
            style={{ flex: 1, backgroundColor: TC.bg }}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            keyboardShouldPersistTaps="handled"
          >
            {aiMessages.map((m, i) => (
              <View key={i} style={m.from === 'ai' ? {
                backgroundColor: TC.surface, borderRadius: 14, padding: 14,
                alignSelf: 'flex-start', maxWidth: '85%',
                borderWidth: 1, borderColor: TC.border,
              } : {
                backgroundColor: TC.primary, borderRadius: 14, padding: 14,
                alignSelf: 'flex-end', maxWidth: '85%',
              }}>
                <Text style={{ ...font.regular, color: m.from === 'ai' ? TC.textPrimary : TC.onPrimary, fontSize: 14, lineHeight: 20 }}>
                  {m.text}
                </Text>
              </View>
            ))}
          </ScrollView>

          {/* Input */}
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={{ flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: TC.border, backgroundColor: TC.bg }}>
              <TextInput
                style={{ ...font.regular, flex: 1, backgroundColor: TC.surface, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 11, fontSize: 15, color: TC.textPrimary, borderWidth: 1, borderColor: TC.border }}
                placeholder="Postavite pitanje..."
                placeholderTextColor={TC.textMuted}
                value={aiInput}
                onChangeText={setAiInput}
                onSubmitEditing={sendAI}
                returnKeyType="send"
                multiline={false}
              />
              <TouchableOpacity
                style={{ width: 42, height: 42, borderRadius: 8, backgroundColor: TC.primary, alignItems: 'center', justifyContent: 'center', opacity: aiInput.trim() ? 1 : 0.4 }}
                onPress={sendAI}
                disabled={!aiInput.trim()}
              >
                <Ionicons name="arrow-up" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </PopupModal>
    </View>
  );
}
