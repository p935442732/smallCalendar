const { addEvent, deleteEvent, getEvents, mergeEvents } = require('../../utils/storage');
const { parseCSV, getTemplateCSV, downloadTemplate } = require('../../utils/import');
const { EVENT_TYPES } = require('../../utils/constants');
const { getRules, saveRules, DEFAULT_RULES } = require('../../utils/rules');
const { dateToStr } = require('../../utils/date');
const {
  SPAN_OPTIONS,
  getDefaultQuickForm,
  buildEventPayload,
  validateQuickForm,
  computeEndDate
} = require('../../utils/event-form');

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
    spanPreview: ''
  },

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
    this.setData({
      events: getEvents(),
      rules: getRules()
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
    form.description = '';
    this.setData({
      form,
      typeIndex: 0,
      spanIndex: 0
    });
    this.updateSpanPreview();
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
    if (this.data.form.description) {
      payload.description = this.data.form.description.trim();
    }
    payload.source = '手动录入';

    addEvent(payload);
    getApp().refreshEvents();
    wx.showToast({ title: '已添加', icon: 'success' });
    this.resetForm(form.startDate);
    this.loadData();
  },

  onDelete(e) {
    const id = e.currentTarget.dataset.id;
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
