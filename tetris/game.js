// Neon Rising Tetris Game Logic

const canvas = document.getElementById('tetris-canvas');
const ctx = canvas.getContext('2d');

const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');

const scoreEl = document.getElementById('score');
const highscoreEl = document.getElementById('highscore');
const riskEl = document.getElementById('risk-counter');
const finalScoreEl = document.getElementById('final-score');

const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameoverScreen = document.getElementById('gameover-screen');

const startBtn = document.getElementById('start-btn');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');

// Constants
const COLS = 10;
const ROWS = 20;
let BLOCK_SIZE = 30; // Will be calculated dynamically

// Colors (Neon palette)
const COLORS = [
    null,
    '#00ffff', // I - Cyan
    '#0055ff', // J - Blue
    '#ff7700', // L - Orange
    '#ffff00', // O - Yellow
    '#00ff00', // S - Green
    '#aa00ff', // T - Purple
    '#ff0055'  // Z - Pink
];

// Tetromino Shapes
const SHAPES = [
    null,
    [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
    [[2,0,0],[2,2,2],[0,0,0]],                 // J
    [[0,0,3],[3,3,3],[0,0,0]],                 // L
    [[4,4],[4,4]],                             // O
    [[0,5,5],[5,5,0],[0,0,0]],                 // S
    [[0,6,0],[6,6,6],[0,0,0]],                 // T
    [[7,7,0],[0,7,7],[0,0,0]]                  // Z
];

// Game State
let grid = createMatrix(COLS, ROWS);
let score = 0;
let highscore = localStorage.getItem('tetris_highscore') || 0;
let isGameOver = false;
let isPaused = false;
let gameStarted = false;

let dropCounter = 0;
let dropInterval = 1000; // Normal fall interval in ms
let lastTime = 0;

// Rising Floor Mechanic state
let riseProgress = 0.0; // 0.0 to 1.0
let nextPieceType = null;

// Audio Context for Web Audio API sound effects & chiptune music
let audioCtx = null;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSound(type) {
    if (!audioCtx) return;
    try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;

        if (type === 'move') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(150, now + 0.05);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'rotate') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(600, now + 0.08);
            gain.gain.setValueAtTime(0.06, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === 'drop') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(50, now + 0.12);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.12);
            osc.start(now);
            osc.stop(now + 0.12);
        } else if (type === 'clear') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(523.25, now); // C5
            osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
            osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
            osc.start(now);
            osc.stop(now + 0.3);
        } else if (type === 'rise') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(120, now);
            osc.frequency.linearRampToValueAtTime(80, now + 0.2);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
        } else if (type === 'gameover') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.linearRampToValueAtTime(60, now + 0.6);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.6);
            osc.start(now);
            osc.stop(now + 0.6);
        }
    } catch (e) {
        // Ignore audio errors
    }
}

// Chiptune Music Engine (speeds up with debt / deficit, reaching ~2x speed at defeat)
const chiptuneNotes = [
    220, 0, 220, 330, 440, 0, 330, 220,
    196, 0, 196, 293, 392, 0, 293, 196,
    174, 0, 174, 261, 349, 0, 261, 174,
    164, 196, 220, 246, 261, 293, 329, 349
];

let musicTimer = null;
let musicStep = 0;
let isMusicPlaying = false;

function startChiptuneMusic() {
    if (isMusicPlaying) return;
    isMusicPlaying = true;
    musicStep = 0;
    playNextMusicStep();
}

function stopChiptuneMusic() {
    isMusicPlaying = false;
    if (musicTimer) {
        clearTimeout(musicTimer);
        musicTimer = null;
    }
}

function playNextMusicStep() {
    if (!isMusicPlaying || !gameStarted || isPaused || isGameOver) {
        stopChiptuneMusic();
        return;
    }

    try {
        if (audioCtx && audioCtx.state === 'running') {
            const freq = chiptuneNotes[musicStep % chiptuneNotes.length];
            if (freq > 0) {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
                
                gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
                
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                
                osc.start(audioCtx.currentTime);
                osc.stop(audioCtx.currentTime + 0.12);
            }
        }
    } catch (e) {
        // Ignore audio errors
    }

    musicStep++;

    // Calculate tempo based on debt / deficit (reaches ~2x speed at high debt/defeat)
    const uncleared = countUnclearedBlocks();
    const credit = 20 - uncleared;
    const debt = Math.max(0, 20 - credit);
    const speedMultiplier = 1.0 + Math.min(1.0, debt / 20);
    const baseInterval = 140;
    const interval = baseInterval / speedMultiplier;

    musicTimer = setTimeout(playNextMusicStep, interval);
}

// Player Object
const player = {
    pos: { x: 0, y: 0 },
    matrix: null,
    score: 0,
    type: 0
};

function createMatrix(w, h) {
    const matrix = [];
    while (h--) {
        matrix.push(new Array(w).fill(0));
    }
    return matrix;
}

function createPiece(type) {
    return SHAPES[type];
}

function getNextPieceType() {
    return Math.floor(Math.random() * 7) + 1;
}

function drawNextPiece() {
    nextCtx.fillStyle = '#05050a';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!nextPieceType) return;

    const matrix = SHAPES[nextPieceType];
    if (!matrix) return;

    const blockSize = 10;
    const mWidth = matrix[0].length;
    const mHeight = matrix.length;
    const offsetX = (nextCanvas.width - mWidth * blockSize) / 2;
    const offsetY = (nextCanvas.height - mHeight * blockSize) / 2;

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                nextCtx.fillStyle = COLORS[value];
                nextCtx.fillRect(
                    offsetX + x * blockSize,
                    offsetY + y * blockSize,
                    blockSize - 1,
                    blockSize - 1
                );
                nextCtx.strokeStyle = '#ffffff';
                nextCtx.lineWidth = 1;
                nextCtx.strokeRect(
                    offsetX + x * blockSize + 1,
                    offsetY + y * blockSize + 1,
                    blockSize - 3,
                    blockSize - 3
                );
            }
        });
    });
}

function playerReset() {
    if (!nextPieceType) {
        nextPieceType = getNextPieceType();
    }
    player.type = nextPieceType;
    player.matrix = createPiece(player.type);
    nextPieceType = getNextPieceType();

    player.pos.y = 0;
    player.pos.x = ((COLS / 2) | 0) - ((player.matrix[0].length / 2) | 0);

    if (collide(grid, player)) {
        gameOver();
    }
    drawNextPiece();
}

function collide(arena, player) {
    const m = player.matrix;
    const o = player.pos;
    for (let y = 0; y < m.length; ++y) {
        for (let x = 0; x < m[y].length; ++x) {
            if (m[y][x] !== 0) {
                const targetX = x + o.x;
                const targetY = y + o.y;
                if (
                    targetX < 0 ||
                    targetX >= COLS ||
                    targetY >= ROWS ||
                    (targetY >= 0 && arena[targetY][targetX] !== 0)
                ) {
                    return true;
                }
            }
        }
    }
    return false;
}

function merge(arena, player) {
    player.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (y + player.pos.y >= 0 && y + player.pos.y < ROWS && x + player.pos.x >= 0 && x + player.pos.x < COLS) {
                    arena[y + player.pos.y][x + player.pos.x] = value;
                }
            }
        });
    });
}

function rotateMatrix(matrix, dir) {
    const m = matrix;
    for (let y = 0; y < m.length; ++y) {
        for (let x = 0; x < y; ++x) {
            [m[x][y], m[y][x]] = [m[y][x], m[x][y]];
        }
    }
    if (dir > 0) {
        m.forEach(row => row.reverse());
    } else {
        m.reverse();
    }
}

function playerRotate(dir) {
    const posX = player.pos.x;
    let offset = 1;
    rotateMatrix(player.matrix, dir);
    while (collide(grid, player)) {
        player.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > player.matrix[0].length) {
            rotateMatrix(player.matrix, -dir);
            player.pos.x = posX;
            return;
        }
    }
    playSound('rotate');
}

function playerMove(dir) {
    player.pos.x += dir;
    if (collide(grid, player)) {
        player.pos.x -= dir;
    } else {
        playSound('move');
    }
}

function playerDrop() {
    player.pos.y++;
    if (collide(grid, player)) {
        player.pos.y--;
        merge(grid, player);
        playerReset();
        arenaSweep();
        playSound('drop');
    }
    dropCounter = 0;
}

function playerHardDrop() {
    while (!collide(grid, player)) {
        player.pos.y++;
    }
    player.pos.y--;
    merge(grid, player);
    playerReset();
    arenaSweep();
    playSound('drop');
    dropCounter = 0;
}

// Count uncleared block segments on the board
function countUnclearedBlocks() {
    let count = 0;
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (grid[y][x] !== 0) {
                count++;
            }
        }
    }
    return count;
}

// Add a garbage row from bottom
function triggerRisingFloor() {
    // Check if top row has blocks -> game over
    for (let x = 0; x < COLS; x++) {
        if (grid[0][x] !== 0) {
            gameOver();
            return;
        }
    }

    // Shift grid up
    grid.shift();

    // Create new garbage row with 1 or 2 random holes
    const newRow = new Array(COLS).fill(8); // 8 is garbage block color/type
    const holeCount = 2;
    for (let i = 0; i < holeCount; i++) {
        const holeX = Math.floor(Math.random() * COLS);
        newRow[holeX] = 0;
    }
    grid.push(newRow);

    // Shift active player up with the rising floor
    player.pos.y--;
    if (collide(grid, player)) {
        player.pos.y++;
        gameOver();
        return;
    }

    playSound('rise');
}

function arenaSweep() {
    let rowCount = 0;
    outer: for (let y = grid.length - 1; y > 0; --y) {
        for (let x = 0; x < grid[y].length; ++x) {
            if (grid[y][x] === 0) {
                continue outer;
            }
        }
        const row = grid.splice(y, 1)[0].fill(0);
        grid.unshift(row);
        ++y;
        rowCount++;
    }

    if (rowCount > 0) {
        score += rowCount * 100 * rowCount;
        updateScore();
        playSound('clear');
        riseProgress = Math.max(0, riseProgress - (rowCount * 0.25));
    }
}

function updateScore() {
    scoreEl.innerText = score;
    if (score > highscore) {
        highscore = score;
        localStorage.setItem('tetris_highscore', highscore);
    }
    highscoreEl.innerText = highscore;
}

// Canvas sizing & board border alignment
function resizeCanvas() {
    const wrapper = document.getElementById('canvas-wrapper');
    const container = document.getElementById('game-container');
    const maxW = container.clientWidth - 20;
    const maxHeight = container.clientHeight - 170;

    let size = Math.floor(Math.min(maxW / COLS, maxHeight / ROWS));
    if (size < 15) size = 15;
    BLOCK_SIZE = size;

    canvas.width = COLS * BLOCK_SIZE;
    canvas.height = ROWS * BLOCK_SIZE;

    // Ensure the purple border of #canvas-wrapper aligns directly with the playable area dimensions
    wrapper.style.width = canvas.width + 'px';
    wrapper.style.height = canvas.height + 'px';
}

// Drawing functions
function drawMatrix(matrix, offset) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                ctx.fillStyle = value === 8 ? '#ff0033' : COLORS[value];
                ctx.fillRect(
                    (x + offset.x) * BLOCK_SIZE,
                    (y + offset.y) * BLOCK_SIZE,
                    BLOCK_SIZE - 1,
                    BLOCK_SIZE - 1
                );
                // Neon inner glow
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1;
                ctx.strokeRect(
                    (x + offset.x) * BLOCK_SIZE + 2,
                    (y + offset.y) * BLOCK_SIZE + 2,
                    BLOCK_SIZE - 5,
                    BLOCK_SIZE - 5
                );
            }
        });
    });
}

function draw() {
    // Clear canvas
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid lines (subtle cyberpunk grid)
    ctx.strokeStyle = 'rgba(255, 0, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * BLOCK_SIZE, 0);
        ctx.lineTo(x * BLOCK_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * BLOCK_SIZE);
        ctx.lineTo(canvas.width, y * BLOCK_SIZE);
        ctx.stroke();
    }

    // Draw locked grid & garbage
    drawMatrix(grid, { x: 0, y: 0 });

    // Draw ghost piece (drop prediction)
    const ghost = {
        pos: { x: player.pos.x, y: player.pos.y },
        matrix: player.matrix
    };
    while (!collide(grid, ghost)) {
        ghost.pos.y++;
    }
    ghost.pos.y--;

    ctx.save();
    ctx.globalAlpha = 0.25;
    drawMatrix(ghost.matrix, ghost.pos);
    ctx.restore();

    // Draw current active player piece
    if (player.matrix) {
        drawMatrix(player.matrix, player.pos);
    }

    // Draw rising floor hazard indicator at the bottom
    ctx.fillStyle = `rgba(255, 0, 85, ${0.2 + riseProgress * 0.4})`;
    ctx.fillRect(0, canvas.height - (riseProgress * BLOCK_SIZE), canvas.width, 3);
}

// Game Loop
function update(time = 0) {
    if (!gameStarted || isPaused || isGameOver) return;

    const deltaTime = time - lastTime;
    lastTime = time;

    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
        playerDrop();
    }

    // Rising Floor Mechanic (Guthaben):
    const uncleared = countUnclearedBlocks();
    const credit = 20 - uncleared;
    riskEl.innerText = credit;

    if (credit < 0) {
        const deficit = -credit;
        const riseSpeed = deficit * 0.000005;
        riseProgress += riseSpeed * deltaTime;

        if (riseProgress >= 1.0) {
            riseProgress = 0;
            triggerRisingFloor();
        }
    } else {
        riseProgress = 0;
    }

    draw();
    requestAnimationFrame(update);
}

function startGame() {
    initAudio();
    grid = createMatrix(COLS, ROWS);
    score = 0;
    riseProgress = 0;
    updateScore();
    riskEl.innerText = 20;
    isGameOver = false;
    isPaused = false;
    gameStarted = true;

    startScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');

    nextPieceType = getNextPieceType();
    resizeCanvas();
    playerReset();
    lastTime = performance.now();
    startChiptuneMusic();
    requestAnimationFrame(update);
}

function pauseGame() {
    if (!gameStarted || isGameOver) return;
    isPaused = !isPaused;
    if (isPaused) {
        stopChiptuneMusic();
        pauseScreen.classList.remove('hidden');
    } else {
        pauseScreen.classList.add('hidden');
        startChiptuneMusic();
        lastTime = performance.now();
        requestAnimationFrame(update);
    }
}

function gameOver() {
    isGameOver = true;
    gameStarted = false;
    stopChiptuneMusic();
    playSound('gameover');
    finalScoreEl.innerText = score;
    gameoverScreen.classList.remove('hidden');
}

// Event Listeners
startBtn.addEventListener('click', startGame);
resumeBtn.addEventListener('click', pauseGame);
restartBtn.addEventListener('click', startGame);

// Keyboard controls
document.addEventListener('keydown', event => {
    if (!gameStarted || isPaused) {
        if (event.key === 'p' || event.key === 'P') {
            pauseGame();
        }
        return;
    }

    if (event.key === 'ArrowLeft') {
        playerMove(-1);
    } else if (event.key === 'ArrowRight') {
        playerMove(1);
    } else if (event.key === 'ArrowDown') {
        playerDrop();
    } else if (event.key === 'ArrowUp') {
        playerRotate(1);
    } else if (event.key === ' ' || event.key === 'Spacebar') {
        playerHardDrop();
    } else if (event.key === 'p' || event.key === 'P') {
        pauseGame();
    }
});

// Touch controls for mobile
document.getElementById('btn-left').addEventListener('click', () => { if (gameStarted && !isPaused) playerMove(-1); });
document.getElementById('btn-right').addEventListener('click', () => { if (gameStarted && !isPaused) playerMove(1); });
document.getElementById('btn-rotate').addEventListener('click', () => { if (gameStarted && !isPaused) playerRotate(1); });
document.getElementById('btn-down').addEventListener('click', () => { if (gameStarted && !isPaused) playerDrop(); });
document.getElementById('btn-drop').addEventListener('click', () => { if (gameStarted && !isPaused) playerHardDrop(); });
document.getElementById('btn-pause').addEventListener('click', () => { pauseGame(); });

// Handle window resize
window.addEventListener('resize', () => {
    resizeCanvas();
    if (gameStarted) draw();
});

// Initial load setup
resizeCanvas();
highscoreEl.innerText = highscore;
riskEl.innerText = 20;
nextPieceType = getNextPieceType();
drawNextPiece();
draw();
