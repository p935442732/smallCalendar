const { formatDate, getMondayIndex, daysInMonth, compareDateStr } = require('./date');
const { getSingleDayEvents, getCrossDayEventsForMonth } = require('./events');
const { applyRulesToDate } = require('./rules');

const MAX_EVENT_LINES = 3;

function buildMonthGrid(year, month) {
  const totalDays = daysInMonth(year, month);
  const first = new Date(year, month - 1, 1);
  const startOffset = getMondayIndex(first);
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevTotal = daysInMonth(prevYear, prevMonth);

  const cells = [];
  for (let i = 0; i < 42; i++) {
    let y = year;
    let m = month;
    let d;
    let inMonth = true;

    if (i < startOffset) {
      d = prevTotal - startOffset + i + 1;
      m = prevMonth;
      y = prevYear;
      inMonth = false;
    } else if (i >= startOffset + totalDays) {
      d = i - startOffset - totalDays + 1;
      m = month === 12 ? 1 : month + 1;
      y = month === 12 ? year + 1 : year;
      inMonth = false;
    } else {
      d = i - startOffset + 1;
    }

    cells.push({
      year: y,
      month: m,
      day: d,
      dateStr: formatDate(y, m, d),
      inMonth,
      weekIndex: Math.floor(i / 7),
      colIndex: i % 7,
      isWeekend: (i % 7) >= 5
    });
  }
  return cells;
}

function computeCrossDayBars(weekCells, crossEvents) {
  if (!weekCells.length) return [];
  const weekStart = weekCells[0].dateStr;
  const weekEnd = weekCells[6].dateStr;
  const bars = [];

  crossEvents.forEach(ev => {
    const evEnd = ev.endDate;
    if (compareDateStr(evEnd, weekStart) < 0 || compareDateStr(ev.startDate, weekEnd) > 0) return;

    let startCol = 0;
    let endCol = 6;

    if (compareDateStr(ev.startDate, weekStart) > 0) {
      const idx = weekCells.findIndex(c => c.dateStr === ev.startDate);
      if (idx >= 0) startCol = idx;
    }
    if (compareDateStr(evEnd, weekEnd) < 0) {
      const idx = weekCells.findIndex(c => c.dateStr === evEnd);
      if (idx >= 0) endCol = idx;
    }

    const span = endCol - startCol + 1;
    bars.push({
      eventId: ev.id,
      name: ev.name,
      startCol,
      span,
      layer: 0,
      leftPercent: (startCol / 7) * 100,
      widthPercent: (span / 7) * 100
    });
  });

  bars.sort((a, b) => a.startCol - b.startCol);
  const layers = [];
  bars.forEach(bar => {
    let layer = 0;
    while (layers[layer] && layers[layer].some(b =>
      !(bar.startCol + bar.span <= b.startCol || bar.startCol >= b.startCol + b.span)
    )) {
      layer++;
    }
    bar.layer = layer;
    if (!layers[layer]) layers[layer] = [];
    layers[layer].push(bar);
  });

  return bars;
}

function enrichCells(cells, allEvents, rules, todayStr, selectedStr) {
  const inMonthCell = cells.filter(c => c.inMonth);
  const y = inMonthCell[0]?.year;
  const m = inMonthCell[0]?.month;
  const monthCross = getCrossDayEventsForMonth(y, m, allEvents);

  const weekRows = [];
  for (let w = 0; w < 6; w++) {
    const weekCells = cells.slice(w * 7, w * 7 + 7);
    const bars = computeCrossDayBars(weekCells, monthCross);
    const maxLayer = bars.reduce((max, b) => Math.max(max, b.layer + 1), 0);
    weekRows.push({ weekIndex: w, bars, maxLayer, barAreaHeight: maxLayer * 36 });
  }

  const enriched = cells.map(cell => {
    const singles = cell.inMonth ? getSingleDayEvents(cell.dateStr, allEvents) : [];
    const ruleStatus = cell.inMonth ? applyRulesToDate(cell.dateStr, rules) : {};
    const displayList = [];

    (ruleStatus.tags || []).forEach(t => displayList.push({ text: t, isTag: true }));
    singles.forEach(ev => {
      if (ev.tag) displayList.push({ text: ev.tag, isTag: true });
      else {
        const text = ev.startTime && !ev.allDay ? `${ev.startTime} ${ev.name}` : ev.name;
        displayList.push({ text, isTag: false });
      }
    });

    const shown = displayList.slice(0, MAX_EVENT_LINES);
    const weekRow = weekRows[cell.weekIndex];
    const barsOnCell = (weekRow?.bars || []).filter(b =>
      cell.colIndex >= b.startCol && cell.colIndex < b.startCol + b.span
    );
    const isBarStart = barsOnCell.some(b => b.startCol === cell.colIndex);

    return {
      ...cell,
      isToday: cell.dateStr === todayStr,
      isSelected: cell.dateStr === selectedStr,
      events: shown,
      moreCount: Math.max(0, displayList.length - shown.length),
      barPadding: weekRow ? weekRow.barAreaHeight : 0,
      isBarStart,
      barLabels: isBarStart ? barsOnCell.filter(b => b.startCol === cell.colIndex) : []
    };
  });

  return { cells: enriched, weekRows };
}

module.exports = {
  buildMonthGrid,
  enrichCells,
  MAX_EVENT_LINES
};
