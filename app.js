import {
  MIN_SQUARE,
  MAX_SQUARE,
  calculateSquareState,
} from './riceEngine.js';

const SUPERSCRIPTS = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
};

function toSuperscript(num) {
  return String(num)
    .split('')
    .map((ch) => SUPERSCRIPTS[ch] || ch)
    .join('');
}

const SVG_GRAIN = `
  <svg width="14" height="20" viewBox="0 0 12 18" aria-hidden="true">
    <ellipse cx="6" cy="9" rx="3.8" ry="7.4" transform="rotate(-22 6 9)" fill="#fef3c7" stroke="#92400e" stroke-width="1.2"/>
    <ellipse cx="4.8" cy="7" rx="1.1" ry="3.2" transform="rotate(-22 4.8 7)" fill="#ffffff" opacity="0.9"/>
  </svg>
`;

const SVG_KILO_BAG = `
  <svg width="23" height="25" viewBox="0 0 26 28" aria-hidden="true">
    <path d="M8 6 L5.5 2 L10 3.5 L13 1.5 L16 3.5 L20.5 2 L18 6 Z" fill="#f59e0b" stroke="#78350f" stroke-width="1"/>
    <rect x="7.5" y="5.5" width="11" height="2.4" rx="1.2" fill="#dc2626"/>
    <path d="M5.5 7.5 C2.5 13, 3 22.5, 6.5 25.5 L19.5 25.5 C23 22.5, 23.5 13, 20.5 7.5 Z" fill="#d97706" stroke="#451a03" stroke-width="1.2"/>
    <rect x="6" y="12.5" width="14" height="8" rx="2" fill="#fffbeb"/>
    <text x="13" y="18.5" text-anchor="middle" font-size="6.4" font-weight="900" fill="#78350f">1 kg</text>
  </svg>
`;

function makeCrateSVG(bgHex, borderHex, badgeBg, label) {
  return `
    <svg width="24" height="24" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M6.5 8 L6.5 3.5 L10.5 3.5 L10.5 8 M19.5 8 L19.5 3.5 L23.5 3.5 L23.5 8" fill="none" stroke="${borderHex}" stroke-width="2.1" stroke-linecap="round"/>
      <rect x="4" y="8" width="22" height="18.5" rx="3.5" fill="${bgHex}" stroke="${borderHex}" stroke-width="1.4"/>
      <rect x="6.5" y="12.5" width="17" height="9" rx="2" fill="${badgeBg}"/>
      <text x="15" y="19.2" text-anchor="middle" font-size="6.7" font-weight="900" fill="#ffffff">${label}</text>
    </svg>
  `;
}

const SVG_TON_BAG = makeCrateSVG('#7c3aed', '#e9d5ff', '#2e1065', '1 T');
const SVG_KTON_BAG = makeCrateSVG('#059669', '#a7f3d0', '#064e3b', '1k T');
const SVG_MTON_BAG = makeCrateSVG('#e11d48', '#fecdd3', '#881337', '1M T');
const SVG_GTON_BAG = makeCrateSVG('#ea580c', '#fed7aa', '#7c2d12', '1B T');

/**
 * Progressive 1..9 visual counter across the 10 squares of each 1000x tier
 * so every single click visibly adds icons right up until compressing into the next unit.
 */
function progressiveCount(valueBigInt) {
  if (valueBigInt <= 1n) return 1;
  if (valueBigInt <= 2n) return 2;
  if (valueBigInt <= 4n) return 3;
  if (valueBigInt <= 8n) return 4;
  if (valueBigInt <= 18n) return 5;
  if (valueBigInt <= 40n) return 6;
  if (valueBigInt <= 150n) return 7;
  if (valueBigInt <= 400n) return 8;
  return 9;
}

function getVisualEncoding(data) {
  const { tier } = data.squareDisplay;
  const grains = data.squareGrains;
  const exp = data.exponent;

  if (tier === 'GRAINS') {
    const count = grains <= 8n ? Number(grains) : Math.min(9, 4 + Math.ceil((exp - 3) / 2.4));
    return { visualClass: 'visual-grains', count, html: SVG_GRAIN.repeat(count) };
  }

  if (tier === 'KG') {
    const wholeKg = grains / 60000n;
    const count = progressiveCount(wholeKg);
    return { visualClass: 'visual-kg', count, html: SVG_KILO_BAG.repeat(count) };
  }

  const wholeTons = grains / 60000000n;

  if (wholeTons < 1000n) {
    const count = progressiveCount(wholeTons);
    return { visualClass: 'visual-tons', count, html: SVG_TON_BAG.repeat(count) };
  }

  if (wholeTons < 1000000n) {
    const count = progressiveCount(wholeTons / 1000n);
    return { visualClass: 'visual-ktons', count, html: SVG_KTON_BAG.repeat(count) };
  }

  if (wholeTons < 1000000000n) {
    const count = progressiveCount(wholeTons / 1000000n);
    return { visualClass: 'visual-mtons', count, html: SVG_MTON_BAG.repeat(count) };
  }

  const count = progressiveCount(wholeTons / 1000000000n);
  return { visualClass: 'visual-gtons', count, html: SVG_GTON_BAG.repeat(count) };
}

function formatCompactCellLabel(data) {
  const { tier, valueFormatted, unit } = data.squareDisplay;
  if (tier === 'GRAINS') {
    return `${valueFormatted} ${unit}`;
  }
  if (tier === 'KG') {
    return `${valueFormatted} kg`;
  }
  const wholeTonsStr = valueFormatted.split('.')[0];
  if (wholeTonsStr === '1') {
    return '1 ton';
  }
  const parts = wholeTonsStr.split(',');
  if (parts.length >= 4) {
    return `${parts[0]}.${parts[1].slice(0, 1)}B tons`;
  }
  if (parts.length === 3) {
    return `${parts[0]}.${parts[1].slice(0, 1)}M tons`;
  }
  return `${wholeTonsStr} tons`;
}

const state = {
  currentSquare: 1,
  timerId: null,
  inspectedSquare: null,
};

const dom = {
  board: document.getElementById('chessboard'),
  legendItems: document.getElementById('legend-items'),
  legendHint: document.getElementById('legend-hint'),
  squareBadge: document.getElementById('square-badge'),
  formulaSquare: document.getElementById('formula-square'),
  squareReadout: document.getElementById('square-readout'),
  formulaTotal: document.getElementById('formula-total'),
  totalReadout: document.getElementById('total-readout'),
  btnReset: document.getElementById('btn-reset'),
  btnAuto: document.getElementById('btn-auto'),
  btnNext: document.getElementById('btn-next'),
};

const snapshots = [];
const visualEncodings = [];
for (let i = MIN_SQUARE; i <= MAX_SQUARE; i += 1) {
  const snap = calculateSquareState(i);
  snapshots.push(snap);
  visualEncodings.push(getVisualEncoding(snap));
}

const cellElements = [];
function buildLegend() {
  const entries = [
    { svg: SVG_GRAIN, text: '1 Grain' },
    { svg: SVG_KILO_BAG, text: '1 kg Sack (60k grains)' },
    { svg: SVG_TON_BAG, text: '1 Ton (1,000 kg)' },
    { svg: SVG_KTON_BAG, text: '1k Tons' },
    { svg: SVG_MTON_BAG, text: '1M Tons' },
    { svg: SVG_GTON_BAG, text: '1B Tons' },
  ];

  dom.legendItems.innerHTML = entries
    .map((item) => `<span class="legend-pill">${item.svg} ${item.text}</span>`)
    .join('');
}

function buildChessboard() {
  const fragment = document.createDocumentFragment();

  for (let i = MIN_SQUARE; i <= MAX_SQUARE; i += 1) {
    const row = Math.floor((i - 1) / 8);
    const col = (i - 1) % 8;
    const isDark = (row + col) % 2 === 1;
    const data = snapshots[i - 1];
    const vis = visualEncodings[i - 1];
    const powLabel = `2${toSuperscript(data.exponent)}`;
    const grainWord = data.squareGrains === 1n ? 'grain' : 'grains';

    const cell = document.createElement('div');
    cell.className = `board-cell ${isDark ? 'is-dark' : 'is-light'} ${vis.visualClass}`;
    cell.dataset.square = String(i);
    cell.setAttribute('role', 'gridcell');
    cell.setAttribute('aria-label', `Block ${i}: ${data.squareDisplay.rawGrainsFormatted} ${grainWord}`);

    cell.innerHTML = `
      <span class="cell-index">${i}</span>
      <div class="cargo-visual count-${vis.count}" aria-hidden="true"></div>
      <span class="cell-label"></span>
      <div class="cell-hover-card" aria-hidden="true">
        <span class="hover-pow">${powLabel}</span>
        <span class="hover-grains-num">${data.squareDisplay.rawGrainsFormatted}</span>
        <span class="hover-grains-unit">${grainWord}</span>
      </div>
    `;

    fragment.appendChild(cell);
    cellElements.push(cell);
  }

  dom.board.appendChild(fragment);
}

function stopAutoPlay() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function toggleAutoPlay() {
  if (state.timerId !== null) {
    stopAutoPlay();
    render({ shouldScroll: false });
    return;
  }
  if (state.currentSquare >= MAX_SQUARE) {
    state.currentSquare = MIN_SQUARE;
  }
  state.timerId = setInterval(() => {
    if (state.currentSquare >= MAX_SQUARE) {
      stopAutoPlay();
      render({ shouldScroll: true });
      return;
    }
    state.currentSquare += 1;
    render({ shouldScroll: true });
  }, 260);
  render({ shouldScroll: false });
}

function render({ shouldScroll = true } = {}) {
  const n = state.currentSquare;
  const currentData = snapshots[n - 1];
  const isBoardFull = n === MAX_SQUARE;
  const isPlaying = state.timerId !== null;

  for (let i = MIN_SQUARE; i <= MAX_SQUARE; i += 1) {
    const cell = cellElements[i - 1];
    const data = snapshots[i - 1];
    const vis = visualEncodings[i - 1];
    const visited = i <= n;
    const active = i === n;
    const inspected = visited && state.inspectedSquare === i;

    cell.classList.toggle('is-visited', visited);
    cell.classList.toggle('is-active', active);
    cell.classList.toggle('is-inspected', inspected);

    const visualBox = cell.querySelector('.cargo-visual');
    const labelBox = cell.querySelector('.cell-label');

    if (visited) {
      if (!visualBox.dataset.filled) {
        visualBox.innerHTML = vis.html;
        labelBox.textContent = formatCompactCellLabel(data);
        visualBox.dataset.filled = 'true';
        visualBox.classList.add('animate-in');
      }
    } else if (visualBox.dataset.filled) {
      visualBox.innerHTML = '';
      labelBox.textContent = '';
      delete visualBox.dataset.filled;
      visualBox.classList.remove('animate-in');
    }
  }

  dom.squareBadge.textContent = `${n} / ${MAX_SQUARE}`;
  dom.formulaSquare.textContent = `2${toSuperscript(currentData.exponent)}`;
  dom.squareReadout.textContent = `${currentData.squareDisplay.valueFormatted} ${currentData.squareDisplay.unit}`;

  dom.formulaTotal.textContent = `2${toSuperscript(n)} − 1`;
  dom.totalReadout.textContent = `${currentData.cumulativeDisplay.valueFormatted} ${currentData.cumulativeDisplay.unit}`;

  dom.btnReset.disabled = n === MIN_SQUARE && !isPlaying;
  dom.btnAuto.classList.toggle('is-playing', isPlaying);
  dom.btnAuto.textContent = isPlaying ? '⏸ Pause' : '▶ Auto';
  dom.btnNext.disabled = isBoardFull;
  dom.btnNext.textContent = isBoardFull ? 'Board Complete (64/64)' : 'Next Block (×2) →';

  if (shouldScroll) {
    const activeCell = cellElements[n - 1];
    activeCell.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }
}

function advanceOneBlock() {
  stopAutoPlay();
  state.inspectedSquare = null;
  if (state.currentSquare < MAX_SQUARE) {
    state.currentSquare += 1;
    render({ shouldScroll: true });
  }
}

function resetBoard() {
  stopAutoPlay();
  state.inspectedSquare = null;
  state.currentSquare = MIN_SQUARE;
  render({ shouldScroll: true });
}

dom.board.addEventListener('click', (event) => {
  const cell = event.target.closest('.board-cell.is-visited');
  if (!cell) return;
  const sq = Number(cell.dataset.square);
  state.inspectedSquare = state.inspectedSquare === sq ? null : sq;
  render({ shouldScroll: false });
});

dom.btnNext.addEventListener('click', advanceOneBlock);
dom.btnAuto.addEventListener('click', toggleAutoPlay);
dom.btnReset.addEventListener('click', resetBoard);

document.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight' || event.key === ' ') {
    event.preventDefault();
    advanceOneBlock();
  }
});

buildLegend();
buildChessboard();
render({ shouldScroll: false });
