const { IMPORT_HEADERS } = require('./constants');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^(\d{1,2}):(\d{2})$/;
const YES_NO = ['是', '否'];
const IMPORTANCE = ['普通', '重要', '重点'];

function parseCSV(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return { events: [], errors: ['文件为空或仅有表头'] };

  const headerLine = lines[0];
  const headers = splitCSVLine(headerLine);
  const errors = [];
  const events = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCSVLine(lines[i]);
    if (cols.every(c => !c.trim())) continue;

    const row = {};
    headers.forEach((h, idx) => {
      row[h.trim()] = (cols[idx] || '').trim();
    });

    const result = rowToEvent(row, i + 1);
    if (result.error) errors.push(result.error);
    else events.push(result.event);
  }

  return { events, errors };
}

function splitCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuote = !inQuote;
    } else if (ch === ',' && !inQuote) {
      result.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function rowToEvent(row, lineNum) {
  const name = row['事件名称'] || row.name;
  const startDate = row['开始日期'] || row.startDate;

  if (!name) return { error: `第 ${lineNum} 行：事件名称为空` };
  if (!startDate) return { error: `第 ${lineNum} 行：开始日期为空` };
  if (!DATE_RE.test(startDate)) return { error: `第 ${lineNum} 行：日期格式错误，应为 YYYY-MM-DD` };

  const endDate = row['结束日期'] || row.endDate || '';
  if (endDate && !DATE_RE.test(endDate)) return { error: `第 ${lineNum} 行：结束日期格式错误` };
  if (endDate && endDate < startDate) return { error: `第 ${lineNum} 行：结束日期早于开始日期` };

  const importance = row['重要程度'] || '普通';
  if (importance && !IMPORTANCE.includes(importance)) {
    return { error: `第 ${lineNum} 行：重要程度填写错误` };
  }

  const isKeyRaw = row['是否重点'] || '否';
  if (isKeyRaw && !YES_NO.includes(isKeyRaw)) {
    return { error: `第 ${lineNum} 行：是否重点填写错误` };
  }

  const startTime = row['开始时间'] || '';
  const endTime = row['结束时间'] || '';
  if (startTime && !TIME_RE.test(startTime)) return { error: `第 ${lineNum} 行：开始时间格式错误` };
  if (endTime && !TIME_RE.test(endTime)) return { error: `第 ${lineNum} 行：结束时间格式错误` };

  const isKey = isKeyRaw === '是' || importance === '重点';

  return {
    event: {
      name,
      type: row['事件类型'] || '其他',
      startDate,
      endDate,
      startTime,
      endTime,
      allDay: (row['是否全天'] || '是') === '是',
      importance,
      isKey,
      description: row['事件描述'] || '',
      region: row['地区/市场'] || '',
      source: row['来源'] || '文件导入',
      color: row['颜色标识'] || '默认'
    }
  };
}

const TEMPLATE_FILE_NAME = 'calendar-import-template.csv';

function getTemplateCSV(options = {}) {
  const header = IMPORT_HEADERS.join(',');
  const sample = [
    '中国官方综合 PMI,财经事件,2026-01-01,,09:30,,否,重要,否,中国官方综合 PMI 发布,中国,文件导入,默认',
    '国际消费电子 CES 展,展会,2026-01-06,2026-01-09,,,是,普通,否,跨日展会活动,美国,文件导入,橙色',
    '达沃斯世界经济论坛年会,论坛,2026-01-19,2026-01-23,,,是,重点,是,全球经济论坛年会,全球,文件导入,橙色',
    '美联储利率决议,财经事件,2026-01-29,,02:00,,否,重点,是,关注美联储政策利率变化,美国,文件导入,红色'
  ];
  const text = [header, ...sample].join('\n');
  return options.withBom ? '\uFEFF' + text : text;
}

function downloadTemplate() {
  const content = getTemplateCSV({ withBom: true });
  const filePath = `${wx.env.USER_DATA_PATH}/${TEMPLATE_FILE_NAME}`;
  const fs = wx.getFileSystemManager();

  return new Promise((resolve, reject) => {
    fs.writeFile({
      filePath,
      data: content,
      encoding: 'utf-8',
      success: () => {
        if (typeof wx.shareFileMessage === 'function') {
          wx.shareFileMessage({
            filePath,
            fileName: TEMPLATE_FILE_NAME,
            success: () => resolve({ method: 'share' }),
            fail: (err) => tryOpenDocument(filePath, resolve, reject, err)
          });
          return;
        }
        tryOpenDocument(filePath, resolve, reject);
      },
      fail: (err) => reject(err)
    });
  });
}

function tryOpenDocument(filePath, resolve, reject, prevErr) {
  wx.openDocument({
    filePath,
    showMenu: true,
    success: () => resolve({ method: 'open' }),
    fail: (err) => reject(prevErr || err)
  });
}

module.exports = {
  parseCSV,
  getTemplateCSV,
  rowToEvent,
  downloadTemplate,
  TEMPLATE_FILE_NAME
};
