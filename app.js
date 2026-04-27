/* Darts Checkout Noughts & Crosses
   Local two-player PWA game. Scores and preferences are saved locally. */

const DIFFICULTIES = {
  beginner: { label: "Beginner", scores: range(2, 40) },
  easy: { label: "Easy", scores: range(41, 80) },
  medium: { label: "Medium", scores: range(81, 120) },
  hard: { label: "Hard", scores: range(121, 170) },
  expert: {
    label: "Expert",
    scores: [131, 133, 135, 137, 139, 141, 143, 145, 147, 149, 151, 153, 155, 157, 161, 164, 167, 170]
  }
};

const STORAGE_KEY = "dartsCheckoutNoughtsCrosses.v1";
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

const boardEl = document.querySelector("#board");
const difficultySelect = document.querySelector("#difficultySelect");
const turnText = document.querySelector("#turnText");
const messageText = document.querySelector("#messageText");
const missButton = document.querySelector("#missButton");
const newGameButton = document.querySelector("#newGameButton");
const resetScoresButton = document.querySelector("#resetScoresButton");
const darkModeToggle = document.querySelector("#darkModeToggle");
const xWinsEl = document.querySelector("#xWins");
const oWinsEl = document.querySelector("#oWins");
const drawsEl = document.querySelector("#draws");

let state = loadState();

init();

function init() {
  difficultySelect.value = state.difficulty;
  document.body.classList.toggle("dark", state.darkMode);
  darkModeToggle.querySelector("span").textContent = state.darkMode ? "☀" : "☾";

  if (!state.scores.length) startNewGame();
  render();
  registerServiceWorker();

  difficultySelect.addEventListener("change", () => {
    state.difficulty = difficultySelect.value;
    startNewGame();
  });

  newGameButton.addEventListener("click", startNewGame);
  resetScoresButton.addEventListener("click", resetScoreboard);
  missButton.addEventListener("click", recordMiss);
  darkModeToggle.addEventListener("click", toggleDarkMode);
}

function defaultState() {
  return {
    difficulty: "beginner",
    scores: [],
    claimed: Array(9).fill(null),
    currentPlayer: "X",
    gameOver: false,
    winningLine: [],
    scoreboard: { X: 0, O: 0, draws: 0 },
    darkMode: window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
  };
}

function loadState() {
  try {
    return { ...defaultState(), ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function startNewGame() {
  state.scores = pickNineUnique(DIFFICULTIES[state.difficulty].scores);
  state.claimed = Array(9).fill(null);
  state.currentPlayer = "X";
  state.gameOver = false;
  state.winningLine = [];
  messageText.textContent = "Hit a checkout, then tap its square.";
  saveState();
  render();
}

function resetScoreboard() {
  state.scoreboard = { X: 0, O: 0, draws: 0 };
  messageText.textContent = "Scoreboard reset.";
  saveState();
  render();
}

function recordMiss() {
  if (state.gameOver) return;
  playTone(180, 0.08);
  state.currentPlayer = otherPlayer(state.currentPlayer);
  messageText.textContent = "Miss recorded. Turn passes.";
  saveState();
  render();
}

function claimSquare(index) {
  if (state.gameOver || state.claimed[index]) return;

  state.claimed[index] = state.currentPlayer;
  playTone(state.currentPlayer === "X" ? 520 : 390, 0.08);

  const result = getGameResult();
  if (result.winner) {
    state.gameOver = true;
    state.winningLine = result.line;
    state.scoreboard[result.winner] += 1;
    messageText.textContent = `Player ${result.winner} wins!`;
    playTone(740, 0.16);
  } else if (result.draw) {
    state.gameOver = true;
    state.scoreboard.draws += 1;
    messageText.textContent = "Draw! No checkout line completed.";
    playTone(260, 0.16);
  } else {
    state.currentPlayer = otherPlayer(state.currentPlayer);
    messageText.textContent = "Nice finish. Next player up.";
  }

  saveState();
  render();
}

function getGameResult() {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (state.claimed[a] && state.claimed[a] === state.claimed[b] && state.claimed[a] === state.claimed[c]) {
      return { winner: state.claimed[a], line };
    }
  }
  return { draw: state.claimed.every(Boolean) };
}

function render() {
  boardEl.innerHTML = "";

  state.scores.forEach((score, index) => {
    const owner = state.claimed[index];
    const cell = document.createElement("button");
    cell.className = "cell";
    cell.type = "button";
    cell.disabled = state.gameOver || Boolean(owner);
    cell.setAttribute("aria-label", owner ? `${score} claimed by ${owner}` : `Checkout ${score}`);

    if (owner) cell.classList.add(owner === "X" ? "claimed-x" : "claimed-o");
    if (state.winningLine.includes(index)) cell.classList.add("win");

    cell.innerHTML = `
      <span class="checkout-score">${score}</span>
      ${owner ? `<span class="claim-mark">${owner}</span>` : ""}
    `;

    cell.addEventListener("click", () => claimSquare(index));
    boardEl.appendChild(cell);
  });

  turnText.textContent = state.gameOver ? "Game over" : `Player ${state.currentPlayer}`;
  missButton.disabled = state.gameOver;
  xWinsEl.textContent = state.scoreboard.X;
  oWinsEl.textContent = state.scoreboard.O;
  drawsEl.textContent = state.scoreboard.draws;
}

function toggleDarkMode() {
  state.darkMode = !state.darkMode;
  document.body.classList.toggle("dark", state.darkMode);
  darkModeToggle.querySelector("span").textContent = state.darkMode ? "☀" : "☾";
  saveState();
}

function range(min, max) {
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

function pickNineUnique(source) {
  const shuffled = [...source].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 9);
}

function otherPlayer(player) {
  return player === "X" ? "O" : "X";
}

// Tiny optional sound effect using the Web Audio API. It starts only after user interaction.
function playTone(frequency, seconds) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.frequency.value = frequency;
    oscillator.type = "triangle";
    gain.gain.setValueAtTime(0.035, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);

    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + seconds);
  } catch {
    // Sound is optional, so silently ignore browsers that block or lack audio support.
  }
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
        // The app still works online if service worker registration fails.
      });
    });
  }
}
