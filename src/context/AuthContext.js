import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEMO_USERS, attendees } from '../data/mockData';

const AuthContext = createContext(null);

// In-memory password store (simulates backend)
const passwordStore = {};
Object.entries(DEMO_USERS).forEach(([email, u]) => { passwordStore[email] = u.password; });

function bytesToBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}
function base64ToBytes(base64) {
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passkeyEnabled, setPasskeyEnabled] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('session').then(async raw => {
      if (raw) {
        const u = JSON.parse(raw);
        setUser(u);
        const pk = await AsyncStorage.getItem(`passkey_enabled_${u.id}`);
        setPasskeyEnabled(pk === 'true');
      }
      setLoading(false);
    });
  }, []);

  async function login(email, password) {
    const normalizedEmail = email.toLowerCase().trim();
    const found = DEMO_USERS[normalizedEmail];
    const storedPwd = passwordStore[normalizedEmail];
    const pwd = storedPwd ?? found?.password;
    if (!found || pwd !== password) throw new Error('Pogrešan email ili lozinka.');
    // Use attendee ID as canonical user ID so chat keys match across users
    const matchingAttendee = attendees.find(a => a.name === found.name);
    const userId = matchingAttendee ? matchingAttendee.id : normalizedEmail;
    const { password: _, ...u } = { ...found, id: userId, email: normalizedEmail };
    await AsyncStorage.setItem('session', JSON.stringify(u));
    // Record check-in
    const checkinData = {
      userId, name: u.name, company: u.company || '',
      role: u.role || '', avatar: u.avatar, color: u.color,
      email: normalizedEmail, ts: Date.now(),
    };
    await AsyncStorage.setItem(`checkin_${userId}`, JSON.stringify(checkinData));
    const pk = await AsyncStorage.getItem(`passkey_enabled_${userId}`);
    setPasskeyEnabled(pk === 'true');
    setUser(u);
  }

  async function loginPasskey() {
    // Helper: resolve saved user — session first, then passkey_session (survives logout)
    async function getSavedUser() {
      const raw = await AsyncStorage.getItem('session');
      if (raw) return JSON.parse(raw);
      const pkRaw = await AsyncStorage.getItem('passkey_session');
      if (pkRaw) return JSON.parse(pkRaw);
      throw new Error('Nema sačuvanog naloga. Prijavite se emailom prvi put.');
    }

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.PublicKeyCredential) {
        throw new Error('Passkey nije podržan u ovom pregledaču.');
      }
      const savedUser = await getSavedUser();
      const pkEnabled = await AsyncStorage.getItem(`passkey_enabled_${savedUser.id}`);
      if (pkEnabled !== 'true') throw new Error('Passkey nije aktiviran. Prijavite se emailom i aktivirajte u podešavanjima.');
      const credId = await AsyncStorage.getItem(`passkey_cred_${savedUser.id}`);
      if (!credId) throw new Error('Passkey nije registrovan. Aktivirajte ga u podešavanjima.');
      try {
        const credential = await navigator.credentials.get({
          publicKey: {
            challenge: new Uint8Array(32).fill(1),
            rpId: window.location.hostname,
            allowCredentials: [{ type: 'public-key', id: base64ToBytes(credId) }],
            userVerification: 'required',
            timeout: 60000,
          }
        });
        if (credential) {
          await AsyncStorage.setItem('session', JSON.stringify(savedUser));
          setUser(savedUser);
        }
      } catch (e) {
        throw new Error('Passkey autentifikacija otkazana ili odbijena.');
      }
      return;
    }
    // Native (Face ID / Touch ID)
    const LA = require('expo-local-authentication');
    const ok = await LA.hasHardwareAsync();
    const enrolled = await LA.isEnrolledAsync();
    if (!ok || !enrolled) throw new Error('Face ID / Touch ID nije dostupan.');
    const res = await LA.authenticateAsync({ promptMessage: 'Prijavite se pomoću Face ID' });
    if (!res.success) throw new Error('Autentifikacija otkazana.');
    const savedUser = await getSavedUser();
    await AsyncStorage.setItem('session', JSON.stringify(savedUser));
    setUser(savedUser);
  }

  async function enablePasskey() {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.PublicKeyCredential) {
        throw new Error('Passkey nije podržan u ovom pregledaču.');
      }
      if (!user) throw new Error('Morate biti prijavljeni.');
      try {
        const credential = await navigator.credentials.create({
          publicKey: {
            challenge: new Uint8Array(32).fill(1),
            rp: { name: 'Community Day', id: window.location.hostname },
            user: {
              id: new TextEncoder().encode(user.id),
              name: user.email || user.id,
              displayName: user.name,
            },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
            authenticatorSelection: { userVerification: 'required' },
            timeout: 60000,
          }
        });
        if (credential) {
          const credId = bytesToBase64(new Uint8Array(credential.rawId));
          await AsyncStorage.setItem(`passkey_cred_${user.id}`, credId);
          await AsyncStorage.setItem(`passkey_enabled_${user.id}`, 'true');
          await AsyncStorage.setItem('passkey_last_uid', user.id);
          await AsyncStorage.setItem('passkey_session', JSON.stringify(user));
          setPasskeyEnabled(true);
        }
      } catch (e) {
        throw new Error('Registracija passkey-a otkazana.');
      }
      return;
    }
    // Native
    const LA = require('expo-local-authentication');
    const ok = await LA.hasHardwareAsync();
    const enrolled = await LA.isEnrolledAsync();
    if (!ok || !enrolled) throw new Error('Face ID / Touch ID nije dostupan na ovom uređaju.');
    const res = await LA.authenticateAsync({ promptMessage: 'Potvrdite aktivaciju Face ID prijave' });
    if (!res.success) throw new Error('Potvrda otkazana.');
    await AsyncStorage.setItem(`passkey_enabled_${user.id}`, 'true');
    await AsyncStorage.setItem('passkey_last_uid', user.id);
    await AsyncStorage.setItem('passkey_session', JSON.stringify(user));
    setPasskeyEnabled(true);
  }

  async function disablePasskey() {
    if (user) {
      await AsyncStorage.removeItem(`passkey_enabled_${user.id}`);
      await AsyncStorage.removeItem(`passkey_cred_${user.id}`);
    }
    await AsyncStorage.removeItem('passkey_enabled');
    await AsyncStorage.removeItem('passkey_last_uid');
    await AsyncStorage.removeItem('passkey_session');
    setPasskeyEnabled(false);
  }

  async function changePassword(currentPwd, newPwd) {
    const email = user?.email;
    const storedPwd = passwordStore[email];
    if (storedPwd !== currentPwd) throw new Error('Trenutna lozinka nije ispravna.');
    if (newPwd.length < 4) throw new Error('Nova lozinka mora imati najmanje 4 znaka.');
    passwordStore[email] = newPwd;
    await AsyncStorage.setItem(`pwd_${email}`, newPwd);
  }

  async function logout() {
    await AsyncStorage.removeItem('session');
    setUser(null);
    setPasskeyEnabled(false);
  }

  return (
    <AuthContext.Provider value={{
      user, loading, passkeyEnabled,
      login, loginPasskey, logout,
      enablePasskey, disablePasskey, changePassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
