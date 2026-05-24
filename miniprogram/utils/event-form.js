const { parseDate, dateToStr, addDays } = require('./date');

const SPAN_OPTIONS = [
  { id: 'single', label: '仅当天' },
  { id: 'plus2', label: '共3天' },
  { id: 'plus6', label: '共7天' },
  { id: 'custom', label: '选结束日' }
];

const QUICK_TYPES = ['工作安排', '会议', '财经事件', '节假日', '展会', '其他'];

function addDaysToStr(dateStr, days) {
  const d = parseDate(dateStr);
  if (!d) return dateStr;
  return dateToStr(addDays(d, days));
}

function computeEndDate(startDate, spanId, customEndDate) {
  if (!startDate) return '';
  switch (spanId) {
    case 'plus2':
      return addDaysToStr(startDate, 2);
    case 'plus6':
      return addDaysToStr(startDate, 6);
    case 'custom':
      return customEndDate && customEndDate >= startDate ? customEndDate : '';
    default:
      return '';
  }
}

function getDefaultQuickForm(dateStr) {
  const d = dateStr || dateToStr(new Date());
  return {
    name: '',
    type: '工作安排',
    startDate: d,
    customEndDate: d,
    spanId: 'single',
    allDay: true,
    startTime: '09:00',
    isKey: false,
    description: ''
  };
}

function buildEventPayload(form) {
  const endDate = computeEndDate(form.startDate, form.spanId, form.customEndDate);
  return {
    name: (form.name || '').trim(),
    type: form.type || '其他',
    startDate: form.startDate,
    endDate: endDate || '',
    startTime: form.allDay ? '' : (form.startTime || ''),
    endTime: '',
    allDay: !!form.allDay,
    importance: form.isKey ? '重点' : '普通',
    isKey: !!form.isKey,
    description: '',
    region: '',
    source: '快速添加',
    color: '默认'
  };
}

function validateQuickForm(form) {
  if (!(form.name || '').trim()) return '请填写事件名称';
  if (!form.startDate) return '请选择日期';
  if (form.spanId === 'custom') {
    const end = computeEndDate(form.startDate, 'custom', form.customEndDate);
    if (!end) return '请选择结束日期';
    if (end < form.startDate) return '结束日期不能早于开始';
  }
  return '';
}

module.exports = {
  SPAN_OPTIONS,
  QUICK_TYPES,
  addDaysToStr,
  computeEndDate,
  getDefaultQuickForm,
  buildEventPayload,
  validateQuickForm
};
