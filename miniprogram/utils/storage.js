const sampleEvents = require('../data/sample-events');

const EVENTS_KEY = 'calendar_events';
const INIT_KEY = 'calendar_initialized';

function getEvents() {
  try {
    const raw = wx.getStorageSync(EVENTS_KEY);
    if (raw && raw.length) return raw;
  } catch (e) { /* ignore */ }
  return [];
}

function saveEvents(events) {
  try {
    wx.setStorageSync(EVENTS_KEY, events);
  } catch (e) {
    console.warn('[storage] saveEvents failed', e);
  }
}

function initSampleData() {
  try {
    if (wx.getStorageSync(INIT_KEY)) return;
    wx.setStorageSync(EVENTS_KEY, sampleEvents);
    wx.setStorageSync(INIT_KEY, true);
  } catch (e) {
    console.warn('[storage] initSampleData failed', e);
  }
}

function addEvent(event) {
  const events = getEvents();
  event.id = event.id || 'e' + Date.now() + Math.random().toString(36).slice(2, 6);
  events.push(event);
  saveEvents(events);
  return event;
}

function updateEvent(id, patch) {
  const events = getEvents();
  const idx = events.findIndex(e => e.id === id);
  if (idx >= 0) {
    events[idx] = { ...events[idx], ...patch };
    saveEvents(events);
    return events[idx];
  }
  return null;
}

function deleteEvent(id) {
  const events = getEvents().filter(e => e.id !== id);
  saveEvents(events);
}

function getEventById(id) {
  return getEvents().find(e => e.id === id) || null;
}

function mergeEvents(newEvents, strategy) {
  const existing = getEvents();
  let added = 0;
  let skipped = 0;
  let updated = 0;
  const failures = [];

  newEvents.forEach((ev, i) => {
    const dupKey = `${ev.name}|${ev.startDate}|${ev.endDate || ''}|${ev.type || ''}`;
    const dupIdx = existing.findIndex(e =>
      `${e.name}|${e.startDate}|${e.endDate || ''}|${e.type || ''}` === dupKey
    );

    if (dupIdx >= 0) {
      if (strategy === 'skip') {
        skipped++;
        return;
      }
      if (strategy === 'overwrite') {
        existing[dupIdx] = { ...existing[dupIdx], ...ev, id: existing[dupIdx].id };
        updated++;
        return;
      }
    }
    ev.id = 'e' + Date.now() + i + Math.random().toString(36).slice(2, 5);
    existing.push(ev);
    added++;
  });

  saveEvents(existing);
  return { added, skipped, updated, failures, total: newEvents.length };
}

module.exports = {
  getEvents,
  saveEvents,
  initSampleData,
  addEvent,
  updateEvent,
  deleteEvent,
  getEventById,
  mergeEvents
};
