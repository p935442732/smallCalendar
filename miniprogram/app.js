const { getEvents, initSampleData } = require('./utils/storage');

App({
  onLaunch() {
    try {
      initSampleData();
      this.globalData.events = getEvents();
    } catch (e) {
      console.warn('[app] onLaunch init failed', e);
      this.globalData.events = [];
    }
  },
  globalData: {
    events: []
  },
  refreshEvents() {
    this.globalData.events = getEvents();
    return this.globalData.events;
  }
});
