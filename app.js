import {
  MIN_SQUARE,
  MAX_SQUARE,
  calculateSquareState,
  formatBigIntWithCommas,
} from './riceEngine.js';

const toSuperscript = (num) => String(num).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);

/**
 * Units, smallest first. A block is drawn with the largest unit that fits, and
 * the pile holds the real number of units (rounded down), so piles truly double.
 * `body` and `mark` are relative SVG paths inside a 10 x 10 box.
 */
const TON = 60000000n;
const UNITS = [
  {
    key: 'grain', size: 1n, one: 'grain', many: 'grains', legend: '1 grain',
    body: 'm6.6 .8c2 1.2 1.6 5-.2 7c-1.200 1.500-2.800 1.900-3.700 1.200c-1.700-1.300-1-4.700.6-6.700c1-1.300 2.300-2 3.300-1.500z',
  },
  {
    key: 'bowl', size: 1000n, one: 'bowl of 1,000 grains', many: 'bowls of 1,000 grains', legend: '1,000 grains',
    intro: '1,000 grains now fill 1 bowl',
    body: 'm.5 4.500c1-4 8-4 9 0c0 2.500-1.300 3.800-2.700 4.400v.8h-3.600v-.8c-1.400-.6-2.700-1.900-2.700-4.400z',
    mark: 'm.8 4.600h8.400v.8h-8.400z',
  },
  {
    key: 'sack', size: 60000n, one: 'sack of 1 kg', many: 'sacks of 1 kg', legend: '1 kg',
    intro: '60 bowls now fill a 1 kg sack',
    body: 'm3 .5h4l-.7 2c2 1 3 3 3 5c0 1.500-.8 2.100-2 2.100h-4.600c-1.200 0-2-.6-2-2.100c0-2 1-4 3-5z',
    mark: 'm3.300 2.300h3.400v.8h-3.400z',
  },
  {
    key: 'crate', size: TON, one: 'crate of 1 ton', many: 'crates of 1 ton', legend: '1 ton',
    intro: '1,000 sacks now fill a 1 ton crate',
    body: 'm.8 1.200h8.400v7.800h-8.400z',
    mark: 'm2 2.400h6v1.300h-6zm0 2.050h6v1.300h-6zm0 2.050h6v1.300h-6z',
  },
  {
    key: 'silo', size: TON * 1000n, one: 'silo of 1,000 tons', many: 'silos of 1,000 tons', legend: '1,000 tons',
    intro: '1,000 crates now fill a silo',
    body: 'm1.500 9.500v-6.500c.5-3.300 6.500-3.300 7 0v6.500z',
    mark: 'm1.500 3.300h7v.8h-7zm2.500 3.200h2v3h-2z',
  },
  {
    key: 'ship', size: TON * 1000000n, one: 'fleet of 1 million tons', many: 'fleets of 1 million tons', legend: '1 million tons',
    intro: '1,000 silos now fill a fleet',
    body: 'm2 1.500h2.500v1.500h3.500v2.500h1.700l-1.700 3.700h-6l-1.700-3.700h1.700z',
    mark: 'm3 4h1v1h-1zm2.300 0h1v1h-1z',
  },
  {
    key: 'mountain', size: TON * 1000000000n, one: 'mountain of 1 billion tons', many: 'mountains of 1 billion tons', legend: '1 billion tons',
    intro: '1,000 fleets now make a mountain',
    body: 'm.2 9l4.300-7.800l2.300 4l.9-1.200l2.100 5z',
    mark: 'm4.500 1.200l-1.500 2.700l1 .6l.7-.7l.8.900l.6-.6z',
  },
];

const PILE_ASPECT = 1.5;
const STEP = 11;

/** Draws exactly `count` icons, in the grid that makes each one as large as possible. */
function pileSVG(unit, count) {
  let cols = 1;
  let best = 0;
  for (let c = 1; c <= count; c += 1) {
    const size = Math.min(PILE_ASPECT / c, 1 / Math.ceil(count / c));
    if (size > best) {
      best = size;
      cols = c;
    }
  }
  const rows = Math.ceil(count / cols);
  // Small piles keep a common icon size instead of ballooning.
  const width = Math.max(cols, 3) * STEP;
  const height = Math.max(rows, 2) * STEP;
  const top = (height - rows * STEP) / 2;

  let body = '';
  let mark = '';
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, count - row * cols);
    const x = (width - inRow * STEP) / 2 + (i % cols) * STEP + 0.5;
    const y = top + row * STEP + 0.5;
    const start = `M${x} ${y}`;
    body += start + unit.body;
    if (unit.mark && count <= 72) mark += start + unit.mark;
  }
  return `<svg class="pile unit-${unit.key}" viewBox="0 0 ${width} ${height}"><path class="pile-body" d="${body}"/>${
    mark ? `<path class="pile-mark" d="${mark}"/>` : ''
  }</svg>`;
}

/** 1145 -> "1.1k", 586406 -> "586k", 153722867280 -> "153B" (always rounded down). */
function compact(value) {
  for (const [size, suffix] of [[1000000000n, 'B'], [1000000n, 'M'], [1000n, 'k']]) {
    if (value >= size) {
      const whole = value / size;
      const tenth = ((value % size) * 10n) / size;
      return whole < 10n && tenth > 0n ? `${whole}.${tenth}${suffix}` : `${whole}${suffix}`;
    }
  }
  return String(value);
}

/** Splits an amount into a number and unit: exact grains, whole kg, or compact tons. */
function amountParts(grains) {
  if (grains < 60000n) return [formatBigIntWithCommas(grains), grains === 1n ? 'grain' : 'grains'];
  if (grains < TON) return [String(grains / 60000n), 'kg'];
  const tons = grains / TON;
  return [compact(tons), tons === 1n ? 'ton' : 'tons'];
}

function longAmount(grains) {
  const [value, unit] = amountParts(grains);
  if (value.endsWith('k')) return `${formatBigIntWithCommas(grains / TON)} tons`;
  const words = { M: ' million', B: ' billion' };
  return `${value.replace(/[MB]$/, (s) => words[s])} ${unit}`;
}

const blocks = [];
for (let n = MIN_SQUARE; n <= MAX_SQUARE; n += 1) {
  const data = calculateSquareState(n);
  const unit = UNITS.findLast((u) => data.squareGrains >= u.size);
  const count = Number(data.squareGrains / unit.size);
  blocks.push({
    n,
    data,
    unit,
    count,
    svg: pileSVG(unit, count),
    isNewUnit: n > MIN_SQUARE && blocks[n - 2].unit !== unit,
  });
}

const $ = (id) => document.getElementById(id);
const dom = {
  board: $('chessboard'),
  legend: $('legend-items'),
  block: $('detail-block'),
  power: $('detail-power'),
  pile: $('detail-pile'),
  caption: $('detail-caption'),
  amount: $('detail-amount'),
  grains: $('detail-grains'),
  total: $('total-readout'),
  next: $('btn-next'),
  auto: $('btn-auto'),
  reset: $('btn-reset'),
};

const state = { current: MIN_SQUARE, timerId: null, pinned: null, hovered: null };
const cells = [];
const legendRows = new Map();

function buildLegend() {
  UNITS.forEach((unit) => {
    const row = document.createElement('li');
    row.innerHTML = `<svg class="pile unit-${unit.key}" viewBox="0 0 10 10" aria-hidden="true"><path class="pile-body" d="M0 0${unit.body}"/>${
      unit.mark ? `<path class="pile-mark" d="M0 0${unit.mark}"/>` : ''
    }</svg><span>${unit.legend}</span>`;
    dom.legend.appendChild(row);
    legendRows.set(unit, row);
  });
}

function buildBoard() {
  blocks.forEach(({ n, data, svg }) => {
    const isDark = (Math.floor((n - 1) / 8) + (n - 1)) % 2 === 1;
    const [value, unit] = amountParts(data.squareGrains);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = `cell ${isDark ? 'is-dark' : 'is-light'}`;
    cell.dataset.n = String(n);
    cell.setAttribute('aria-label', `Block ${n}: ${longAmount(data.squareGrains)}`);
    cell.innerHTML = `
      <span class="cell-index">${n}</span>
      <span class="cell-pile">${svg}</span>
      <span class="cell-label"><b>${value}</b> <span>${unit}</span></span>
    `;
    dom.board.appendChild(cell);
    cells.push(cell);
  });
}

function renderDetail() {
  const wanted = state.hovered ?? state.pinned ?? state.current;
  const { n, data, unit, count, svg, isNewUnit } = blocks[Math.min(wanted, state.current) - 1];

  dom.block.textContent = `Block ${n} of ${MAX_SQUARE}`;
  dom.power.textContent = `2${toSuperscript(data.exponent)}`;
  dom.pile.innerHTML = svg;
  dom.caption.textContent = isNewUnit ? unit.intro : `${count} ${count === 1 ? unit.one : unit.many}`;
  dom.caption.classList.toggle('is-new', isNewUnit);
  dom.amount.textContent = longAmount(data.squareGrains);
  // Below 60,000 the headline amount is already the exact grain count.
  dom.grains.textContent = data.squareGrains < 60000n
    ? ''
    : `${data.squareDisplay.rawGrainsFormatted} grains`;
  legendRows.forEach((row, key) => row.classList.toggle('is-current', key === unit));
}

function render() {
  const isPlaying = state.timerId !== null;
  const isFull = state.current === MAX_SQUARE;

  cells.forEach((cell, i) => {
    const n = i + 1;
    cell.disabled = n > state.current;
    cell.classList.toggle('is-active', n === state.current);
    cell.classList.toggle('is-pinned', n === state.pinned);
  });

  dom.total.textContent = longAmount(blocks[state.current - 1].data.cumulativeGrains);
  dom.next.disabled = isFull;
  dom.next.textContent = isFull ? 'Board complete' : 'Double it';
  dom.auto.textContent = isPlaying ? 'Pause' : isFull ? 'Replay' : 'Auto play';
  dom.auto.classList.toggle('is-playing', isPlaying);
  dom.reset.disabled = state.current === MIN_SQUARE && !isPlaying;
  renderDetail();
}

function stopAutoPlay() {
  clearInterval(state.timerId);
  state.timerId = null;
}

function step() {
  state.pinned = null;
  state.hovered = null;
  if (state.current < MAX_SQUARE) state.current += 1;
  if (state.current === MAX_SQUARE) stopAutoPlay();
  render();
}

dom.next.addEventListener('click', () => {
  stopAutoPlay();
  step();
});

dom.auto.addEventListener('click', () => {
  if (state.timerId !== null) {
    stopAutoPlay();
  } else {
    if (state.current === MAX_SQUARE) state.current = MIN_SQUARE;
    state.pinned = null;
    state.timerId = setInterval(step, 260);
  }
  render();
});

dom.reset.addEventListener('click', () => {
  stopAutoPlay();
  state.pinned = null;
  state.current = MIN_SQUARE;
  render();
});

dom.board.addEventListener('click', (event) => {
  const cell = event.target.closest('.cell:not(:disabled)');
  if (!cell) return;
  const n = Number(cell.dataset.n);
  state.pinned = state.pinned === n ? null : n;
  state.hovered = null;
  render();
});

dom.board.addEventListener('pointerover', (event) => {
  if (event.pointerType !== 'mouse') return;
  const cell = event.target.closest('.cell:not(:disabled)');
  state.hovered = cell ? Number(cell.dataset.n) : null;
  renderDetail();
});

dom.board.addEventListener('pointerleave', () => {
  state.hovered = null;
  renderDetail();
});

document.addEventListener('keydown', (event) => {
  // Space on a focused button must press that button.
  const onButton = event.target.closest?.('button');
  if (event.key === 'ArrowRight' || (event.key === ' ' && !onButton)) {
    event.preventDefault();
    stopAutoPlay();
    step();
  }
});

buildLegend();
buildBoard();
render();
