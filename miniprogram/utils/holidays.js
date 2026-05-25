const CHINA_DATA = require('../data/china-holidays');
const { getEvents } = require('./storage');
const { getRules } = require('./rules');
const { compareDateStr, isDateInRange } = require('./date');

const SUBSCRIBE_KEY = 'subscribe_china_holidays';
const SUPPORTED_YEARS = Object.keys(CHINA_DATA).map(Number).sort();

const SOURCE = 'china_official';

function isSubscribed() {
  try {
    const v = wx.getStorageSync(SUBSCRIBE_KEY);
    if (v === '' || v === undefined || v === null) return true;
    return !!v;
  } catch (e) {
    return true;
  }
}

function setSubscribed(enabled) {
  wx.setStorageSync(SUBSCRIBE_KEY, !!enabled);
}

function isOfficialEvent(ev) {
  return ev && (ev.source === SOURCE || (ev.id && String(ev.id).indexOf('cn-hol-') === 0));
}

function holidayToEvent(year, h) {
  const end = h.end || h.start;
  const cross = compareDateStr(end, h.start) > 0;
  return {
    id: `cn-hol-${year}-${h.id}`,
    name: h.name,
    type: '节假日',
    startDate: h.start,
    endDate: cross ? end : '',
    startTime: '',
    endTime: '',
    allDay: true,
    importance: '普通',
    isKey: h.id === 'cj',
    description: `国务院办公厅 ${year} 年放假安排`,
    region: '中国',
    source: SOURCE,
    tag: cross ? '【节假日】' : `【${h.name}】`
  };
}

function workdayToRule(year, w, index) {
  return {
    id: `cn-work-${year}-${index}`,
    name: w.label,
    type: 'date',
    date: w.date,
    result: 'workday',
    tag: '【补班】',
    priority: 100,
    enabled: true,
    note: `国务院 ${year} 年调休`
  };
}

function getOfficialEventsForYear(year) {
  const pack = CHINA_DATA[year];
  if (!pack) return [];
  return (pack.holidays || []).map(h => holidayToEvent(year, h));
}

function getOfficialWorkdayRulesForYear(year) {
  const pack = CHINA_DATA[year];
  if (!pack) return [];
  return (pack.workdays || []).map((w, i) => workdayToRule(year, w, i));
}

function getAllOfficialEvents() {
  if (!isSubscribed()) return [];
  return SUPPORTED_YEARS.flatMap(getOfficialEventsForYear);
}

function getAllOfficialWorkdayRules() {
  if (!isSubscribed()) return [];
  return SUPPORTED_YEARS.flatMap(getOfficialWorkdayRulesForYear);
}

function overlapsOfficialHoliday(ev, officialEvents) {
  if (ev.type !== '节假日') return false;
  return officialEvents.some(o => {
    const oEnd = o.endDate || o.startDate;
    const evEnd = ev.endDate || ev.startDate;
    return (
      isDateInRange(ev.startDate, o.startDate, oEnd) ||
      isDateInRange(o.startDate, ev.startDate, evEnd) ||
      isDateInRange(evEnd, o.startDate, oEnd)
    );
  });
}

function mergeDisplayEvents(userEvents) {
  const user = userEvents || getEvents();
  const official = getAllOfficialEvents();
  if (!official.length) return user.slice();

  const filtered = user.filter(ev => {
    if (isOfficialEvent(ev)) return false;
    if (ev.source === '示例数据' && overlapsOfficialHoliday(ev, official)) return false;
    return true;
  });

  return official.concat(filtered);
}

function mergeDisplayRules(baseRules) {
  const rules = (baseRules || getRules()).slice();
  const official = getAllOfficialWorkdayRules();
  if (!official.length) return rules;

  const withoutCn = rules.filter(r => !(r.id && String(r.id).indexOf('cn-work-') === 0));
  return official.concat(withoutCn);
}

function getSupportedYearsLabel() {
  if (SUPPORTED_YEARS.length < 2) return String(SUPPORTED_YEARS[0] || '');
  return `${SUPPORTED_YEARS[0]}–${SUPPORTED_YEARS[SUPPORTED_YEARS.length - 1]}`;
}

module.exports = {
  SUBSCRIBE_KEY,
  SUPPORTED_YEARS,
  SOURCE,
  isSubscribed,
  setSubscribed,
  isOfficialEvent,
  getAllOfficialEvents,
  mergeDisplayEvents,
  mergeDisplayRules,
  getSupportedYearsLabel
};
