(() => {
  'use strict';
  const { move, spawn, noMoves } = window.SignalShift;
  const grid = document.getElementById('grid');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const status = document.getElementById('status');
  const announcement = document.getElementById('announcement');
  const buttons = [...document.querySelectorAll('[data-direction]')];
  const restart = document.getElementById('restart');
  const storeKey = 'vyra-arcade-signal-shift-v1';
  const validTile = n => Number.isSafeInteger(n) && (n === 0 || (n >= 2 && Number.isInteger(Math.log2(n))));
  let board, score = 0, best = 0, over, won;
  const tiles = Array.from({ length: 16 }, () => {
    const el = document.createElement('div');
    el.className = 'tile';
    el.setAttribute('aria-hidden', 'true');
    grid.append(el);
    return el;
  });
  const save = () => {
    try { localStorage.setItem(storeKey, JSON.stringify({ board, score, best })); } catch {}
  };
  function render(fresh = null) {
    board.forEach((value, i) => {
      const tile = tiles[i];
      tile.textContent = value || '';
      tile.dataset.value = value;
      tile.toggleAttribute('data-large', value >= 2048);
      tile.classList.toggle('fresh', i === fresh);
    });
    scoreEl.textContent = score.toLocaleString();
    bestEl.textContent = best.toLocaleString();
    const rows = Array.from({ length: 4 }, (_, i) =>
      'Row ' + (i + 1) + ': ' + board.slice(4*i, 4*i + 4).map(value => value || 'empty').join(', '));
    grid.setAttribute('aria-label', 'Puzzle board. ' + rows.join('. ') + '.');
    status.textContent = over ? 'No moves left. Choose New game to play again.'
      : won ? '2048 reached! Keep going for a higher score.'
        : 'Merge matching tiles to make 2048.';
    buttons.forEach(button => { button.disabled = over; });
  }
  function freshGame() {
    board = Array(16).fill(0);
    score = 0;
    won = over = false;
    spawn(board);
    render(spawn(board));
    save();
  }
  function shift(direction) {
    if (over) return;
    const next = move(board, direction);
    if (!next.changed) return;
    const firstWin = !won && next.board.includes(2048);
    board = next.board;
    score += next.points;
    best = Math.max(best, score);
    const fresh = spawn(board);
    over = noMoves(board);
    won ||= firstWin;
    render(fresh);
    save();
    announcement.textContent = (firstWin ? '2048 reached! ' : '')
      + (over ? 'No moves left. ' : '')
      + 'Score ' + score + '. ' + grid.getAttribute('aria-label');
  }
  try {
    const old = JSON.parse(localStorage.getItem(storeKey));
    if (old && Number.isSafeInteger(old.best) && old.best >= 0) best = old.best;
    if (old && Array.isArray(old.board) && old.board.length === 16 && old.board.every(validTile)
        && old.board.some(Boolean) && Number.isSafeInteger(old.score) && old.score >= 0) {
      board = old.board;
      score = old.score;
      best = Math.max(score, best);
      won = board.some(value => value >= 2048);
      over = noMoves(board);
    }
  } catch {}
  if (board) render();
  else freshGame();
  restart.addEventListener('click', () => {
    freshGame();
    grid.focus({ preventScroll: true });
    announcement.textContent = 'New game. ' + grid.getAttribute('aria-label');
  });
  buttons.forEach(button => button.addEventListener('click', () => shift(button.dataset.direction)));
  const keys = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
    arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' };
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    const direction = keys[event.key.toLowerCase()];
    if (!direction || over) return;
    event.preventDefault();
    shift(direction);
  });
  let drag;
  grid.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    grid.setPointerCapture(event.pointerId);
  });
  grid.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y;
    drag = null;
    if (Math.max(Math.abs(x), Math.abs(y)) < 22) return;
    shift(Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down'));
  });
  grid.addEventListener('pointercancel', () => { drag = null; });
  grid.addEventListener('lostpointercapture', () => { drag = null; });
})();
