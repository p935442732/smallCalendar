const { addEvent, updateEvent, deleteEvent, getEvents, getEventById, mergeEvents } = require('../../utils/storage');
const { parseCSV, getTemplateCSV, downloadTemplate } = require('../../utils/import');
const { EVENT_TYPES } = require('../../utils/constants');
const { getRules, saveRules, DEFAULT_RULES } = require('../../utils/rules');
const {
  isSubscribed,
  setSubscribed,
  isOfficialEvent,
  getSupportedYearsLabel
} = require('../../utils/holidays');
const { dateToStr } = require('../../utils/date');
const {
  SPAN_OPTIONS,
  getDefaultQuickForm,
  eventToForm,
  spanIdToIndex,
  buildEventPayload,
  validateQuickForm,
  computeEndDate
} = require('../../utils/event-form');
const { calcSlideX, snapSlideX } = require('../../utils/swipe');
const { withEventColors } = require('../../utils/event-color');

Page({
  data: {
    events: [],
    eventTypes: EVENT_TYPES,
    typeIndex: 0,
    spanOptions: SPAN_OPTIONS,
    spanIndex: 0,
    form: getDefaultQuickForm(dateToStr(new Date())),
    importStrategy: 'keep',
    strategies: [
      { id: 'skip', label: '跳过重复' },
      { id: 'overwrite', label: '覆盖已有' },
      { id: 'keep', label: '保留并新增' }
    ],
    strategyIndex: 2,
    importResult: null,
    rules: [],
    chinaHolidaySubscribed: true,
    holidayYearsLabel: '',
    spanPreview: '',
    formMode: 'add',
    openedSwipeId: ''
  },

  _touchStartX: 0,
  _touchStartSlide: 0,
  _touchItemId: '',

  onLoad(options) {
    const date = options.date || dateToStr(new Date());
    const form = getDefaultQuickForm(date);
    this.setData({ form });
    this.updateSpanPreview();
  },

  onShow() {
    this.loadData();
  },

  loadData() {
    const openedSwipeId = this.data.openedSwipeId;
    const events = getEvents()
      .filter(ev => !isOfficialEvent(ev))
      .map(ev => ({
        ...withEventColors(ev),
        slideX: ev.id === openedSwipeId ? -140 : 0
      }));
    this.setData({
      events,
      rules: getRules(),
      chinaHolidaySubscribed: isSubscribed(),
      holidayYearsLabel: getSupportedYearsLabel()
    });
    const app = getApp();
    if (app.refreshEvents) app.refreshEvents();
  },

  onChinaHolidaySwitch(e) {
    setSubscribed(!!e.detail.value);
    getApp().refreshEvents();
    this.setData({ chinaHolidaySubscribed: isSubscribed() });
    wx.showToast({
      title: e.detail.value ? '已显示法定节假日' : '已隐藏法定节假日',
      icon: 'none'
    });
  },

  updateSpanPreview() {
    const { form } = this.data;
    const spanId = SPAN_OPTIONS[this.data.spanIndex].id;
    const end = computeEndDate(form.startDate, spanId, form.customEndDate);
    const preview = end && end !== form.startDate
      ? `${form.startDate} ~ ${end}`
      : form.startDate;
    this.setData({ spanPreview: preview });
  },

  onNameInput(e) {
    this.setData({ 'form.name': e.detail.value });
  },

  onDescInput(e) {
    this.setData({ 'form.description': e.detail.value });
  },

  onTypeChange(e) {
    const idx = Number(e.detail.value);
    this.setData({
      typeIndex: idx,
      'form.type': EVENT_TYPES[idx]
    });
  },

  onStartDateChange(e) {
    const startDate = e.detail.value;
    let customEndDate = this.data.form.customEndDate;
    if (customEndDate < startDate) customEndDate = startDate;
    this.setData({ 'form.startDate': startDate, 'form.customEndDate': customEndDate });
    this.updateSpanPreview();
  },

  onEndDateChange(e) {
    this.setData({
      'form.customEndDate': e.detail.value,
      spanIndex: SPAN_OPTIONS.findIndex(s => s.id === 'custom')
    });
    this.updateSpanPreview();
  },

  onTimeChange(e) {
    this.setData({ 'form.startTime': e.detail.value });
  },

  onAllDayChange(e) {
    this.setData({ 'form.allDay': e.detail.value });
  },

  onKeySwitch(e) {
    this.setData({ 'form.isKey': e.detail.value });
  },

  onSpanChange(e) {
    this.setData({ spanIndex: Number(e.detail.value) });
    this.updateSpanPreview();
  },

  onSpanTap(e) {
    const id = e.currentTarget.dataset.id;
    const spanIndex = SPAN_OPTIONS.findIndex(s => s.id === id);
    this.setData({ spanIndex });
    this.updateSpanPreview();
  },

  onStrategyChange(e) {
    this.setData({ strategyIndex: Number(e.detail.value) });
  },

  resetForm(dateStr) {
    const form = getDefaultQuickForm(dateStr || this.data.form.startDate);
    this.setData({
      form,
      formMode: 'add',
      typeIndex: 0,
      spanIndex: 0
    });
    this.updateSpanPreview();
  },

  onCancelEdit() {
    this.resetForm(this.data.form.startDate);
  },

  onEditEvent(e) {
    const id = e.currentTarget.dataset.id;
    const ev = getEventById(id);
    if (!ev) return;
    const form = eventToForm(ev);
    const typeIndex = EVENT_TYPES.indexOf(form.type);
    this.setData({
      form,
      formMode: 'edit',
      typeIndex: typeIndex >= 0 ? typeIndex : 0,
      spanIndex: spanIdToIndex(form.spanId),
      openedSwipeId: ''
    });
    this.updateSpanPreview();
    this.closeAllSlides();
    wx.pageScrollTo({ scrollTop: 0, duration: 200 });
  },

  onSubmit() {
    const spanId = SPAN_OPTIONS[this.data.spanIndex].id;
    const form = { ...this.data.form, spanId };
    const err = validateQuickForm(form);
    if (err) {
      wx.showToast({ title: err, icon: 'none' });
      return;
    }

    const payload = buildEventPayload(form);
    payload.source = '手动录入';

    if (this.data.formMode === 'edit' && form.editingId) {
      const old = getEventById(form.editingId);
      updateEvent(form.editingId, {
        ...payload,
        source: (old && old.source) || '手动录入'
      });
      wx.showToast({ title: '已保存', icon: 'success' });
    } else {
      addEvent(payload);
      wx.showToast({ title: '已添加', icon: 'success' });
    }

    getApp().refreshEvents();
    this.resetForm(form.startDate);
    this.loadData();
  },

  closeAllSlides() {
    const events = this.data.events.map(ev => ({ ...ev, slideX: 0 }));
    this.setData({ events, openedSwipeId: '' });
  },

  updateItemSlide(id, slideX) {
    const events = this.data.events.map(ev =>
      ev.id === id ? { ...ev, slideX } : ev
    );
    this.setData({ events });
  },

  onSwipeStart(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.events.find(ev => ev.id === id);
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
    const item = this.data.events.find(ev => ev.id === this._touchItemId);
    const slideX = item ? snapSlideX(item.slideX) : 0;
    this.updateItemSlide(this._touchItemId, slideX);
    this.setData({ openedSwipeId: slideX < 0 ? this._touchItemId : '' });
    this._touchItemId = '';
  },

  onSwipeDelete(e) {
    const id = e.currentTarget.dataset.id;
    const ev = getEventById(id);
    if (isOfficialEvent(ev)) {
      wx.showToast({ title: '法定节假日不可删除', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '确认删除',
      content: '确定删除该事件？',
      success: (res) => {
        if (!res.confirm) return;
        deleteEvent(id);
        getApp().refreshEvents();
        if (this.data.form.editingId === id) this.resetForm();
        this.setData({ openedSwipeId: '' });
        this.loadData();
      }
    });
  },

  onDelete(e) {
    const id = e.currentTarget.dataset.id;
    if (isOfficialEvent(getEventById(id))) {
      wx.showToast({ title: '法定节假日不可删除', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '确认删除',
      content: '确定删除该事件？',
      success: (res) => {
        if (res.confirm) {
          deleteEvent(id);
          getApp().refreshEvents();
          this.loadData();
        }
      }
    });
  },

  onCopyTemplate() {
    wx.setClipboardData({
      data: getTemplateCSV(),
      success: () => wx.showToast({ title: '模板已复制' })
    });
  },

  onDownloadTemplate() {
    wx.showLoading({ title: '生成模板...' });
    downloadTemplate()
      .then((res) => {
        wx.hideLoading();
        if (res.method === 'share') {
          wx.showToast({ title: '请发送到文件助手保存', icon: 'none', duration: 2500 });
        } else {
          wx.showToast({ title: '已打开，可点右上角保存', icon: 'none', duration: 2500 });
        }
      })
      .catch(() => {
        wx.hideLoading();
        wx.showModal({
          title: '下载未完成',
          content: '当前环境无法直接分享文件。已为您改用「复制模板」，可粘贴到备忘录或发给电脑后保存为 .csv',
          confirmText: '复制模板',
          success: (res) => {
            if (res.confirm) this.onCopyTemplate();
          }
        });
      });
  },

  onImportFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['csv', 'txt'],
      success: (res) => {
        const fs = wx.getFileSystemManager();
        fs.readFile({
          filePath: res.tempFiles[0].path,
          encoding: 'utf-8',
          success: (fileRes) => this.handleImportData(fileRes.data),
          fail: () => wx.showToast({ title: '读取失败', icon: 'none' })
        });
      }
    });
  },

  onPasteImport() {
    wx.getClipboardData({
      success: (res) => {
        if (!res.data || !res.data.trim()) {
          wx.showToast({ title: '剪贴板为空', icon: 'none' });
          return;
        }
        this.handleImportData(res.data);
      }
    });
  },

  handleImportData(text) {
    const { events, errors } = parseCSV(text);
    if (!events.length && errors.length) {
      this.setData({
        importResult: { success: 0, failed: errors.length, skipped: 0, errors }
      });
      return;
    }
    const strategy = this.data.strategies[this.data.strategyIndex].id;
    const result = mergeEvents(events, strategy);
    getApp().refreshEvents();
    this.setData({
      importResult: {
        success: result.added + result.updated,
        failed: errors.length,
        skipped: result.skipped,
        errors: errors.slice(0, 20)
      }
    });
    this.loadData();
    wx.showToast({ title: '导入完成', icon: 'success' });
  },

  onResetRules() {
    saveRules(DEFAULT_RULES.slice());
    this.loadData();
    wx.showToast({ title: '规则已重置' });
  },

  onToggleRule(e) {
    const id = e.currentTarget.dataset.id;
    const enabled = e.detail.value;
    const rules = getRules().map(r =>
      r.id === id ? { ...r, enabled } : r
    );
    saveRules(rules);
    this.loadData();
  }
});
