/**
 * 同一天内非全天事件的时间重叠弱提示
 */
const DEFAULT_DURATION_MIN = 60;

function timeToMinutes(timeStr) {
  if (!timeStr) return null;
  const parts = timeStr.split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0])) return null;
  return parts[0] * 60 + (parts[1] || 0);
}

function getEventTimeRange(ev) {
  if (ev.allDay || !ev.startTime) return null;
  const start = timeToMinutes(ev.startTime);
  if (start == null) return null;
  let end = timeToMinutes(ev.endTime);
  if (end == null || end <= start) end = start + DEFAULT_DURATION_MIN;
  return { start, end, ev };
}

function rangesOverlap(a, b) {
  return a.start < b.end && b.start < a.end;
}

function findTimeConflicts(dayEvents) {
  const ranges = (dayEvents || [])
    .map(getEventTimeRange)
    .filter(Boolean);

  const pairs = [];
  for (let i = 0; i < ranges.length; i++) {
    for (let j = i + 1; j < ranges.length; j++) {
      if (rangesOverlap(ranges[i], ranges[j])) {
        pairs.push({
          a: ranges[i].ev,
          b: ranges[j].ev
        });
      }
    }
  }
  return pairs;
}

function buildConflictHint(dayEvents) {
  const pairs = findTimeConflicts(dayEvents);
  if (!pairs.length) return '';

  const parts = pairs.map(
    ({ a, b }) => `「${a.name}」与「${b.name}」`
  );
  const unique = [...new Set(parts)];
  return `时间可能冲突：${unique.join('、')}（请核对安排）`;
}

module.exports = {
  findTimeConflicts,
  buildConflictHint
};
