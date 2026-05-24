const COLORS = {
  pageBg: '#FAF4EC',
  primaryRed: '#C40012',
  deepRed: '#9B0012',
  weekHeaderBg: '#F9E8D3',
  weekendBg: '#FFF2E3',
  weekdayBar: '#E9E6E1',
  weekendBar: '#FFDDB8',
  crossDayOrange: '#FFB15E',
  borderDashed: '#E8B978',
  text: '#111111',
  muted: '#8A8178',
  divider: '#D8D0C8'
};

const WEEKDAYS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];

const EVENT_TYPES = [
  '财经事件', '会议', '工作安排', '节假日', '休市安排',
  '展会', '论坛', '纪念日', '其他'
];

const IMPORT_HEADERS = [
  '事件名称', '事件类型', '开始日期', '结束日期', '开始时间', '结束时间',
  '是否全天', '重要程度', '是否重点', '事件描述', '地区/市场', '来源', '颜色标识'
];

module.exports = { COLORS, WEEKDAYS, EVENT_TYPES, IMPORT_HEADERS };
