const STORAGE_KEY = 'little-bingo-card';
const CENTER_TILE_INDEX = 12;
const DEFAULT_CELLS = Array.from({ length: 25 }, (_, index) =>
  index === CENTER_TILE_INDEX ? 'BINGO' : ''
);
const card = document.querySelector('#bingo-card');
const fitContext = document.createElement('canvas').getContext('2d');
const modeToggle = document.querySelector('#mode-toggle');
const clearButton = document.querySelector('#clear-card');
const saveButton = document.querySelector('#save-card');
const loadButton = document.querySelector('#load-card');
const loadFileInput = document.querySelector('#load-file');
const helperText = document.querySelector('#helper-text');
const bingoOverlay = document.querySelector('#bingo-overlay');
const fireworks = document.querySelector('#fireworks');
const continueButton = document.querySelector('#continue-button');
const bingoCountElement = document.querySelector('#bingo-count');
const markedTiles = new Set();
const acknowledgedWins = new Set();
let isPlaying = false;
let bingoCount = 0;
markedTiles.add(CENTER_TILE_INDEX);

function setBingoCount(count) {
  bingoCount = Math.max(0, count);
  bingoCountElement.textContent = String(bingoCount);
}

function readSavedCells() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved) && saved.length === 25 && saved.every((cell) => typeof cell === 'string')) {
      if (saved[CENTER_TILE_INDEX] === 'FREE SPACE') {
        saved[CENTER_TILE_INDEX] = 'BINGO';
      }
      return saved;
    }
  } catch (error) {
    console.warn('Could not load the saved bingo card.', error);
  }
  return [...DEFAULT_CELLS];
}

function measureTextLayout(text, size, width, fontWeight, fontFamily) {
  fitContext.font = `${fontWeight} ${size}px ${fontFamily}`;
  const spaceWidth = fitContext.measureText(' ').width;
  let lineCount = 0;
  let widestWord = 0;

  text.split('\n').forEach((paragraph) => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lineCount += 1;
      return;
    }

    let lineWidth = 0;
    words.forEach((word) => {
      const wordWidth = fitContext.measureText(word).width;
      widestWord = Math.max(widestWord, wordWidth);

      if (lineWidth === 0) {
        lineWidth = wordWidth;
      } else if (lineWidth + spaceWidth + wordWidth <= width) {
        lineWidth += spaceWidth + wordWidth;
      } else {
        lineCount += 1;
        lineWidth = wordWidth;
      }
    });
    lineCount += 1;
  });

  return { lineCount, widestWord };
}

function fitText(textarea) {
  textarea.style.paddingTop = '';
  textarea.style.paddingBottom = '';
  const style = getComputedStyle(textarea);
  const placeholderStyle = getComputedStyle(textarea, '::placeholder');
  const isPlaceholder = textarea.value.length === 0;
  const text = isPlaceholder ? textarea.placeholder : textarea.value;
  const fontWeight = isPlaceholder ? placeholderStyle.fontWeight : style.fontWeight;
  const fontFamily = style.fontFamily;
  const lineHeightRatio = parseFloat(style.lineHeight) / parseFloat(style.fontSize);
  const basePadding = parseFloat(style.paddingTop);
  const contentWidth = textarea.clientWidth -
    parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const contentHeight = textarea.clientHeight - basePadding * 2;
  let low = isPlaceholder ? 6 : 4;
  let high = isPlaceholder ? 12 : 34;
  let best = low;
  let bestLineCount = 1;

  while (low <= high) {
    const size = Math.floor((low + high) / 2);
    const layout = measureTextLayout(text, size, contentWidth, fontWeight, fontFamily);
    const fits = layout.widestWord <= contentWidth &&
      layout.lineCount * size * lineHeightRatio <= contentHeight;

    if (fits) {
      best = size;
      bestLineCount = layout.lineCount;
      low = size + 1;
    } else {
      high = size - 1;
    }
  }

  const lineHeight = best * lineHeightRatio;
  const verticalPadding = Math.max(
    basePadding,
    (textarea.clientHeight - bestLineCount * lineHeight) / 2
  );
  if (isPlaceholder) {
    textarea.style.setProperty('--placeholder-size', `${best}px`);
  } else {
    textarea.style.fontSize = `${best}px`;
    textarea.style.removeProperty('--placeholder-size');
  }
  textarea.style.paddingTop = `${verticalPadding}px`;
  textarea.style.paddingBottom = `${verticalPadding}px`;
}

function saveCells() {
  const cells = [...card.querySelectorAll('textarea')].map((textarea) => textarea.value);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cells));
  } catch (error) {
    console.warn('Could not save the bingo card on this device.', error);
  }
}

function renderCard(cells) {
  card.replaceChildren();

  cells.forEach((value, index) => {
    const tile = document.createElement('div');
    tile.className = `tile${index === CENTER_TILE_INDEX ? ' is-center' : ''}`;
    tile.dataset.index = String(index);

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.placeholder = 'Add text';
    textarea.maxLength = 180;
    textarea.wrap = 'soft';
    textarea.setAttribute('aria-label', `Bingo square ${index + 1}`);
    textarea.addEventListener('input', () => {
      if (index !== CENTER_TILE_INDEX) {
        markedTiles.delete(index);
        tile.classList.remove('is-correct');
      }
      fitText(textarea);
      saveCells();
    });

    tile.append(textarea);
    card.append(tile);
  });

  card.querySelectorAll('textarea').forEach(fitText);
  updatePlayMode();
}

function updatePlayMode() {
  card.classList.toggle('is-playing', isPlaying);
  card.parentElement.setAttribute('aria-label', isPlaying ? 'Bingo card in play' : 'Editable bingo card');
  modeToggle.textContent = isPlaying ? 'Edit card' : 'Done designing';
  clearButton.hidden = isPlaying;
  helperText.textContent = isPlaying
    ? 'Click a square to mark it correct. Click again to unmark it.'
    : 'Click any square to add your text. Longer phrases automatically shrink to fit.';

  card.querySelectorAll('.tile').forEach((tile) => {
    const index = Number(tile.dataset.index);
    const textarea = tile.querySelector('textarea');
    const isMarked = index === CENTER_TILE_INDEX || markedTiles.has(index);
    const isCenter = index === CENTER_TILE_INDEX;
    textarea.readOnly = isPlaying;
    textarea.tabIndex = isPlaying ? -1 : 0;
    tile.classList.toggle('is-correct', isMarked);

    if (isPlaying && !isCenter) {
      tile.setAttribute('role', 'button');
      tile.setAttribute('aria-pressed', String(isMarked));
      tile.setAttribute('aria-label', `Bingo square ${index + 1}${isMarked ? ', marked correct' : ''}`);
      tile.tabIndex = 0;
    } else {
      tile.removeAttribute('role');
      tile.removeAttribute('aria-pressed');
      tile.removeAttribute('aria-label');
      tile.tabIndex = -1;
    }

    if (isCenter) {
      tile.classList.add('is-center-free');
      tile.classList.remove('is-correct');
    }
  });
}

modeToggle.addEventListener('click', () => {
  isPlaying = !isPlaying;
  if (!isPlaying) {
    markedTiles.clear();
    markedTiles.add(CENTER_TILE_INDEX);
    acknowledgedWins.clear();
    setBingoCount(0);
    bingoOverlay.hidden = true;
  }
  if (isPlaying) {
    setBingoCount(0);
  }
  updatePlayMode();
  if (isPlaying) {
    card.querySelector('.tile').focus();
  }
});

function getWinningPatterns() {
  const wins = [];

  for (let row = 0; row < 5; row += 1) {
    const pattern = Array.from({ length: 5 }, (_, column) => row * 5 + column);
    if (pattern.every((index) => markedTiles.has(index))) {
      wins.push(`row-${row}`);
    }
  }

  for (let column = 0; column < 5; column += 1) {
    const pattern = Array.from({ length: 5 }, (_, row) => row * 5 + column);
    if (pattern.every((index) => markedTiles.has(index))) {
      wins.push(`column-${column}`);
    }
  }

  const firstDiagonal = [0, 6, 12, 18, 24];
  const secondDiagonal = [4, 8, 12, 16, 20];
  if (firstDiagonal.every((index) => markedTiles.has(index))) {
    wins.push('diagonal-main');
  }
  if (secondDiagonal.every((index) => markedTiles.has(index))) {
    wins.push('diagonal-anti');
  }

  return wins;
}

function createFireworks() {
  const colors = ['#ff7658', '#ffd166', '#70c1a2', '#91baff', '#f6a5c0'];
  fireworks.replaceChildren();

  for (let index = 0; index < 20; index += 1) {
    const spark = document.createElement('span');
    spark.className = 'spark';
    spark.style.setProperty('--left', `${5 + Math.random() * 90}%`);
    spark.style.setProperty('--top', `${8 + Math.random() * 82}%`);
    spark.style.setProperty('--size', `${4 + Math.random() * 5}px`);
    spark.style.setProperty('--color', colors[index % colors.length]);
    spark.style.setProperty('--delay', `${(Math.random() * 1.2).toFixed(2)}s`);
    fireworks.append(spark);
  }
}

function showBingo() {
  if (!bingoOverlay.hidden) return;
  createFireworks();
  bingoOverlay.hidden = false;
  continueButton.focus();
}

continueButton.addEventListener('click', () => {
  bingoOverlay.hidden = true;
  getWinningPatterns().forEach((pattern) => acknowledgedWins.add(pattern));
  if (isPlaying) {
    card.querySelector('.tile[aria-pressed="true"]')?.focus() ||
      card.querySelector('.tile')?.focus();
  }
});

function toggleTile(tile) {
  const index = Number(tile.dataset.index);
  if (index === CENTER_TILE_INDEX) return;
  const previousPatterns = getWinningPatterns();

  if (markedTiles.has(index)) {
    markedTiles.delete(index);
  } else {
    markedTiles.add(index);
  }
  updatePlayMode();

  const activePatterns = getWinningPatterns();
  let newlyCompleted = false;

  previousPatterns.forEach((pattern) => {
    if (!activePatterns.includes(pattern)) {
      setBingoCount(bingoCount - 1);
      acknowledgedWins.delete(pattern);
    }
  });

  activePatterns.forEach((pattern) => {
    if (!previousPatterns.includes(pattern)) {
      setBingoCount(bingoCount + 1);
      newlyCompleted = true;
    }
  });

  const winningPattern = activePatterns.find((pattern) => newlyCompleted && !acknowledgedWins.has(pattern));
  if (isPlaying && winningPattern) {
    showBingo();
  }
}

card.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (isPlaying && tile && card.contains(tile)) {
    toggleTile(tile);
  }
});

card.addEventListener('keydown', (event) => {
  const tile = event.target.closest('.tile');
  if (isPlaying && tile && card.contains(tile) && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    toggleTile(tile);
  }
});

clearButton.addEventListener('click', () => {
  markedTiles.clear();
  markedTiles.add(CENTER_TILE_INDEX);
  acknowledgedWins.clear();
  setBingoCount(0);
  renderCard(DEFAULT_CELLS);
  saveCells();
  card.querySelector('textarea').focus();
});

function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function saveCardCsv() {
  const cells = [...card.querySelectorAll('textarea')].map((textarea) => textarea.value);
  const rows = ['Tile,Text', ...cells.map((text, index) =>
    `${index + 1},${csvEscape(text)}`
  )];
  const csv = `\uFEFF${rows.join('\r\n')}\r\n`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `little-bingo-${date}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  helperText.textContent = 'Your bingo card CSV has been saved.';
  window.setTimeout(updatePlayMode, 2200);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === '"') {
      if (insideQuotes && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === ',' && !insideQuotes) {
      row.push(field);
      field = '';
    } else if ((character === '\r' || character === '\n') && !insideQuotes) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  row.push(field);
  if (row.some((value) => value !== '')) rows.push(row);
  return rows;
}

function extractCellsFromCsv(csvText) {
  const rows = parseCsv(csvText.replace(/^\uFEFF/, '').trim());
  if (rows.length === 0) return null;

  let dataRows = rows;
  if (/^tile$/i.test(rows[0][0]?.trim()) && /^text$/i.test(rows[0][1]?.trim())) {
    dataRows = rows.slice(1);
  }

  let cells;
  if (dataRows.length === 25 && dataRows.every((row) => row.length >= 2)) {
    const byTile = new Map();
    dataRows.forEach((row) => {
      const index = Number.parseInt(row[0], 10);
      if (Number.isInteger(index) && index >= 1 && index <= 25) {
        byTile.set(index - 1, row.slice(1).join(','));
      }
    });
    if (byTile.size === 25) {
      cells = Array.from({ length: 25 }, (_, index) => byTile.get(index) ?? '');
    }
  } else if (dataRows.length === 25 && dataRows.every((row) => row.length === 1)) {
    cells = dataRows.map((row) => row[0]);
  }

  if (!cells) return null;
  cells[CENTER_TILE_INDEX] = 'BINGO';
  return cells;
}

async function loadCardCsv(file) {
  if (!file) return;

  try {
    const csvText = await file.text();
    const cells = extractCellsFromCsv(csvText);
    if (!cells) throw new Error('The CSV must contain 25 bingo tiles.');

    isPlaying = false;
    markedTiles.clear();
    markedTiles.add(CENTER_TILE_INDEX);
    acknowledgedWins.clear();
    setBingoCount(0);
    bingoOverlay.hidden = true;
    renderCard(cells);
    saveCells();
    helperText.textContent = 'CSV loaded successfully.';
    window.setTimeout(updatePlayMode, 2200);
  } catch (error) {
    helperText.textContent = error.message || 'Could not load that CSV file.';
    window.setTimeout(updatePlayMode, 3200);
  } finally {
    loadFileInput.value = '';
  }
}

saveButton.addEventListener('click', saveCardCsv);
loadButton.addEventListener('click', () => loadFileInput.click());
loadFileInput.addEventListener('change', (event) => loadCardCsv(event.target.files[0]));

const resizeObserver = new ResizeObserver(() => {
  card.querySelectorAll('textarea').forEach(fitText);
});
resizeObserver.observe(card);

renderCard(readSavedCells());
