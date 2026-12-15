const STORAGE_KEY = 'little-bingo-card';
const CENTER_TILE_INDEX = 12;
const DEFAULT_CELLS = Array.from({ length: 25 }, (_, index) =>
  index === CENTER_TILE_INDEX ? 'BINGO' : ''
);
const card = document.querySelector('#bingo-card');
const fitContext = document.createElement('canvas').getContext('2d');
const modeToggle = document.querySelector('#mode-toggle');
const clearButton = document.querySelector('#clear-card');
const helperText = document.querySelector('#helper-text');
const markedTiles = new Set();
let isPlaying = false;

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
      markedTiles.delete(index);
      tile.classList.remove('is-correct');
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
    const isMarked = markedTiles.has(index);
    textarea.readOnly = isPlaying;
    textarea.tabIndex = isPlaying ? -1 : 0;
    tile.classList.toggle('is-correct', isMarked);

    if (isPlaying) {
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
  });
}

modeToggle.addEventListener('click', () => {
  isPlaying = !isPlaying;
  if (!isPlaying) {
    markedTiles.clear();
  }
  updatePlayMode();
  if (isPlaying) {
    card.querySelector('.tile').focus();
  }
});

function toggleTile(tile) {
  const index = Number(tile.dataset.index);
  if (markedTiles.has(index)) {
    markedTiles.delete(index);
  } else {
    markedTiles.add(index);
  }
  updatePlayMode();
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
  renderCard(DEFAULT_CELLS);
  saveCells();
  card.querySelector('textarea').focus();
});

const resizeObserver = new ResizeObserver(() => {
  card.querySelectorAll('textarea').forEach(fitText);
});
resizeObserver.observe(card);

renderCard(readSavedCells());
