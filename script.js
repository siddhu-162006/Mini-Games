// Game configuration
const GAME_DURATION = 60;
const STORAGE_KEY = "math_blitz_high_score";

// DOM elements
const startScreen = document.getElementById("start-screen");
const gameScreen = document.getElementById("game-screen");
const gameoverScreen = document.getElementById("gameover-screen");

const startHighScoreEl = document.getElementById("start-high-score");
const scoreEl = document.getElementById("score");
const streakEl = document.getElementById("streak");
const timerTextEl = document.getElementById("timer-text");
const timerBarEl = document.getElementById("timer-bar");
const levelBadgeEl = document.getElementById("level-badge");
const questionEl = document.getElementById("question");
const feedbackEl = document.getElementById("feedback");
const optionBtns = Array.from(document.querySelectorAll(".option-btn"));

const finalScoreEl = document.getElementById("final-score");
const bestStreakEl = document.getElementById("best-streak");
const accuracyEl = document.getElementById("accuracy");
const highScoreMsgEl = document.getElementById("high-score-msg");

const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");

// Game state
let score = 0;
let streak = 0;
let bestStreak = 0;
let totalAnswered = 0;
let totalCorrect = 0;
let timeLeft = GAME_DURATION;
let currentAnswer = null;
let isLocked = false;
let timerInterval = null;
let nextQuestionTimeout = null;

// Safely read/write localStorage
function getHighScore() {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveHighScore(newScore) {
  try {
    localStorage.setItem(STORAGE_KEY, String(newScore));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

// Utility: random integer between min and max (inclusive)
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Utility: shuffle array in place
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Switch visible screen
function showScreen(screen) {
  [startScreen, gameScreen, gameoverScreen].forEach((s) =>
    s.classList.remove("active")
  );
  screen.classList.add("active");
}

// Determine current difficulty level based on score
function getDifficulty() {
  if (score < 50) return { level: 1, label: "Level 1 • Warmup" };
  if (score < 120) return { level: 2, label: "Level 2 • Getting Faster" };
  if (score < 220) return { level: 3, label: "Level 3 • Sharp Mind" };
  return { level: 4, label: "Level 4 • Blitz Mode" };
}

// Generate an arithmetic question and 3 unique options
function generateQuestion() {
  const { level, label } = getDifficulty();
  levelBadgeEl.textContent = label;

  let ops = ["+", "-"];
  if (level >= 2) ops.push("×");
  if (level >= 3) ops.push("÷");

  const op = ops[randInt(0, ops.length - 1)];
  let a, b, answer;

  if (op === "+") {
    const max = level === 1 ? 20 : level === 2 ? 45 : 80;
    a = randInt(5, max);
    b = randInt(5, max);
    answer = a + b;
  } else if (op === "-") {
    const max = level === 1 ? 25 : level === 2 ? 55 : 90;
    a = randInt(10, max);
    b = randInt(3, a); // Keep result non-negative
    answer = a - b;
  } else if (op === "×") {
    a = randInt(2, level >= 4 ? 15 : 12);
    b = randInt(2, level >= 4 ? 12 : 9);
    answer = a * b;
  } else {
    // Clean whole-number division
    b = randInt(2, level >= 4 ? 12 : 9);
    answer = randInt(2, level >= 4 ? 15 : 12);
    a = b * answer;
  }

  // Generate 2 close, unique distractors
  const choices = new Set([answer]);
  const offsets = [-10, -5, -3, -2, -1, 1, 2, 3, 5, 10];

  while (choices.size < 3) {
    const offset = offsets[randInt(0, offsets.length - 1)];
    const candidate = answer + offset;
    if (candidate >= 0 && candidate !== answer) {
      choices.add(candidate);
    }
  }

  return {
    text: `${a} ${op} ${b} = ?`,
    answer,
    options: shuffle(Array.from(choices)),
  };
}

// Render next question
function loadNextQuestion() {
  const q = generateQuestion();
  currentAnswer = q.answer;
  questionEl.textContent = q.text;
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";
  isLocked = false;

  optionBtns.forEach((btn, i) => {
    btn.disabled = false;
    btn.classList.remove("correct", "wrong");
    btn.dataset.value = q.options[i];
    btn.querySelector(".opt-value").textContent = q.options[i];
  });
}

// Update HUD display
function updateHUD() {
  scoreEl.textContent = score;
  streakEl.textContent = `${streak} 🔥`;
  timerTextEl.textContent = `${timeLeft}s`;

  const percent = (timeLeft / GAME_DURATION) * 100;
  timerBarEl.style.width = `${percent}%`;
  timerBarEl.classList.remove("warning", "danger");

  if (timeLeft <= 10) {
    timerBarEl.classList.add("danger");
  } else if (timeLeft <= 25) {
    timerBarEl.classList.add("warning");
  }
}

// Handle option selection
function handleAnswer(selectedBtn) {
  if (isLocked) return;
  isLocked = true;

  const picked = Number(selectedBtn.dataset.value);
  totalAnswered++;

  optionBtns.forEach((btn) => (btn.disabled = true));

  if (picked === currentAnswer) {
    totalCorrect++;
    streak++;
    if (streak > bestStreak) bestStreak = streak;

    const multiplier = Math.min(4, 1 + Math.floor(streak / 5));
    const points = 10 * multiplier;
    score += points;

    selectedBtn.classList.add("correct");
    feedbackEl.textContent =
      multiplier > 1 ? `Correct! +${points} (${multiplier}x Streak)` : `Correct! +${points}`;
    feedbackEl.className = "feedback correct";
  } else {
    streak = 0;
    selectedBtn.classList.add("wrong");

    // Highlight the right answer
    const correctBtn = optionBtns.find(
      (btn) => Number(btn.dataset.value) === currentAnswer
    );
    if (correctBtn) correctBtn.classList.add("correct");

    feedbackEl.textContent = `Wrong! Answer was ${currentAnswer}`;
    feedbackEl.className = "feedback wrong";
  }

  updateHUD();

  nextQuestionTimeout = setTimeout(() => {
    if (timeLeft > 0) {
      loadNextQuestion();
    }
  }, 450);
}

// Start or restart game
function startGame() {
  clearInterval(timerInterval);
  clearTimeout(nextQuestionTimeout);

  score = 0;
  streak = 0;
  bestStreak = 0;
  totalAnswered = 0;
  totalCorrect = 0;
  timeLeft = GAME_DURATION;

  showScreen(gameScreen);
  updateHUD();
  loadNextQuestion();

  timerInterval = setInterval(() => {
    timeLeft--;
    updateHUD();

    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);
}

// End game and show stats
function endGame() {
  clearInterval(timerInterval);
  clearTimeout(nextQuestionTimeout);
  isLocked = true;

  const prevHigh = getHighScore();
  if (score > prevHigh) {
    saveHighScore(score);
    highScoreMsgEl.textContent = "🏆 New High Score!";
  } else {
    highScoreMsgEl.textContent = `Best Score: ${prevHigh}`;
  }

  const accuracy =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  finalScoreEl.textContent = score;
  bestStreakEl.textContent = bestStreak;
  accuracyEl.textContent = `${accuracy}%`;
  startHighScoreEl.textContent = getHighScore();

  showScreen(gameoverScreen);
}

// Event listeners
startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);

optionBtns.forEach((btn) => {
  btn.addEventListener("click", () => handleAnswer(btn));
});

// Keyboard shortcuts (A/B/C or 1/2/3)
document.addEventListener("keydown", (e) => {
  if (!gameScreen.classList.contains("active") || isLocked) return;

  const key = e.key.toLowerCase();
  const keyMap = { a: 0, "1": 0, b: 1, "2": 1, c: 2, "3": 2 };

  if (key in keyMap) {
    handleAnswer(optionBtns[keyMap[key]]);
  }
});

// Initialize high score on load
startHighScoreEl.textContent = getHighScore();
