const { buildAgendaGroups } = require('../../utils/agenda');
const { dateToStr } = require('../../utils/date');

Page({
  data: {
    todayStr: '',
    rangeEnd: '',
    dayCount: 30,
    groups: [],
    totalEvents: 0,
    empty: true
  },

  onLoad() {
    const todayStr = dateToStr(new Date());
    this.setData({ todayStr });
  },

  onShow() {
    this.refreshList();
  },

  refreshList() {
    const app = getApp();
    const events = app.refreshEvents ? app.refreshEvents() : app.globalData.events;
    const todayStr = dateToStr(new Date());
    const { groups, totalEvents, rangeEnd } = buildAgendaGroups(
      events,
      todayStr,
      this.data.dayCount
    );

    this.setData({
      todayStr,
      groups,
      totalEvents,
      rangeEnd,
      empty: groups.length === 0
    });
  },

  onTapDay(e) {
    const dateStr = e.currentTarget.dataset.date;
    if (!dateStr) return;
    const app = getApp();
    app.globalData.jumpDate = dateStr;
    wx.switchTab({ url: '/pages/index/index' });
  },

  onTapEvent(e) {
    const dateStr = e.currentTarget.dataset.date;
    if (!dateStr) return;
    const app = getApp();
    app.globalData.jumpDate = dateStr;
    wx.switchTab({ url: '/pages/index/index' });
  },

  goAdmin() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },

  goCalendarAdd() {
    const app = getApp();
    app.globalData.jumpDate = this.data.todayStr;
    wx.switchTab({ url: '/pages/index/index' });
  },

  goAdminImport() {
    wx.navigateTo({ url: '/pages/admin/admin?focus=import' });
  }
});
