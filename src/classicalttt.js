export const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createClassicalTtt() {
  return {
    board: new Array(9).fill(null),
    player: "X",
    turn: 1,
    history: [],
    gameOver: false,
    result: null,
  };
}

function evaluate(board) {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  if (board.every(Boolean)) return { winner: null, line: null };
  return null;
}

export function placeClassicalTtt(game, cell) {
  if (game.gameOver || game.board[cell]) return game;
  const board = [...game.board];
  board[cell] = game.player;
  const outcome = evaluate(board);
  const next = {
    ...game,
    board,
    turn: game.turn + 1,
    player: game.player === "X" ? "O" : "X",
    history: [...game.history, { player: game.player, cell, turn: game.turn }],
  };
  if (outcome) {
    next.gameOver = true;
    next.result = outcome;
  }
  return next;
}
