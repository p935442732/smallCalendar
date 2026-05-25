const SWIPE_OPEN = -140;
const SWIPE_THRESHOLD = -70;

function attachSlideToEvents(events, openedId) {
  return (events || []).map(ev => ({
    ...ev,
    slideX: ev.id === openedId ? SWIPE_OPEN : 0
  }));
}

function dedupeEventsById(events) {
  const seen = new Set();
  const list = [];
  (events || []).forEach(ev => {
    if (!ev.id || seen.has(ev.id)) return;
    seen.add(ev.id);
    list.push(ev);
  });
  return list;
}

function calcSlideX(startSlide, delta) {
  let x = startSlide + delta;
  if (x > 0) x = 0;
  if (x < SWIPE_OPEN) x = SWIPE_OPEN;
  return x;
}

function snapSlideX(x) {
  return x < SWIPE_THRESHOLD ? SWIPE_OPEN : 0;
}

module.exports = {
  SWIPE_OPEN,
  attachSlideToEvents,
  dedupeEventsById,
  calcSlideX,
  snapSlideX
};
