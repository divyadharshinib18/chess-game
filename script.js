// Basic Chess implementation in vanilla JavaScript
// ------------------------------------------------
// Features:
// - Standard 8x8 board with Unicode pieces
// - Correct initial setup
// - Turn-based play (White vs Black, same device)
// - Legal move generation for all pieces
// - Check and simple checkmate detection
// - Highlight: selected piece, legal moves, captures, king in check, last move

const boardElement = document.getElementById("chessboard");
const turnIndicator = document.getElementById("turn-indicator");
const gameStatus = document.getElementById("game-status");
const resetBtn = document.getElementById("reset-btn");

// Piece representation:
// { type: 'p'|'r'|'n'|'b'|'q'|'k', color: 'white'|'black', hasMoved: boolean }

let board = [];
let currentTurn = "white";
let selectedSquare = null; // {row, col}
let legalMoves = []; // array of {from: {r,c}, to: {r,c}}
let gameOver = false;
let lastMove = null; // {from: {r,c}, to: {r,c}}

const pieceSymbols = {
  white: {
    k: "♔",
    q: "♕",
    r: "♖",
    b: "♗",
    n: "♘",
    p: "♙",
  },
  black: {
    k: "♚",
    q: "♛",
    r: "♜",
    b: "♝",
    n: "♞",
    p: "♟",
  },
};

// ----- Initialization -----

function createEmptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}

function setupInitialPosition() {
  board = createEmptyBoard();

  // Place pawns
  for (let c = 0; c < 8; c++) {
    board[6][c] = { type: "p", color: "white", hasMoved: false };
    board[1][c] = { type: "p", color: "black", hasMoved: false };
  }

  // Helper to place back rank
  function placeBackRank(row, color) {
    const order = ["r", "n", "b", "q", "k", "b", "n", "r"];
    for (let c = 0; c < 8; c++) {
      board[row][c] = { type: order[c], color, hasMoved: false };
    }
  }

  placeBackRank(7, "white");
  placeBackRank(0, "black");

  currentTurn = "white";
  selectedSquare = null;
  legalMoves = [];
  gameOver = false;
  lastMove = null;
  updateTurnIndicator();
  setStatus("");
}

// ----- Rendering -----

function renderBoard() {
  boardElement.innerHTML = "";

  // rows 0..7 from Black's side; visually we'll show rank 8 at top (row 0)
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const square = document.createElement("div");
      square.classList.add("square");

      const isLight = (r + c) % 2 === 0;
      square.classList.add(isLight ? "light" : "dark");

      square.dataset.row = r;
      square.dataset.col = c;

      const piece = board[r][c];
      if (piece) {
        square.textContent = pieceSymbols[piece.color][piece.type];
        square.classList.add(`piece-${piece.color}`);
      }

      boardElement.appendChild(square);
    }
  }

  applyHighlights();
}

function applyHighlights() {
  const squares = boardElement.querySelectorAll(".square");

  squares.forEach((sq) => {
    sq.classList.remove(
      "selected",
      "valid-move",
      "capture",
      "in-check",
      "last-move"
    );
  });

  // Selected square
  if (selectedSquare) {
    const idx = selectedSquare.row * 8 + selectedSquare.col;
    squares[idx].classList.add("selected");
  }

  // Legal moves
  const movesFromSelected = legalMoves.filter(
    (m) =>
      selectedSquare &&
      m.from.row === selectedSquare.row &&
      m.from.col === selectedSquare.col
  );
  for (const move of movesFromSelected) {
    const idx = move.to.row * 8 + move.to.col;
    const sq = squares[idx];
    sq.classList.add("valid-move");
    if (board[move.to.row][move.to.col]) {
      sq.classList.add("capture");
    }
  }

  // King in check
  const colorInCheck = currentTurn;
  if (isKingInCheck(colorInCheck)) {
    const kingPos = findKing(colorInCheck);
    if (kingPos) {
      const idx = kingPos.row * 8 + kingPos.col;
      squares[idx].classList.add("in-check");
    }
  }

  // Last move highlighting
  if (lastMove) {
    const fromIdx = lastMove.from.row * 8 + lastMove.from.col;
    const toIdx = lastMove.to.row * 8 + lastMove.to.col;
    squares[fromIdx].classList.add("last-move");
    squares[toIdx].classList.add("last-move");
  }
}

// ----- Turn / status helpers -----

function updateTurnIndicator() {
  turnIndicator.textContent = `Turn: ${capitalize(currentTurn)}`;
}

function setStatus(text) {
  gameStatus.textContent = text;
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ----- Move generation & validation -----

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(srcBoard = board) {
  return srcBoard.map((row) =>
    row.map((p) => (p ? { type: p.type, color: p.color, hasMoved: p.hasMoved } : null))
  );
}

// Return position of king of given color
function findKing(color, b = board) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (p && p.type === "k" && p.color === color) {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

// Generate pseudo-legal moves (ignoring check) for a piece at (r, c)
function generatePieceMoves(r, c, b = board) {
  const piece = b[r][c];
  if (!piece) return [];

  const moves = [];
  const { type, color } = piece;
  const dir = color === "white" ? -1 : 1; // pawns: white moves up (towards row 0), black down

  const addMoveIfValid = (nr, nc) => {
    if (!inBounds(nr, nc)) return;
    const target = b[nr][nc];
    if (!target || target.color !== color) {
      moves.push({ from: { row: r, col: c }, to: { row: nr, col: nc } });
    }
  };

  switch (type) {
    case "p": {
      const startRow = color === "white" ? 6 : 1;

      // One step forward
      const fr1 = r + dir;
      if (inBounds(fr1, c) && !b[fr1][c]) {
        addMoveIfValid(fr1, c);
        // Two steps from starting rank
        const fr2 = r + 2 * dir;
        if (r === startRow && !b[fr2][c]) {
          addMoveIfValid(fr2, c);
        }
      }

      // Captures
      const captureCols = [c - 1, c + 1];
      for (const cc of captureCols) {
        const nr = r + dir;
        if (!inBounds(nr, cc)) continue;
        const target = b[nr][cc];
        if (target && target.color !== color) {
          addMoveIfValid(nr, cc);
        }
      }

      // (No en passant or promotion rules here; keep it basic)
      break;
    }

    case "r": {
      // Rook: straight lines
      const directions = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of directions) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = b[nr][nc];
          if (!target) {
            addMoveIfValid(nr, nc);
          } else {
            if (target.color !== color) addMoveIfValid(nr, nc);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case "b": {
      // Bishop: diagonals
      const directions = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ];
      for (const [dr, dc] of directions) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = b[nr][nc];
          if (!target) {
            addMoveIfValid(nr, nc);
          } else {
            if (target.color !== color) addMoveIfValid(nr, nc);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case "q": {
      // Queen: rook + bishop
      const directions = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ];
      for (const [dr, dc] of directions) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = b[nr][nc];
          if (!target) {
            addMoveIfValid(nr, nc);
          } else {
            if (target.color !== color) addMoveIfValid(nr, nc);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case "n": {
      // Knight: L-shapes
      const jumps = [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ];
      for (const [dr, dc] of jumps) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = b[nr][nc];
        if (!target || target.color !== color) {
          addMoveIfValid(nr, nc);
        }
      }
      break;
    }

    case "k": {
      // King: one step in any direction (no castling for simplicity)
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = b[nr][nc];
          if (!target || target.color !== color) {
            addMoveIfValid(nr, nc);
          }
        }
      }
      break;
    }
  }

  return moves;
}

// Returns all pseudo-legal moves for color
function generateAllMovesForColor(color, b = board) {
  const moves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p.color !== color) continue;
      moves.push(...generatePieceMoves(r, c, b));
    }
  }
  return moves;
}

// Check if color's king is in check on board b
function isKingInCheck(color, b = board) {
  const kingPos = findKing(color, b);
  if (!kingPos) return false; // Should not happen in normal play

  const opponent = color === "white" ? "black" : "white";
  const opponentMoves = generateAllMovesForColor(opponent, b);

  return opponentMoves.some(
    (m) => m.to.row === kingPos.row && m.to.col === kingPos.col
  );
}

// Check if color is checkmated (simple definition: in check and has no legal moves)
function isCheckmate(color) {
  if (!isKingInCheck(color)) return false;

  const legal = generateLegalMovesForColor(color);
  return legal.length === 0;
}

// Generate fully legal moves for a given color (do not leave king in check)
function generateLegalMovesForColor(color) {
  const moves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;

      const pseudo = generatePieceMoves(r, c, board);
      for (const mv of pseudo) {
        const bCopy = cloneBoard();

        // Apply move to clone
        const movingPiece = bCopy[mv.from.row][mv.from.col];
        bCopy[mv.from.row][mv.from.col] = null;
        bCopy[mv.to.row][mv.to.col] = {
          ...movingPiece,
          hasMoved: true,
        };

        if (!isKingInCheck(color, bCopy)) {
          moves.push(mv);
        }
      }
    }
  }
  return moves;
}

// For the selected square, compute its legal moves
function updateLegalMovesForSelected() {
  if (!selectedSquare) {
    legalMoves = [];
    return;
  }
  const piece = board[selectedSquare.row][selectedSquare.col];
  if (!piece) {
    legalMoves = [];
    return;
  }

  const legalForColor = generateLegalMovesForColor(piece.color);
  legalMoves = legalForColor.filter(
    (m) =>
      m.from.row === selectedSquare.row && m.from.col === selectedSquare.col
  );
}

// ----- Applying a move -----

function applyMove(move) {
  const { from, to } = move;
  const movingPiece = board[from.row][from.col];
  const target = board[to.row][to.col];

  // Perform move
  board[from.row][from.col] = null;
  board[to.row][to.col] = {
    ...movingPiece,
    hasMoved: true,
  };

  lastMove = { from: { ...from }, to: { ...to } };

  // Very simple pawn promotion: auto-promote to queen when reaching last rank
  if (movingPiece.type === "p") {
    if (movingPiece.color === "white" && to.row === 0) {
      board[to.row][to.col].type = "q";
    } else if (movingPiece.color === "black" && to.row === 7) {
      board[to.row][to.col].type = "q";
    }
  }

  // Reset selection and legal moves
  selectedSquare = null;
  legalMoves = [];

  // Switch turn
  currentTurn = currentTurn === "white" ? "black" : "white";
  updateTurnIndicator();

  // Check for check / checkmate on the new player
  const colorToMove = currentTurn;
  if (isKingInCheck(colorToMove)) {
    if (isCheckmate(colorToMove)) {
      setStatus(`Checkmate! ${capitalize(colorToMove === "white" ? "black" : "white")} wins.`);
      gameOver = true;
    } else {
      setStatus(`${capitalize(colorToMove)} is in check.`);
    }
  } else {
    // Very basic stalemate detection (optional): no legal moves and not in check
    const legalNow = generateLegalMovesForColor(colorToMove);
    if (legalNow.length === 0) {
      setStatus("Stalemate. Draw.");
      gameOver = true;
    } else {
      setStatus("");
    }
  }
}

// ----- UI Interaction -----

function onSquareClick(e) {
  if (gameOver) return;
  const sq = e.target.closest(".square");
  if (!sq) return;

  const row = parseInt(sq.dataset.row, 10);
  const col = parseInt(sq.dataset.col, 10);
  const clickedPiece = board[row][col];

  // If we currently have a selected piece and user clicks a legal destination, move it
  if (selectedSquare) {
    const chosenMove = legalMoves.find(
      (m) => m.to.row === row && m.to.col === col
    );

    if (chosenMove) {
      applyMove(chosenMove);
      renderBoard();
      return;
    }
  }

  // Otherwise, either select a piece or clear selection
  if (clickedPiece && clickedPiece.color === currentTurn) {
    selectedSquare = { row, col };
    updateLegalMovesForSelected();
  } else {
    selectedSquare = null;
    legalMoves = [];
  }

  applyHighlights();
}

// ----- Reset / Init -----

function resetGame() {
  setupInitialPosition();
  renderBoard();
}

boardElement.addEventListener("click", onSquareClick);
resetBtn.addEventListener("click", resetGame);

// Start game on load
setupInitialPosition();
renderBoard();

