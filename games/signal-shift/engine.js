/* Signal Shift's pure 4×4 board rules. */
(function () {
  'use strict';
  const SIZE = 4;
  const directions = ['left', 'right', 'up', 'down'];
  function move(board, direction) {
    const next = Array(16).fill(0);
    let points = 0;
    for (let line = 0; line < SIZE; line++) {
      let indices = Array.from({ length: SIZE }, (_, i) =>
        direction === 'left' || direction === 'right' ? line * SIZE + i : i * SIZE + line);
      if (direction === 'right' || direction === 'down') indices.reverse();
      const tiles = indices.map(i => board[i]).filter(Boolean);
      const merged = [];
      for (let i = 0; i < tiles.length; i++) {
        if (tiles[i] === tiles[i + 1]) {
          points += tiles[i] * 2;
          merged.push(tiles[i++] * 2);
        } else merged.push(tiles[i]);
      }
      merged.forEach((value, i) => { next[indices[i]] = value; });
    }
    return { board: next, points, changed: next.some((value, i) => value !== board[i]) };
  }
  function spawn(board, random = Math.random) {
    const empty = board.flatMap((value, i) => value === 0 ? [i] : []);
    if (!empty.length) return null;
    const idx = empty[Math.floor(random() * empty.length)];
    board[idx] = random() < .9 ? 2 : 4;
    return idx;
  }
  function noMoves(board) {
    return !board.includes(0) && directions.every(direction => !move(board, direction).changed);
  }
  const api = { move, spawn, noMoves };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SignalShift = api;
})();
