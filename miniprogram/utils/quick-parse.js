const { dateToStr, addDays, pad } = require('./date');

const DAY_WORDS = [
  { re: /大后天/, offset: 3 },
  { re: /后天/, offset: 2 },
  { re: /明天|明日/, offset: 1 },
  { re: /今天|今日/, offset: 0 }
];

function parseQuickText(text, baseDate) {
  let s = (text || '').trim();
  if (!s) return { ok: false, error: '请输入一句话' };

  const base = baseDate instanceof Date ? baseDate : new Date();
  let dayOffset = 0;
  let dayMatched = false;

  DAY_WORDS.forEach(({ re, offset }) => {
    if (!dayMatched && re.test(s)) {
      dayOffset = offset;
      dayMatched = true;
      s = s.replace(re, ' ');
    }
  });

  let isPM = false;
  let isAM = false;
  if (/下午|傍晚|晚上/.test(s)) {
    isPM = true;
    s = s.replace(/下午|傍晚|晚上/g, ' ');
  }
  if (/上午|早上|清晨|早晨/.test(s)) {
    isAM = true;
    s = s.replace(/上午|早上|清晨|早晨/g, ' ');
  }

  let hour = null;
  let minute = 0;
  const colon = s.match(/(\d{1,2})\s*[:：]\s*(\d{1,2})/);
  const half = s.match(/(\d{1,2})\s*点半/);
  const dot = s.match(/(\d{1,2})\s*点/);

  if (colon) {
    hour = +colon[1];
    minute = +colon[2];
    s = s.replace(colon[0], ' ');
  } else if (half) {
    hour = +half[1];
    minute = 30;
    s = s.replace(half[0], ' ');
  } else if (dot) {
    hour = +dot[1];
    s = s.replace(dot[0], ' ');
  }

  if (hour != null) {
    if (hour > 24) return { ok: false, error: '时间格式有误' };
    if (isPM && hour >= 1 && hour <= 11) hour += 12;
    if (isAM && hour === 12) hour = 0;
    if (!isPM && !isAM && hour >= 1 && hour <= 6) hour += 12;
    if (hour === 24) hour = 0;
  }

  const allDay = hour == null;
  const startDate = dateToStr(addDays(base, dayOffset));
  const startTime = hour != null
    ? `${pad(hour)}:${pad(minute)}`
    : '09:00';

  const name = s
    .replace(/[\s，,、；;。.!！?？]+/g, '')
    .trim();

  if (!name) return { ok: false, error: '请写上事件名称，如：明天下午3点评审' };

  const preview = allDay
    ? `${startDate} 全天 · ${name}`
    : `${startDate} ${startTime} · ${name}`;

  return {
    ok: true,
    name,
    startDate,
    allDay,
    startTime,
    preview
  };
}

module.exports = {
  parseQuickText
};
