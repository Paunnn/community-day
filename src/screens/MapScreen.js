import React, { useState, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { font } from '../theme';
import { useTheme } from '../context/ThemeContext';
import NavActions from '../components/NavActions';

// react-native-maps is not available on web
const MapView = Platform.OS !== 'web' ? require('react-native-maps').default : null;
const Marker  = Platform.OS !== 'web' ? require('react-native-maps').Marker  : null;

// ─── Data ────────────────────────────────────────────────────────
const CATEGORIES = {
  Venue:   { color: '#F59E0B', bg: '#2D2A1A', label: 'Venue' },
  Hrana:   { color: '#F43F5E', bg: '#2D0F18', label: 'Food' },
  Kafic:   { color: '#D97706', bg: '#2D2A1A', label: 'Café' },
  Kultura: { color: '#22C55E', bg: '#0D2A1F', label: 'Culture' },
  Hotel:   { color: '#3B82F6', bg: '#1A2340', label: 'Hotel' },
};

const POIS = [
  { id: 'v1', cat: 'Venue',   name: 'Sajam Beograd',        sub: 'Bulevar vojvode Mišića',  dist: '0m',    hours: '09:00–19:00', lat: 44.8034, lng: 20.4245 },
  { id: 'f1', cat: 'Hrana',   name: 'Restoran Tri šešira',  sub: 'Skadarska 29',             dist: '2.1km', hours: '12:00–23:00', lat: 44.8185, lng: 20.4598 },
  { id: 'f2', cat: 'Hrana',   name: 'Restoran Kalemegdan',  sub: 'Kalemegdan bb',            dist: '2.4km', hours: '11:00–24:00', lat: 44.8225, lng: 20.4492 },
  { id: 'k1', cat: 'Kafic',   name: 'Coffee Story',         sub: 'Knez Mihailova 48',        dist: '2.3km', hours: '07:30–20:00', lat: 44.8195, lng: 20.4573 },
  { id: 'k2', cat: 'Kafic',   name: 'Mikser House',         sub: 'Savamala',                 dist: '1.8km', hours: '08:00–22:00', lat: 44.8095, lng: 20.4489 },
  { id: 'c1', cat: 'Kultura', name: 'Kalemegdan Tvrđava',   sub: 'Kalemegdan bb',            dist: '2.4km', hours: 'Open daily',  lat: 44.8229, lng: 20.4489 },
  { id: 'c2', cat: 'Kultura', name: 'Narodni Muzej',        sub: 'Trg Republike 1a',         dist: '2.2km', hours: '10:00–17:00', lat: 44.8174, lng: 20.4614 },
  { id: 'c3', cat: 'Kultura', name: 'Skadarlija',           sub: 'Skadarska bb',             dist: '2.0km', hours: 'Open daily',  lat: 44.8183, lng: 20.4601 },
  { id: 'h1', cat: 'Hotel',   name: 'Hotel Moskva',         sub: 'Balkanska 1',              dist: '2.3km', hours: 'Parking incl.', lat: 44.8191, lng: 20.4607 },
  { id: 'h2', cat: 'Hotel',   name: 'Hotel Square Nine',    sub: 'Studentski trg 9',         dist: '2.2km', hours: 'Restaurant',  lat: 44.8207, lng: 20.4548 },
];

const FILTER_TABS = ['All', 'Venue', 'Food', 'Café', 'Culture', 'Hotel'];
const CAT_BY_LABEL = {
  'Food': 'Hrana', 'Café': 'Kafic', 'Culture': 'Kultura', 'Hotel': 'Hotel', 'Venue': 'Venue',
};

const REGION = {
  latitude: 44.8130,
  longitude: 20.4430,
  latitudeDelta: 0.055,
  longitudeDelta: 0.055,
};

const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#1a1d27' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f1117' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2a2d3a' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#0f1117' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3a3d4a' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0d1117' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6b7280' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative', elementType: 'labels.text.fill', stylers: [{ color: '#6b7280' }] },
];

// ─── Venue floor plan ────────────────────────────────────────────
function ZoneBox({ label, sub, main, accent, blue, C, s }) {
  let borderColor = C.border;
  let bg = C.surface;
  let textColor = C.textMuted;

  if (main)        { borderColor = C.primary; bg = C.primaryLight; textColor = C.primary; }
  else if (accent) { borderColor = C.primary + '55'; bg = C.accentLight; textColor = C.primary; }
  else if (blue)   { borderColor = C.secondary + '45'; bg = C.secondaryLight; textColor = C.secondary; }

  return (
    <View style={[s.zoneBox, { flex: 1, backgroundColor: bg, borderColor }, main && { minHeight: 58 }]}>
      <Text style={[s.zoneLabel, { color: textColor }]}>{label}</Text>
      {sub ? <Text style={s.zoneSub}>{sub}</Text> : null}
    </View>
  );
}

function VenuePlan({ C, s }) {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.venueScroll}>
      <Text style={s.venuePlanTitle}>FLOOR PLAN · SAJAM BEOGRAD</Text>
      <View style={s.planGrid}>
        <View style={s.planRow}>
          <ZoneBox label="LEGAL ZONE" sub="Zona L" accent C={C} s={s} />
          <ZoneBox label="HALL A" C={C} s={s} />
          <ZoneBox label="HALL B" C={C} s={s} />
        </View>
        <View style={s.planRow}>
          <ZoneBox label="FOYER" sub="Networking" blue C={C} s={s} />
        </View>
        <View style={s.planRow}>
          <ZoneBox label="MAIN STAGE" sub="Main Hall · Ground floor" main C={C} s={s} />
        </View>
        <View style={s.planRow}>
          <ZoneBox label="CAFÉ" C={C} s={s} />
          <ZoneBox label="INFO" C={C} s={s} />
          <ZoneBox label="REGISTRATION" C={C} s={s} />
        </View>
      </View>
      <View style={s.entranceBar}>
        <View style={s.entranceLine} />
        <Text style={s.entranceLabel}>▼  ENTRANCE  ·  Bulevar vojvode Mišića</Text>
        <View style={s.entranceLine} />
      </View>

      {/* Zone legend */}
      <View style={s.legend}>
        {[
          { color: C.primary, label: 'Main Stage / Legal Zone' },
          { color: C.secondary, label: 'Networking / Foyer' },
          { color: C.textMuted, label: 'Breakout Rooms' },
          { color: C.green, label: 'Services' },
        ].map(item => (
          <View key={item.label} style={s.legendRow}>
            <View style={[s.legendDot, { backgroundColor: item.color }]} />
            <Text style={s.legendLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// ─── Main component ───────────────────────────────────────────────
export default function MapScreen({ navigation }) {
  const { TC: C } = useTheme();
  const s = useMemo(() => makeStyles(C), [C]);
  const [selectedId, setSelectedId] = useState('v1');
  const [filterTab, setFilterTab] = useState('All');
  const [mapTab, setMapTab] = useState('map'); // 'map' | 'plan'
  const mapRef = useRef(null);

  const selectedPoi = POIS.find(p => p.id === selectedId);
  const selectedCat = selectedPoi ? CATEGORIES[selectedPoi.cat] : null;

  const filteredPois = filterTab === 'All'
    ? POIS
    : POIS.filter(p => CATEGORIES[p.cat]?.label === filterTab);

  function focusPoi(poi) {
    setSelectedId(poi.id);
    mapRef.current?.animateToRegion(
      { latitude: poi.lat, longitude: poi.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 },
      350,
    );
  }

  return (
    <SafeAreaView style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={s.menuBtn} activeOpacity={0.7}>
          <Ionicons name="menu" size={24} color={C.textPrimary} />
        </TouchableOpacity>
        <View style={s.tabSwitch}>
          <TouchableOpacity
            style={[s.tabSwitchBtn, mapTab === 'map' && s.tabSwitchBtnOn]}
            onPress={() => setMapTab('map')}
          >
            <Text style={[s.tabSwitchText, mapTab === 'map' && s.tabSwitchTextOn]}>City</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.tabSwitchBtn, mapTab === 'plan' && s.tabSwitchBtnOn]}
            onPress={() => setMapTab('plan')}
          >
            <Text style={[s.tabSwitchText, mapTab === 'plan' && s.tabSwitchTextOn]}>Venue</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1 }} />
        <NavActions navigation={navigation} />
      </View>

      {mapTab === 'plan' ? (
        <VenuePlan C={C} s={s} />
      ) : (
        <>
          {/* Real map */}
          <View style={s.mapWrap}>
            {Platform.OS === 'web' ? (
              <View style={[s.map, { alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface }]}>
                <Ionicons name="map-outline" size={32} color={C.textMuted} />
                <Text style={{ ...font.regular, color: C.textMuted, fontSize: 13, marginTop: 8 }}>
                  Interactive map available on mobile
                </Text>
                <Text style={{ ...font.mono, color: C.textMuted, fontSize: 11, marginTop: 4 }}>
                  Belgrade · 44.8176°N  20.4569°E
                </Text>
              </View>
            ) : (
            <MapView
              ref={mapRef}
              style={s.map}
              initialRegion={REGION}
              customMapStyle={Platform.OS === 'android' ? DARK_MAP_STYLE : undefined}
              showsUserLocation
              showsCompass={false}
              showsPointsOfInterest={false}
              showsBuildings={false}
            >
              {POIS.map(poi => {
                const cat = CATEGORIES[poi.cat];
                const isSelected = poi.id === selectedId;
                return (
                  <Marker
                    key={poi.id}
                    coordinate={{ latitude: poi.lat, longitude: poi.lng }}
                    onPress={() => setSelectedId(poi.id)}
                    anchor={{ x: 0.5, y: 0.5 }}
                  >
                    <View style={[
                      s.dot,
                      { backgroundColor: cat.color },
                      isSelected && s.dotSelected,
                    ]} />
                  </Marker>
                );
              })}
            </MapView>
            )}
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Selected POI card */}
            {selectedPoi && selectedCat && (
              <View style={[s.detailCard, { borderLeftColor: selectedCat.color }]}>
                <View style={[s.detailColorBar, { backgroundColor: selectedCat.color + '20' }]}>
                  <Text style={[s.detailCatLabel, { color: selectedCat.color }]}>{selectedCat.label}</Text>
                </View>
                <View style={s.detailBody}>
                  <Text style={s.detailName}>{selectedPoi.name}</Text>
                  <Text style={s.detailAddr}>{selectedPoi.sub}</Text>
                </View>
                <View style={s.detailRight}>
                  <Text style={[s.detailDist, { color: selectedCat.color }]}>{selectedPoi.dist}</Text>
                  <Text style={s.detailHours}>{selectedPoi.hours}</Text>
                </View>
              </View>
            )}

            {/* Filter chips */}
            <View style={s.filterBox}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterScroll}>
                {FILTER_TABS.map(tab => {
                  const isOn = filterTab === tab;
                  const catKey = CAT_BY_LABEL[tab];
                  const cat = catKey ? CATEGORIES[catKey] : null;
                  return (
                    <TouchableOpacity
                      key={tab}
                      style={[
                        s.filterChip,
                        isOn && tab === 'All' && { backgroundColor: C.primary, borderColor: C.primary },
                        isOn && cat && { backgroundColor: cat.bg, borderColor: cat.color },
                      ]}
                      onPress={() => setFilterTab(tab)}
                      activeOpacity={0.8}
                    >
                      {isOn && cat && <View style={[s.catDot, { backgroundColor: cat.color }]} />}
                      <Text style={[
                        s.filterChipText,
                        isOn && tab === 'All' && { color: C.onPrimary },
                        isOn && cat && { color: cat.color },
                      ]}>
                        {tab}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* POI list */}
            <View style={s.poiList}>
              {filteredPois.map(poi => {
                const cat = CATEGORIES[poi.cat];
                const isSelected = poi.id === selectedId;
                return (
                  <TouchableOpacity
                    key={poi.id}
                    style={[s.poiRow, isSelected && { borderLeftColor: cat.color, borderLeftWidth: 3 }]}
                    onPress={() => focusPoi(poi)}
                    activeOpacity={0.8}
                  >
                    <View style={[s.poiColorBox, { backgroundColor: cat.bg }]}>
                      <View style={[s.poiDotInner, { backgroundColor: cat.color }]} />
                    </View>
                    <View style={s.poiBody}>
                      <Text style={s.poiName}>{poi.name}</Text>
                      <Text style={s.poiSub}>{poi.sub}</Text>
                    </View>
                    <View style={s.poiRight}>
                      <Text style={[s.poiDist, { color: cat.color }]}>{poi.dist}</Text>
                      <Text style={s.poiHours}>{poi.hours}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
              <View style={{ height: 40 }} />
            </View>
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

function makeStyles(C) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },

    header: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingHorizontal: 20, paddingTop: 14, paddingBottom: 10,
    },
    menuBtn: { padding: 4 },
    headerTitle: { ...font.heavy, fontSize: 26, color: C.textPrimary, letterSpacing: -0.3, lineHeight: 34 },

    // City/Venue tab switch
    tabSwitch: {
      flexDirection: 'row', backgroundColor: C.surface,
      borderRadius: 8, borderWidth: 1, borderColor: C.border, padding: 3, gap: 2,
    },
    tabSwitchBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6 },
    tabSwitchBtnOn: { backgroundColor: C.primary },
    tabSwitchText: { ...font.medium, fontSize: 13, color: C.textMuted },
    tabSwitchTextOn: { color: C.onPrimary },

    // Map
    mapWrap: { height: 280, borderBottomWidth: 1, borderBottomColor: C.border, overflow: 'hidden' },
    map: { flex: 1 },

    // Minimal dot markers
    dot: {
      width: 12, height: 12, borderRadius: 6,
      borderWidth: 2, borderColor: '#fff',
      shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
      elevation: 3,
    },
    dotSelected: {
      width: 18, height: 18, borderRadius: 9,
      borderWidth: 3, borderColor: '#fff',
    },

    // Detail card
    detailCard: {
      flexDirection: 'row', alignItems: 'center', gap: 0,
      marginHorizontal: 16, marginTop: 12,
      backgroundColor: C.surface, borderRadius: 10,
      borderLeftWidth: 3, borderWidth: 1, borderColor: C.border,
      overflow: 'hidden',
    },
    detailColorBar: { width: 52, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
    detailCatLabel: { ...font.mono, fontSize: 9, letterSpacing: 0.5, textAlign: 'center' },
    detailBody: { flex: 1, paddingVertical: 14, paddingLeft: 12 },
    detailName: { ...font.bold, fontSize: 14, color: C.textPrimary },
    detailAddr: { ...font.regular, fontSize: 12, color: C.textSecondary, marginTop: 2 },
    detailRight: { alignItems: 'flex-end', gap: 3, paddingRight: 14, paddingVertical: 14 },
    detailDist: { ...font.mono, fontSize: 13 },
    detailHours: { ...font.mono, fontSize: 11, color: C.textMuted },

    // Filter chips
    filterBox: { backgroundColor: C.surface, paddingVertical: 10, marginTop: 12 },
    filterScroll: { paddingHorizontal: 16, gap: 8 },
    filterChip: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      paddingHorizontal: 12, paddingVertical: 6,
      borderRadius: 8, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg,
    },
    catDot: { width: 6, height: 6, borderRadius: 3 },
    filterChipText: { ...font.mono, fontSize: 11, color: C.textSecondary },

    // POI list
    poiList: { paddingHorizontal: 16, paddingTop: 8 },
    poiRow: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 13, paddingHorizontal: 12,
      borderBottomWidth: 1, borderBottomColor: C.border,
      borderLeftWidth: 0, borderLeftColor: 'transparent',
    },
    poiColorBox: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    poiDotInner: { width: 10, height: 10, borderRadius: 5 },
    poiBody: { flex: 1 },
    poiName: { ...font.bold, fontSize: 14, color: C.textPrimary },
    poiSub: { ...font.regular, fontSize: 12, color: C.textSecondary, marginTop: 1 },
    poiRight: { alignItems: 'flex-end', gap: 3 },
    poiDist: { ...font.mono, fontSize: 13 },
    poiHours: { ...font.mono, fontSize: 11, color: C.textMuted },

    // Venue floor plan
    venueScroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
    venuePlanTitle: { ...font.mono, fontSize: 10, color: C.textMuted, letterSpacing: 0.8, marginBottom: 12 },
    planGrid: { gap: 4, backgroundColor: C.bg, borderRadius: 8, borderWidth: 1, borderColor: C.border, padding: 8 },
    planRow: { flexDirection: 'row', gap: 4 },
    zoneBox: { borderWidth: 1, borderRadius: 4, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', minHeight: 42 },
    zoneLabel: { ...font.mono, fontSize: 9, letterSpacing: 0.5, textAlign: 'center' },
    zoneSub: { ...font.regular, fontSize: 9, color: C.textMuted, marginTop: 2, textAlign: 'center' },
    entranceBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingHorizontal: 8 },
    entranceLine: { flex: 1, height: 1, backgroundColor: C.border },
    entranceLabel: { ...font.mono, fontSize: 10, color: C.textMuted, letterSpacing: 0.4 },

    // Legend
    legend: { marginTop: 20, gap: 10 },
    legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendLabel: { ...font.regular, fontSize: 13, color: C.textSecondary },
  });
}
