const { getEvents, initSampleData } = require('./utils/storage');
const { mergeDisplayEvents } = require('./utils/holidays');

App({
  onLaunch() {
    try {
      initSampleData();
      this.globalData.events = mergeDisplayEvents(getEvents());
    } catch (e) {
      console.warn('[app] onLaunch init failed', e);
      this.globalData.events = [];
    }
  },
  globalData: {
    events: [],
    jumpDate: ''
  },
  refreshEvents() {
    this.globalData.events = mergeDisplayEvents(getEvents());
    return this.globalData.events;
  }
});
