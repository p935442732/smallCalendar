const { buildMonthGrid, enrichCells } = require('../../utils/calendar');
const { getMonthTitle, dateToStr, parseDate } = require('../../utils/date');
const { getKeyEvents, buildDayDetail, formatEventDateRange, monthHasEvents } = require('../../utils/events');
const { parseQuickText } = require('../../utils/quick-parse');
const { getRules } = require('../../utils/rules');
const { mergeDisplayRules, isOfficialEvent } = require('../../utils/holidays');
const { WEEKDAYS } = require('../../utils/constants');
const { TYPE_COLORS, withEventColors } = require('../../utils/event-color');
const { addEvent, updateEvent, deleteEvent, getEventById } = require('../../utils/storage');
const {
  SPAN_OPTIONS,
  QUICK_TYPES,
  getDefaultQuickForm,
  eventToForm,
  spanIdToIndex,
  buildEventPayload,
  validateQuickForm,
  computeEndDate
} = require('../../utils/event-form');
const {
  attachSlideToEvents,
  dedupeEventsById,
  calcSlideX,
  snapSlideX
} = require('../../utils/swipe');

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
    showEventForm: false,
    formMode: 'add',
    detail: null,
    todayStr: '',
    spanOptions: SPAN_OPTIONS,
    quickTypes: QUICK_TYPES,
    quickForm: getDefaultQuickForm(''),
    spanPreview: '',
    openedSwipeId: '',
    sheetScrollH: 400,
    colorLegend: [],
    monthHasEvents: true,
    showFabToday: false,
    nlpText: '',
    nlpPreview: ''
  },

  _touchStartX: 0,
  _touchStartSlide: 0,
  _touchItemId: '',

  onLoad() {
    const now = new Date();
    const todayStr = dateToStr(now);
    this.setData({
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      todayStr,
      selectedDate: todayStr,
      sheetScrollH: this.calcSheetScrollH(false),
      colorLegend: this.buildColorLegend()
    });
    this.refreshCalendar();
  },

  buildColorLegend() {
    return Object.keys(TYPE_COLORS).map(type => ({
      type,
      hex: TYPE_COLORS[type]
    }));
  },

  calcSheetScrollH(showForm) {
    const sys = wx.getSystemInfoSync();
    const h = sys.windowHeight || 600;
    const footer = showForm ? 100 : 56;
    return Math.floor(h * 0.82) - footer - 48;
  },

  onShow() {
    this.applyJumpDate();
    this.refreshCalendar();
  },

  applyJumpDate() {
    const app = getApp();
    const jumpDate = app.globalData.jumpDate;
    if (!jumpDate) return;
    app.globalData.jumpDate = '';
    const d = parseDate(jumpDate);
    if (!d) return;

    const appEvents = app.globalData.events;
    const rules = mergeDisplayRules(getRules());
    const detail = this.buildDetailView(jumpDate, appEvents, rules);

    this.setData({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      selectedDate: jumpDate,
      showDetail: true,
      showEventForm: false,
      formMode: 'add',
      openedSwipeId: '',
      detail,
      quickForm: getDefaultQuickForm(jumpDate),
      sheetScrollH: this.calcSheetScrollH(false)
    });
    this.updateSpanPreview();
  },

  buildDetailView(dateStr, events, rules) {
    const detail = buildDayDetail(dateStr, events, rules);
    const eventList = attachSlideToEvents(
      dedupeEventsById(detail.events),
      this.data.openedSwipeId
    ).map(ev => {
      const colored = withEventColors(ev);
      return {
        ...colored,
        isKeyBadge: !!(ev.isKey || ev.importance === '重点'),
        isOfficial: isOfficialEvent(ev)
      };
    });
    const hasEditableEvents = eventList.some(ev => !ev.isOfficial);
    return { ...detail, eventList, hasEditableEvents };
  },

  refreshDetail() {
    const dateStr = this.data.selectedDate;
    if (!dateStr) return;
    const events = getApp().globalData.events;
    const detail = this.buildDetailView(dateStr, events, mergeDisplayRules(getRules()));
    this.setData({ detail });
  },

  refreshCalendar() {
    const app = getApp();
    const events = app.refreshEvents ? app.refreshEvents() : app.globalData.events;
    const rules = mergeDisplayRules(getRules());
    const { year, month, selectedDate, todayStr, showDetail } = this.data;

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

    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth() + 1;

    const patch = {
      monthTitle: getMonthTitle(year, month),
      weekRows: rows,
      keyEvents,
      monthHasEvents: monthHasEvents(year, month, events),
      showFabToday: year !== todayYear || month !== todayMonth
    };

    if (showDetail && selectedDate) {
      patch.detail = this.buildDetailView(selectedDate, events, rules);
    }

    this.setData(patch);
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
    const detail = this.buildDetailView(dateStr, events, mergeDisplayRules(getRules()));

    this.setData({
      selectedDate: dateStr,
      showDetail: true,
      showEventForm: false,
      formMode: 'add',
      openedSwipeId: '',
      detail,
      quickForm: getDefaultQuickForm(dateStr),
      sheetScrollH: this.calcSheetScrollH(false)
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
    this.setData({
      showDetail: false,
      showEventForm: false,
      openedSwipeId: ''
    });
  },

  onOpenQuickAdd() {
    this.setData({
      showEventForm: true,
      formMode: 'add',
      quickForm: getDefaultQuickForm(this.data.selectedDate),
      nlpText: '',
      nlpPreview: '',
      openedSwipeId: '',
      sheetScrollH: this.calcSheetScrollH(true)
    });
    this.updateSpanPreview();
    this.closeAllSlides();
  },

  onEmptyAdd() {
    const dateStr = this.data.selectedDate || this.data.todayStr;
    this.setData({ selectedDate: dateStr });
    this.onOpenQuickAdd();
    this.setData({ showDetail: true });
  },

  onNlpInput(e) {
    this.setData({ nlpText: e.detail.value });
  },

  onNlpParse() {
    const result = parseQuickText(this.data.nlpText, new Date());
    if (!result.ok) {
      wx.showToast({ title: result.error, icon: 'none' });
      return;
    }
    const quickForm = {
      ...this.data.quickForm,
      name: result.name,
      startDate: result.startDate,
      customEndDate: result.startDate,
      spanId: 'single',
      allDay: result.allDay,
      startTime: result.startTime
    };
    this.setData({
      quickForm,
      nlpPreview: result.preview,
      selectedDate: result.startDate
    });
    this.updateSpanPreview();
    wx.showToast({ title: '已填入表单', icon: 'success' });
  },

  onOpenEdit(e) {
    const id = e.currentTarget.dataset.id;
    const ev = getEventById(id);
    if (!ev) return;
    const form = eventToForm(ev);
    this.setData({
      showEventForm: true,
      formMode: 'edit',
      quickForm: form,
      openedSwipeId: '',
      sheetScrollH: this.calcSheetScrollH(true)
    });
    this.updateSpanPreview();
    this.closeAllSlides();
  },

  onCancelEventForm() {
    this.setData({
      showEventForm: false,
      formMode: 'add',
      quickForm: getDefaultQuickForm(this.data.selectedDate),
      nlpText: '',
      nlpPreview: '',
      sheetScrollH: this.calcSheetScrollH(false)
    });
    this.updateSpanPreview();
  },

  onQuickNameInput(e) {
    this.setData({ 'quickForm.name': e.detail.value });
  },

  onQuickDescInput(e) {
    this.setData({ 'quickForm.description': e.detail.value });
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

  onQuickStartDateChange(e) {
    const startDate = e.detail.value;
    let customEndDate = this.data.quickForm.customEndDate;
    if (customEndDate < startDate) customEndDate = startDate;
    this.setData({
      'quickForm.startDate': startDate,
      'quickForm.customEndDate': customEndDate
    });
    this.updateSpanPreview();
  },

  onQuickSpanTap(e) {
    const spanId = e.currentTarget.dataset.id;
    let customEndDate = this.data.quickForm.customEndDate;
    if (spanId === 'plus2') customEndDate = computeEndDate(this.data.quickForm.startDate, 'plus2', '');
    if (spanId === 'plus6') customEndDate = computeEndDate(this.data.quickForm.startDate, 'plus6', '');
    this.setData({
      'quickForm.spanId': spanId,
      'quickForm.customEndDate': customEndDate
    });
    this.updateSpanPreview();
  },

  onQuickEndDateChange(e) {
    this.setData({
      'quickForm.customEndDate': e.detail.value,
      'quickForm.spanId': 'custom'
    });
    this.updateSpanPreview();
  },

  onEventFormSave() {
    const form = this.data.quickForm;
    const err = validateQuickForm(form);
    if (err) {
      wx.showToast({ title: err, icon: 'none' });
      return;
    }

    const payload = buildEventPayload(form);

    if (this.data.formMode === 'edit' && form.editingId) {
      const old = getEventById(form.editingId);
      updateEvent(form.editingId, {
        ...payload,
        source: (old && old.source) || '手动录入'
      });
      wx.showToast({ title: '已保存', icon: 'success' });
    } else {
      addEvent({ ...payload, source: '快速添加' });
      wx.showToast({ title: '已添加', icon: 'success' });
    }

    getApp().refreshEvents();
    const dateStr = form.startDate;
    this.setData({
      showEventForm: false,
      formMode: 'add',
      selectedDate: dateStr,
      quickForm: getDefaultQuickForm(dateStr),
      sheetScrollH: this.calcSheetScrollH(false)
    });
    this.updateSpanPreview();
    this.refreshCalendar();
    this.refreshDetail();
  },

  closeAllSlides() {
    const list = (this.data.detail && this.data.detail.eventList) || [];
    if (!list.length) return;
    const eventList = list.map(ev => ({ ...ev, slideX: 0 }));
    this.setData({
      openedSwipeId: '',
      'detail.eventList': eventList
    });
  },

  updateItemSlide(id, slideX) {
    const list = (this.data.detail && this.data.detail.eventList) || [];
    const eventList = list.map(ev =>
      ev.id === id ? { ...ev, slideX } : ev
    );
    this.setData({ 'detail.eventList': eventList });
  },

  onSwipeStart(e) {
    const id = e.currentTarget.dataset.id;
    const item = (this.data.detail.eventList || []).find(ev => ev.id === id);
    if (id !== this.data.openedSwipeId) this.closeAllSlides();
    this._touchItemId = id;
    this._touchStartX = e.touches[0].clientX;
    this._touchStartSlide = item ? item.slideX : 0;
  },

  onSwipeMove(e) {
    if (!this._touchItemId) return;
    const delta = e.touches[0].clientX - this._touchStartX;
    this.updateItemSlide(this._touchItemId, calcSlideX(this._touchStartSlide, delta));
  },

  onSwipeEnd() {
    if (!this._touchItemId) return;
    const item = (this.data.detail.eventList || []).find(ev => ev.id === this._touchItemId);
    const slideX = item ? snapSlideX(item.slideX) : 0;
    this.updateItemSlide(this._touchItemId, slideX);
    this.setData({ openedSwipeId: slideX < 0 ? this._touchItemId : '' });
    this._touchItemId = '';
  },

  onSwipeDelete(e) {
    const id = e.currentTarget.dataset.id;
    const name = e.currentTarget.dataset.name || '该事件';
    this.confirmDelete(id, name);
  },

  onDeleteEvent(e) {
    const id = e.currentTarget.dataset.id;
    const name = e.currentTarget.dataset.name || '该事件';
    this.confirmDelete(id, name);
  },

  confirmDelete(id, name) {
    if (!id) return;
    const ev = getEventById(id) || (this.data.detail?.eventList || []).find(e => e.id === id);
    if (isOfficialEvent(ev)) {
      wx.showToast({ title: '法定节假日不可删除', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '删除事件',
      content: `确定删除「${name}」？`,
      confirmColor: '#C40012',
      success: (res) => {
        if (!res.confirm) return;
        deleteEvent(id);
        getApp().refreshEvents();
        this.setData({ showEventForm: false, openedSwipeId: '' });
        this.refreshCalendar();
        this.refreshDetail();
        wx.showToast({ title: '已删除', icon: 'success' });
      }
    });
  },

  stopPropagation() {},

  goAdmin() {
    const date = this.data.selectedDate || dateToStr(new Date());
    wx.navigateTo({ url: `/pages/admin/admin?date=${date}` });
  },

  goAdminImport() {
    const date = this.data.selectedDate || dateToStr(new Date());
    wx.navigateTo({ url: `/pages/admin/admin?date=${date}&focus=import` });
  }
});
