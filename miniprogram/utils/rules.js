const { formatDate, parseDate, dateToStr } = require('./date');

const STORAGE_KEY = 'calendar_rules';

const DEFAULT_RULES = [
  {
    id: 'r1',
    name: '每月最后一个周六为工作日',
    type: 'cycle',
    cycle: 'monthly',
    condition: 'lastSaturday',
    result: 'workday',
    priority: 10,
    enabled: true,
    note: '自定义工作日规则示例'
  }
];

function getRules() {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (raw && raw.length) return raw;
  } catch (e) { /* ignore */ }
  return DEFAULT_RULES.slice();
}

function saveRules(rules) {
  wx.setStorageSync(STORAGE_KEY, rules);
}

function getLastSaturdayOfMonth(year, month) {
  const lastDay = new Date(year, month, 0).getDate();
  for (let d = lastDay; d >= 1; d--) {
    const date = new Date(year, month - 1, d);
    if (date.getDay() === 6) return formatDate(year, month, d);
  }
  return null;
}

function applyRulesToDate(dateStr, rules) {
  const date = parseDate(dateStr);
  if (!date) return { isWorkday: null, isHoliday: false, isRest: false, isMarketClosed: false, tags: [] };

  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const dow = date.getDay();
  const isWeekend = dow === 0 || dow === 6;

  let status = {
    isWorkday: !isWeekend,
    isHoliday: false,
    isRest: isWeekend,
    isMarketClosed: false,
    tags: []
  };

  const enabled = (rules || getRules())
    .filter(r => r.enabled)
    .sort((a, b) => (b.priority || 0) - (a.priority || 0));

  enabled.forEach(rule => {
    if (rule.type === 'cycle' && rule.condition === 'lastSaturday') {
      const lastSat = getLastSaturdayOfMonth(y, m);
      if (lastSat === dateStr && rule.result === 'workday') {
        status.isWorkday = true;
        status.isRest = false;
        status.tags.push('【补班】');
      }
    }
    if (rule.type === 'date' && rule.date === dateStr) {
      applyResult(status, rule.result, rule.tag);
    }
  });

  return status;
}

function applyResult(status, result, tag) {
  if (result === 'workday') {
    status.isWorkday = true;
    status.isRest = false;
  } else if (result === 'rest') {
    status.isWorkday = false;
    status.isRest = true;
  } else if (result === 'holiday') {
    status.isHoliday = true;
    status.isRest = true;
    status.isWorkday = false;
  } else if (result === 'marketClosed') {
    status.isMarketClosed = true;
  }
  if (tag) status.tags.push(tag);
}

module.exports = {
  STORAGE_KEY,
  DEFAULT_RULES,
  getRules,
  saveRules,
  applyRulesToDate,
  getLastSaturdayOfMonth
};
