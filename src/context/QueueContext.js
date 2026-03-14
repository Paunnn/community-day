import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const QueueContext = createContext(null);

export function QueueProvider({ children }) {
  const [queues, setQueues] = useState({});

  useEffect(() => {
    AsyncStorage.getItem('queues').then(raw => {
      if (raw) setQueues(JSON.parse(raw));
    });
  }, []);

  async function save(q) {
    setQueues(q);
    await AsyncStorage.setItem('queues', JSON.stringify(q));
  }

  function getQueue(advisorId) {
    return queues[advisorId] || [];
  }

  function getPosition(advisorId, userId) {
    const q = getQueue(advisorId);
    return q.findIndex(e => e.userId === userId);
  }

  async function joinQueue(advisorId, user) {
    const q = { ...queues };
    if (!q[advisorId]) q[advisorId] = [];
    if (q[advisorId].find(e => e.userId === user.id)) return;
    q[advisorId] = [...q[advisorId], {
      userId: user.id,
      name: user.name,
      company: user.company,
      avatar: user.avatar,
      color: user.color,
      joinedAt: Date.now(),
      ticketNumber: (q[advisorId].length || 0) + 1,
    }];
    await save(q);
  }

  async function leaveQueue(advisorId, userId) {
    const q = { ...queues };
    if (!q[advisorId]) return;
    q[advisorId] = q[advisorId].filter(e => e.userId !== userId);
    await save(q);
  }

  async function callNext(advisorId) {
    const q = { ...queues };
    if (!q[advisorId] || q[advisorId].length === 0) return;
    q[advisorId] = q[advisorId].slice(1);
    await save(q);
  }

  return (
    <QueueContext.Provider value={{ queues, getQueue, getPosition, joinQueue, leaveQueue, callNext }}>
      {children}
    </QueueContext.Provider>
  );
}

export const useQueue = () => useContext(QueueContext);
