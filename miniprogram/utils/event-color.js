/** 事件类型默认色 */
const TYPE_COLORS = {
  '财经事件': '#C40012',
  '会议': '#2563EB',
  '工作安排': '#059669',
  '节假日': '#9B0012',
  '休市安排': '#6B7280',
  '展会': '#E67E22',
  '论坛': '#7C3AED',
  '纪念日': '#D97706',
  '其他': '#8A8178'
};

/** CSV 颜色标识覆盖 */
const LABEL_COLORS = {
  '默认': '',
  '橙色': '#FFB15E',
  '红色': '#C40012',
  '蓝色': '#2563EB',
  '绿色': '#059669',
  '紫色': '#7C3AED',
  '灰色': '#8A8178'
};

const COLOR_OPTIONS = ['默认', '橙色', '红色', '蓝色', '绿色', '紫色', '灰色'];

/** 背景较深、需白色字体的类型 */
const LIGHT_TEXT_TYPES = ['财经事件', '节假日'];

function resolveEventTextColor(type) {
  return LIGHT_TEXT_TYPES.includes(type) ? '#ffffff' : '#111111';
}

function resolveEventColor(ev) {
  const type = ev.type || '其他';
  let hex = TYPE_COLORS[type] || TYPE_COLORS['其他'];

  const label = (ev.color || '').trim();
  if (label && label !== '默认' && LABEL_COLORS[label]) {
    hex = LABEL_COLORS[label];
  }

  const textColor = resolveEventTextColor(type);

  return {
    hex,
    textColor,
    filled: textColor === '#ffffff',
    type,
    label: label || '默认'
  };
}

function withEventColors(ev) {
  const c = resolveEventColor(ev);
  return {
    ...ev,
    colorHex: c.hex,
    textColor: c.textColor,
    filled: c.filled,
    colorLabel: c.label
  };
}

module.exports = {
  TYPE_COLORS,
  LABEL_COLORS,
  COLOR_OPTIONS,
  LIGHT_TEXT_TYPES,
  resolveEventTextColor,
  resolveEventColor,
  withEventColors
};
