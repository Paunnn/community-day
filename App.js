import { enableScreens } from 'react-native-screens';
enableScreens();

import React, { useEffect } from 'react';
import { Platform, View, Text, TouchableOpacity, StyleSheet, useWindowDimensions, Image } from 'react-native';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
import { NavigationContainer, DrawerActions } from '@react-navigation/native';
import { createDrawerNavigator, DrawerContentScrollView } from '@react-navigation/drawer';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';

import { Syne_700Bold } from '@expo-google-fonts/syne';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { DMMono_400Regular } from '@expo-google-fonts/dm-mono';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { QueueProvider } from './src/context/QueueContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { I18nProvider, useI18n } from './src/context/i18nContext';
import { font } from './src/theme';

import LoginScreen      from './src/screens/LoginScreen';
import HomeScreen       from './src/screens/HomeScreen';
import ScheduleScreen   from './src/screens/ScheduleScreen';
import QAScreen         from './src/screens/QAScreen';
import MapScreen        from './src/screens/MapScreen';
import LegalScreen      from './src/screens/LegalScreen';
import NetworkingScreen from './src/screens/NetworkingScreen';
import SettingsScreen   from './src/screens/SettingsScreen';
import ChatScreen       from './src/screens/ChatScreen';
import AdminScreen      from './src/screens/AdminScreen';
import GameScreen       from './src/screens/GameScreen';

const Drawer = createDrawerNavigator();
const Stack  = createNativeStackNavigator();

const SCREENS = [
  { name: 'Pocetna',   labelKey: 'nav_home',      icon: 'home',      component: HomeScreen },
  { name: 'Program',   labelKey: 'nav_program',   icon: 'calendar',  component: ScheduleScreen },
  { name: 'QA',        labelKey: 'nav_qa',        icon: 'chatbubble',component: QAScreen },
  { name: 'Mapa',      labelKey: 'nav_map',       icon: 'map',       component: MapScreen },
  { name: 'Pravnici',  labelKey: 'nav_legal',     icon: 'briefcase', component: LegalScreen },
  { name: 'Ucesnici',  labelKey: 'nav_attendees', icon: 'people',    component: NetworkingScreen },
  { name: 'Igrica',   labelKey: 'nav_game',      icon: 'game-controller', component: GameScreen },
];

function DrawerContent({ navigation, state }) {
  const { TC } = useTheme();
  const { user } = useAuth();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const activeIndex = state?.index ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: TC.bg, paddingTop: insets.top }}>
      {/* App header */}
      <View style={[ds.drawerHeader, { borderBottomColor: TC.border }]}>
        <View style={ds.drawerLogoWrap}>
          <Image
            source={require('./assets/fs_logo.png')}
            style={{ width: 90, height: 56 }}
            resizeMode="contain"
          />
        </View>
        <View>
          <Text style={[ds.drawerTitle, { color: TC.textPrimary }]}>Community Day</Text>
          <Text style={[ds.drawerSub, { color: TC.textMuted }]}>14. mart 2026.</Text>
        </View>
      </View>

      {/* Nav items */}
      <DrawerContentScrollView
        scrollEnabled={false}
        contentContainerStyle={{ paddingTop: 8 }}
      >
        {SCREENS.map((screen, i) => {
          const focused = activeIndex === i;
          return (
            <TouchableOpacity
              key={screen.name}
              style={[
                ds.drawerItem,
                focused && { backgroundColor: TC.primaryLight },
              ]}
              onPress={() => navigation.navigate(screen.name)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={focused ? screen.icon : `${screen.icon}-outline`}
                size={20}
                color={focused ? TC.primary : TC.textSecondary}
              />
              <Text style={[
                ds.drawerLabel,
                { color: focused ? TC.primary : TC.textSecondary },
                focused && { ...font.semibold },
              ]}>
                {t(screen.labelKey)}
              </Text>
              {focused && <View style={[ds.drawerActiveBar, { backgroundColor: TC.primary }]} />}
            </TouchableOpacity>
          );
        })}
      </DrawerContentScrollView>

      {/* Bottom actions - only Settings */}
      <View style={[ds.drawerFooter, { borderTopColor: TC.border, paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={ds.drawerItem}
          onPress={() => navigation.navigate('Settings')}
          activeOpacity={0.7}
        >
          <Ionicons name="settings-outline" size={20} color={TC.textSecondary} />
          <Text style={[ds.drawerLabel, { color: TC.textSecondary }]}>{t('nav_settings')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function HamburgerButton({ navigation, color }) {
  return (
    <TouchableOpacity
      style={ds.hamburger}
      onPress={() => navigation.dispatch(DrawerActions.toggleDrawer())}
      activeOpacity={0.7}
    >
      <Ionicons name="menu" size={24} color={color} />
    </TouchableOpacity>
  );
}

function DrawerNavigator() {
  const { TC } = useTheme();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 768;

  return (
    <Drawer.Navigator
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={({ navigation }) => ({
        headerShown: false,
        drawerType: isWideWeb ? 'permanent' : 'slide',
        drawerStyle: {
          backgroundColor: TC.bg,
          width: isWideWeb ? 260 : 280,
          borderRightWidth: 1,
          borderRightColor: TC.border,
        },
        overlayColor: 'rgba(0,0,0,0.5)',
        swipeEdgeWidth: 60,
      })}
    >
      {SCREENS.map(s => (
        <Drawer.Screen
          key={s.name}
          name={s.name}
          component={s.component}
          options={{ title: s.name }}
        />
      ))}
    </Drawer.Navigator>
  );
}

function ThemedNav() {
  const { TC, isDark } = useTheme();
  const { user, loading } = useAuth();
  if (loading) return null;

  return (
    <NavigationContainer theme={{
        dark: isDark,
        colors: { background: TC.bg, card: TC.surface, text: TC.textPrimary, border: TC.border, notification: TC.primary, primary: TC.primary },
        fonts: {
          regular: { fontFamily: 'DMSans_400Regular', fontWeight: '400' },
          medium:  { fontFamily: 'DMSans_500Medium',  fontWeight: '500' },
          bold:    { fontFamily: 'DMSans_700Bold',    fontWeight: '700' },
          heavy:   { fontFamily: 'Syne_700Bold',      fontWeight: '700' },
        },
      }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {user ? (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Main" component={DrawerNavigator} />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="Chat"
            component={ChatScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Admin"
            component={AdminScreen}
            options={{ presentation: 'modal', headerShown: false }}
          />
        </Stack.Navigator>
      ) : (
        <LoginScreen />
      )}
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Syne_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMMono_400Regular,
  });

  useEffect(() => {
    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync('default', {
        name: 'Community Day',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#7C3AED',
      });
    }
  }, []);

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: '#0F1117' }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <I18nProvider>
            <QueueProvider>
              <ThemedNav />
            </QueueProvider>
          </I18nProvider>
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const ds = StyleSheet.create({
  drawerHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 20, paddingVertical: 20,
    borderBottomWidth: 1,
  },
  drawerLogoWrap: {
    backgroundColor: '#FFFFFF', borderRadius: 8,
    paddingHorizontal: 6, paddingVertical: 4,
  },
  drawerTitle: { ...font.bold, fontSize: 15 },
  drawerSub: { ...font.regular, fontSize: 12, marginTop: 1 },
  drawerItem: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: 20, paddingVertical: 13,
    borderRadius: 0, position: 'relative',
  },
  drawerLabel: { ...font.medium, fontSize: 15 },
  drawerActiveBar: {
    position: 'absolute', right: 0, top: '20%', bottom: '20%',
    width: 3, borderTopLeftRadius: 2, borderBottomLeftRadius: 2,
  },
  drawerFooter: { borderTopWidth: 1 },
  hamburger: { marginLeft: 16, padding: 4 },
});
