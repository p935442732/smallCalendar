const { buildMonthGrid, enrichCells } = require('../../utils/calendar');
const { getMonthTitle, dateToStr } = require('../../utils/date');
const { getKeyEvents, buildDayDetail, formatEventDateRange } = require('../../utils/events');
const { getRules } = require('../../utils/rules');
const { WEEKDAYS } = require('../../utils/constants');
const { addEvent } = require('../../utils/storage');
const {
  SPAN_OPTIONS,
  QUICK_TYPES,
  getDefaultQuickForm,
  buildEventPayload,
  validateQuickForm,
  computeEndDate
} = require('../../utils/event-form');

Page({
  data: {
    year: 2026,
    month: 1,
    monthTitle: '',
    weekdays: WEEKDAYS,
    weekRows: [],
    keyEvents: [],
    selectedDate: '',
    showDetail: false,
    showQuickAdd: false,
    detail: null,
    todayStr: '',
    spanOptions: SPAN_OPTIONS,
    quickTypes: QUICK_TYPES,
    quickForm: getDefaultQuickForm(''),
    spanPreview: ''
  },

  onLoad() {
    const now = new Date();
    const todayStr = dateToStr(now);
    this.setData({
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      todayStr,
      selectedDate: todayStr
    });
    this.refreshCalendar();
  },

  onShow() {
    this.refreshCalendar();
  },

  refreshCalendar() {
    const app = getApp();
    const events = app.refreshEvents ? app.refreshEvents() : app.globalData.events;
    const rules = getRules();
    const { year, month, selectedDate, todayStr } = this.data;

    const grid = buildMonthGrid(year, month);
    const { cells, weekRows } = enrichCells(grid, events, rules, todayStr, selectedDate);

    const rows = [];
    for (let i = 0; i < 6; i++) {
      rows.push({
        weekIndex: i,
        cells: cells.slice(i * 7, i * 7 + 7),
        bars: weekRows[i].bars,
        barAreaHeight: weekRows[i].barAreaHeight
      });
    }

    const keyEvents = getKeyEvents(events, year, month).map((ev, idx) => ({
      index: idx + 1,
      name: ev.name,
      dateRange: formatEventDateRange(ev),
      summary: ev.description || ev.type,
      type: ev.type
    }));

    this.setData({
      monthTitle: getMonthTitle(year, month),
      weekRows: rows,
      keyEvents
    });
  },

  onPrevMonth() {
    let { year, month } = this.data;
    month--;
    if (month < 1) { month = 12; year--; }
    this.setData({ year, month });
    this.refreshCalendar();
  },

  onNextMonth() {
    let { year, month } = this.data;
    month++;
    if (month > 12) { month = 1; year++; }
    this.setData({ year, month });
    this.refreshCalendar();
  },

  onToday() {
    const now = new Date();
    this.setData({
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      selectedDate: dateToStr(now)
    });
    this.refreshCalendar();
  },

  onTapDay(e) {
    const dateStr = e.currentTarget.dataset.date;
    if (!dateStr) return;
    const inMonth = e.currentTarget.dataset.inmonth === 'true' || e.currentTarget.dataset.inmonth === true;
    if (!inMonth) return;

    const app = getApp();
    const events = app.globalData.events;
    const rules = getRules();
    const detail = buildDayDetail(dateStr, events, rules);

    this.setData({
      selectedDate: dateStr,
      showDetail: true,
      showQuickAdd: false,
      detail,
      quickForm: getDefaultQuickForm(dateStr)
    });
    this.updateSpanPreview();
    this.refreshCalendar();
  },

  updateSpanPreview() {
    const { quickForm } = this.data;
    const end = computeEndDate(quickForm.startDate, quickForm.spanId, quickForm.customEndDate);
    const preview = end && end !== quickForm.startDate
      ? `${quickForm.startDate} ~ ${end}`
      : quickForm.startDate;
    this.setData({ spanPreview: preview });
  },

  onCloseDetail() {
    this.setData({ showDetail: false, showQuickAdd: false });
  },

  onOpenQuickAdd() {
    this.setData({ showQuickAdd: true });
  },

  onCancelQuickAdd() {
    this.setData({
      showQuickAdd: false,
      quickForm: getDefaultQuickForm(this.data.selectedDate)
    });
    this.updateSpanPreview();
  },

  onQuickNameInput(e) {
    this.setData({ 'quickForm.name': e.detail.value });
  },

  onQuickTypeTap(e) {
    this.setData({ 'quickForm.type': e.currentTarget.dataset.type });
  },

  onQuickAllDayChange(e) {
    this.setData({ 'quickForm.allDay': e.detail.value });
  },

  onQuickTimeChange(e) {
    this.setData({ 'quickForm.startTime': e.detail.value });
  },

  onQuickKeyChange(e) {
    this.setData({ 'quickForm.isKey': e.detail.value });
  },

  onQuickSpanTap(e) {
    const spanId = e.currentTarget.dataset.id;
    let customEndDate = this.data.quickForm.customEndDate;
    if (spanId === 'plus2') customEndDate = computeEndDate(this.data.quickForm.startDate, 'plus2', '');
    if (spanId === 'plus6') customEndDate = computeEndDate(this.data.quickForm.startDate, 'plus6', '');
    this.setData({ 'quickForm.spanId': spanId, 'quickForm.customEndDate': customEndDate });
    this.updateSpanPreview();
  },

  onQuickEndDateChange(e) {
    this.setData({
      'quickForm.customEndDate': e.detail.value,
      'quickForm.spanId': 'custom'
    });
    this.updateSpanPreview();
  },

  onQuickSave() {
    const form = this.data.quickForm;
    const err = validateQuickForm(form);
    if (err) {
      wx.showToast({ title: err, icon: 'none' });
      return;
    }
    addEvent(buildEventPayload(form));
    getApp().refreshEvents();
    wx.showToast({ title: '已添加', icon: 'success' });

    const dateStr = form.startDate;
    const events = getApp().globalData.events;
    const detail = buildDayDetail(dateStr, events, getRules());
    this.setData({
      showQuickAdd: false,
      detail,
      quickForm: getDefaultQuickForm(dateStr)
    });
    this.updateSpanPreview();
    this.refreshCalendar();
  },

  stopPropagation() {},

  goAdmin() {
    const date = this.data.selectedDate || dateToStr(new Date());
    wx.navigateTo({ url: `/pages/admin/admin?date=${date}` });
  }
});
