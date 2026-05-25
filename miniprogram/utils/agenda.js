const { parseDate, dateToStr, addDays, getWeekdayLabel, compareDateStr, addDaysToStr } = require('./date');
const { getEventsForDate, formatEventDateRange, isCrossDayEvent } = require('./events');
const { resolveEventColor } = require('./event-color');

function getDayLabel(dateStr, todayStr) {
  const tomorrow = addDaysToStr(todayStr, 1);
  if (dateStr === todayStr) return '今天';
  if (dateStr === tomorrow) return '明天';
  const d = parseDate(dateStr);
  if (!d) return dateStr;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${getWeekdayLabel(d)}`;
}

function sortEventsByTime(events) {
  return events.slice().sort((a, b) => {
    const aAll = a.allDay || !a.startTime;
    const bAll = b.allDay || !b.startTime;
    if (aAll !== bAll) return aAll ? -1 : 1;
    const ta = a.startTime || '99:99';
    const tb = b.startTime || '99:99';
    if (ta !== tb) return ta.localeCompare(tb);
    return (a.name || '').localeCompare(b.name || '');
  });
}

/**
 * 生成从今天起 dayCount 天内有事件的日程分组
 */
function buildAgendaGroups(allEvents, todayStr, dayCount = 30) {
  const today = parseDate(todayStr);
  if (!today) return { groups: [], totalEvents: 0 };

  const groups = [];
  let totalEvents = 0;
  const seen = new Set();

  for (let i = 0; i < dayCount; i++) {
    const d = addDays(today, i);
    const dateStr = dateToStr(d);
    const raw = getEventsForDate(dateStr, allEvents);
    if (!raw.length) continue;

    const events = sortEventsByTime(raw).map(ev => {
      const key = `${ev.id}|${dateStr}`;
      if (!seen.has(key)) {
        seen.add(key);
        totalEvents++;
      }
      const { hex: colorHex, textColor, filled } = resolveEventColor(ev);
      return {
        ...ev,
        dayLabel: getDayLabel(dateStr, todayStr),
        dateStr,
        timeText: ev.allDay || !ev.startTime ? '全天' : ev.startTime,
        dateRange: formatEventDateRange(ev),
        isCross: isCrossDayEvent(ev),
        isKeyBadge: !!(ev.isKey || ev.importance === '重点'),
        colorHex,
        textColor,
        filled
      };
    });

    groups.push({
      dateStr,
      dayLabel: getDayLabel(dateStr, todayStr),
      weekday: getWeekdayLabel(d),
      isToday: dateStr === todayStr,
      events
    });
  }

  return { groups, totalEvents, rangeEnd: addDaysToStr(todayStr, dayCount - 1) };
}

module.exports = {
  buildAgendaGroups,
  getDayLabel
};
