const { compareDateStr, isDateInRange, parseDate } = require('./date');
const { applyRulesToDate } = require('./rules');
const { buildConflictHint } = require('./conflict');

function isCrossDayEvent(ev) {
  const end = ev.endDate || ev.startDate;
  return end && compareDateStr(end, ev.startDate) > 0;
}

function getEventsForDate(dateStr, allEvents) {
  return (allEvents || []).filter(ev => isDateInRange(dateStr, ev.startDate, ev.endDate || ev.startDate));
}

function getSingleDayEvents(dateStr, allEvents) {
  return getEventsForDate(dateStr, allEvents).filter(ev => !isCrossDayEvent(ev));
}

function getCrossDayEventsForMonth(year, month, allEvents) {
  const monthStart = `${year}-${month < 10 ? '0' + month : month}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${year}-${month < 10 ? '0' + month : month}-${lastDay < 10 ? '0' + lastDay : lastDay}`;

  return (allEvents || []).filter(ev => {
    if (!isCrossDayEvent(ev)) return false;
    const end = ev.endDate;
    return compareDateStr(ev.startDate, monthEnd) <= 0 && compareDateStr(end, monthStart) >= 0;
  });
}

function getKeyEvents(allEvents, year, month) {
  const pad = n => (n < 10 ? '0' + n : '' + n);
  const monthStart = `${year}-${pad(month)}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${year}-${pad(month)}-${pad(lastDay)}`;

  return (allEvents || [])
    .filter(ev => ev.isKey || ev.importance === '重点')
    .filter(ev => {
      const end = ev.endDate || ev.startDate;
      return compareDateStr(ev.startDate, monthEnd) <= 0 &&
        compareDateStr(end, monthStart) >= 0;
    })
    .sort((a, b) => compareDateStr(a.startDate, b.startDate));
}

function formatEventDateRange(ev) {
  if (!ev.endDate || ev.endDate === ev.startDate) return ev.startDate;
  return `${ev.startDate} 至 ${ev.endDate}`;
}

function buildDayDetail(dateStr, allEvents, rules) {
  const date = parseDate(dateStr);
  const dayEvents = getEventsForDate(dateStr, allEvents);
  const crossDay = dayEvents.filter(isCrossDayEvent);
  const singleDay = dayEvents.filter(ev => !isCrossDayEvent(ev));
  const keyOnDay = dayEvents.filter(ev => ev.isKey || ev.importance === '重点');
  const ruleStatus = applyRulesToDate(dateStr, rules);

  const tags = [...(ruleStatus.tags || [])];
  dayEvents.forEach(ev => {
    if (ev.tag && !tags.includes(ev.tag)) tags.push(ev.tag);
    if (ev.type === '节假日' && !tags.some(t => t.includes('节假日'))) {
      tags.push('【节假日】');
    }
    if (ev.type === '休市安排' && !tags.some(t => t.includes('休市'))) {
      tags.push('【休市】');
    }
  });

  return {
    dateStr,
    weekday: date ? ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][date.getDay()] : '',
    isWorkday: ruleStatus.isWorkday,
    isRest: ruleStatus.isRest,
    isHoliday: ruleStatus.isHoliday || dayEvents.some(e => e.type === '节假日'),
    isMarketClosed: ruleStatus.isMarketClosed || dayEvents.some(e => e.type === '休市安排'),
    tags,
    conflictHint: buildConflictHint(dayEvents),
    events: dayEvents,
    singleDay,
    crossDay,
    keyEvents: keyOnDay
  };
}

function monthHasEvents(year, month, allEvents) {
  const pad = n => (n < 10 ? '0' + n : '' + n);
  const monthStart = `${year}-${pad(month)}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${year}-${pad(month)}-${pad(lastDay)}`;

  return (allEvents || []).some(ev => {
    const end = ev.endDate || ev.startDate;
    return compareDateStr(ev.startDate, monthEnd) <= 0 &&
      compareDateStr(end, monthStart) >= 0;
  });
}

function getEventDisplayText(ev) {
  if (ev.tag) return ev.tag;
  let text = ev.name;
  if (ev.startTime && !ev.allDay) text = `${ev.startTime} ${text}`;
  return text;
}

module.exports = {
  isCrossDayEvent,
  getEventsForDate,
  getSingleDayEvents,
  getCrossDayEventsForMonth,
  getKeyEvents,
  formatEventDateRange,
  buildDayDetail,
  getEventDisplayText,
  monthHasEvents
};
