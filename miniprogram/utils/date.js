function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

function formatDate(y, m, d) {
  return `${y}-${pad(m)}-${pad(d)}`;
}

function parseDate(str) {
  if (!str) return null;
  const parts = str.split('-').map(Number);
  if (parts.length < 3) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function dateToStr(date) {
  return formatDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function getMondayIndex(date) {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
}

function getWeekdayLabel(date) {
  const labels = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return labels[date.getDay()];
}

function compareDateStr(a, b) {
  return a.localeCompare(b);
}

function isDateInRange(dateStr, startStr, endStr) {
  const end = endStr || startStr;
  return compareDateStr(dateStr, startStr) >= 0 && compareDateStr(dateStr, end) <= 0;
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function getMonthTitle(year, month) {
  return `${year}年${month}月`;
}

function addDaysToStr(dateStr, days) {
  const d = parseDate(dateStr);
  if (!d) return dateStr;
  return dateToStr(addDays(d, days));
}

module.exports = {
  pad,
  formatDate,
  parseDate,
  dateToStr,
  isSameDay,
  addDays,
  addDaysToStr,
  getMondayIndex,
  getWeekdayLabel,
  compareDateStr,
  isDateInRange,
  daysInMonth,
  getMonthTitle
};
