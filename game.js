// Neon Pong Game Logic

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const resumeBtn = document.getElementById('resume-btn');
const menuBtn = document.getElementById('menu-btn');
const restartBtn = document.getElementById('restart-btn');
const playerScoreEl = document.getElementById('player-score');
const aiScoreEl = document.getElementById('ai-score');
const highscoreEl = document.getElementById('highscore');
const finalScoreEl = document.getElementById('final-score');

// Game States
const STATE_START = 'start';
const STATE_PLAYING = 'playing';
const STATE_PAUSED = 'paused';
const STATE_GAMEOVER = 'gameover';
let gameState = STATE_START;

// Audio Context for Web Audio API Sound Effects
let audioCtx = null;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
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

        if (type === 'paddle') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === 'wall') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(220, now);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'score') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(150, now + 0.3);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.start(now);
            osc.stop(now + 0.3);
        } else if (type === 'gameover') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.linearRampToValueAtTime(60, now + 0.5);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
        }
    } catch (e) {
        // Ignore audio errors
    }
}

// Game Dimensions (Virtual resolution for scaling)
const V_WIDTH = 480;
const V_HEIGHT = 800;

// Game Objects
const paddleWidth = 100;
const paddleHeight = 16;

const player = {
    x: V_WIDTH / 2 - paddleWidth / 2,
    y: V_HEIGHT - 60,
    width: paddleWidth,
    height: paddleHeight,
    color: '#00f3ff',
    score: 0,
    dx: 0
};

const ai = {
    x: V_WIDTH / 2 - paddleWidth / 2,
    y: 44,
    width: paddleWidth,
    height: paddleHeight,
    color: '#ff007f',
    score: 0
};

const ball = {
    x: V_WIDTH / 2,
    y: V_HEIGHT / 2,
    radius: 10,
    speed: 6,
    dx: 4,
    dy: 6,
    color: '#ffffff'
};

// Highscore handling
let highscore = localStorage.getItem('neon_pong_highscore') || 0;
highscoreEl.textContent = highscore;

// Resize Canvas to fit screen maintaining aspect ratio or filling
function resizeCanvas() {
    const containerW = window.innerWidth;
    const containerH = window.innerHeight;

    // We want to fit V_WIDTH x V_HEIGHT nicely
    const scaleX = containerW / V_WIDTH;
    const scaleY = containerH / V_HEIGHT;
    
    // On mobile portrait, let's make canvas fit width or height nicely
    let renderW, renderH;
    if (containerW < containerH) {
        // Portrait mobile
        renderW = containerW;
        renderH = containerW * (V_HEIGHT / V_WIDTH);
        if (renderH > containerH) {
            renderH = containerH;
            renderW = containerH * (V_WIDTH / V_HEIGHT);
        }
    } else {
        // Landscape / Desktop
        renderH = containerH;
        renderW = containerH * (V_WIDTH / V_HEIGHT);
        if (renderW > containerW) {
            renderW = containerW;
            renderH = containerW * (V_HEIGHT / V_WIDTH);
        }
    }

    canvas.style.width = `${renderW}px`;
    canvas.style.height = `${renderH}px`;
    canvas.width = V_WIDTH;
    canvas.height = V_HEIGHT;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Controls state
const keys = {};

window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' && gameState === STATE_PLAYING) {
        togglePause();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Touch and Mouse Controls
let isTouching = false;

function handleTouchMove(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = V_WIDTH / rect.width;
    const touchX = (clientX - rect.left) * scaleX;
    player.x = touchX - player.width / 2;
    // Clamp to screen
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > V_WIDTH) player.x = V_WIDTH - player.width;
}

canvas.addEventListener('mousemove', (e) => {
    if (gameState === STATE_PLAYING) {
        handleTouchMove(e.clientX, e.clientY);
    }
});

canvas.addEventListener('touchmove', (e) => {
    if (gameState === STATE_PLAYING && e.touches.length > 0) {
        handleTouchMove(e.touches[0].clientX, e.touches[0].clientY);
        e.preventDefault();
    }
}, { passive: false });

canvas.addEventListener('touchstart', (e) => {
    if (gameState === STATE_PLAYING && e.touches.length > 0) {
        handleTouchMove(e.touches[0].clientX, e.touches[0].clientY);
        e.preventDefault();
    }
}, { passive: false });

// Reset Ball
function resetBall(servingPlayer = 'player') {
    ball.x = V_WIDTH / 2;
    ball.y = V_HEIGHT / 2;
    ball.speed = 6;
    const angle = (Math.random() * 60 - 30) * Math.PI / 180;
    ball.dx = ball.speed * Math.sin(angle);
    ball.dy = (servingPlayer === 'player' ? -1 : 1) * ball.speed * Math.cos(angle);
}

// Start Game
function startGame() {
    initAudio();
    player.score = 0;
    ai.score = 0;
    playerScoreEl.textContent = player.score;
    aiScoreEl.textContent = ai.score;
    player.x = V_WIDTH / 2 - player.width / 2;
    ai.x = V_WIDTH / 2 - ai.width / 2;
    resetBall('player');

    startScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    gameState = STATE_PLAYING;
}

function togglePause() {
    if (gameState === STATE_PLAYING) {
        gameState = STATE_PAUSED;
        pauseScreen.classList.remove('hidden');
    } else if (gameState === STATE_PAUSED) {
        pauseScreen.classList.add('hidden');
        gameState = STATE_PLAYING;
    }
}

function gameOver() {
    gameState = STATE_GAMEOVER;
    playSound('gameover');
    finalScoreEl.textContent = player.score;

    if (player.score > highscore) {
        highscore = player.score;
        localStorage.setItem('neon_pong_highscore', highscore);
        highscoreEl.textContent = highscore;
    }

    gameoverScreen.classList.remove('hidden');
}

// Event Listeners for Buttons
startBtn.addEventListener('click', startGame);
pauseBtn.addEventListener('click', togglePause);
resumeBtn.addEventListener('click', togglePause);
menuBtn.addEventListener('click', () => {
    pauseScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    gameState = STATE_START;
});
restartBtn.addEventListener('click', startGame);

// Update Game Logic
function update() {
    if (gameState !== STATE_PLAYING) return;

    // Keyboard controls for player
    const moveSpeed = 8;
    if (keys['ArrowLeft'] || keys['KeyA']) {
        player.x -= moveSpeed;
    }
    if (keys['ArrowRight'] || keys['KeyD']) {
        player.x += moveSpeed;
    }
    // Clamp player
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > V_WIDTH) player.x = V_WIDTH - player.width;

    // AI movement
    const aiSpeed = 4.5;
    const aiCenter = ai.x + ai.width / 2;
    if (aiCenter < ball.x - 10) {
        ai.x += aiSpeed;
    } else if (aiCenter > ball.x + 10) {
        ai.x -= aiSpeed;
    }
    // Clamp AI
    if (ai.x < 0) ai.x = 0;
    if (ai.x + ai.width > V_WIDTH) ai.x = V_WIDTH - ai.width;

    // Move Ball
    ball.x += ball.dx;
    ball.y += ball.dy;

    // Wall collisions (Left / Right)
    if (ball.x - ball.radius < 0) {
        ball.x = ball.radius;
        ball.dx *= -1;
        playSound('wall');
    } else if (ball.x + ball.radius > V_WIDTH) {
        ball.x = V_WIDTH - ball.radius;
        ball.dx *= -1;
        playSound('wall');
    }

    // Player Paddle collision (Bottom)
    if (
        ball.y + ball.radius >= player.y &&
        ball.y - ball.radius <= player.y + player.height &&
        ball.x >= player.x &&
        ball.x <= player.x + player.width &&
        ball.dy > 0
    ) {
        playSound('paddle');
        // Calculate hit position for angle deflection (-1 to 1)
        let hitPoint = (ball.x - (player.x + player.width / 2)) / (player.width / 2);
        let angle = hitPoint * (Math.PI / 3); // Max 60 degrees

        ball.speed = Math.min(ball.speed + 0.3, 14);
        ball.dx = ball.speed * Math.sin(angle);
        ball.dy = -ball.speed * Math.cos(angle);
        
        // Award points for hitting
        player.score += 1;
        playerScoreEl.textContent = player.score;
    }

    // AI Paddle collision (Top)
    if (
        ball.y - ball.radius <= ai.y + ai.height &&
        ball.y + ball.radius >= ai.y &&
        ball.x >= ai.x &&
        ball.x <= ai.x + ai.width &&
        ball.dy < 0
    ) {
        playSound('paddle');
        let hitPoint = (ball.x - (ai.x + ai.width / 2)) / (ai.width / 2);
        let angle = hitPoint * (Math.PI / 3);

        ball.speed = Math.min(ball.speed + 0.2, 14);
        ball.dx = ball.speed * Math.sin(angle);
        ball.dy = ball.speed * Math.cos(angle);
    }

    // Scoring / Game Over
    // If ball hits bottom (AI scores / Player loses)
    if (ball.y - ball.radius > V_HEIGHT) {
        playSound('score');
        gameOver();
    }

    // If ball hits top (Player scores against AI)
    if (ball.y + ball.radius < 0) {
        playSound('score');
        player.score += 5; // Bonus points for getting past AI
        playerScoreEl.textContent = player.score;
        resetBall('ai');
    }
}

// Render Game Graphics
function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, V_WIDTH, V_HEIGHT);

    // Draw middle net (Neon dashed line)
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.15)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(0, V_HEIGHT / 2);
    ctx.lineTo(V_WIDTH, V_HEIGHT / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw AI Paddle (Top)
    ctx.shadowBlur = 15;
    ctx.shadowColor = ai.color;
    ctx.fillStyle = ai.color;
    ctx.fillRect(ai.x, ai.y, ai.width, ai.height);

    // Draw Player Paddle (Bottom)
    ctx.shadowBlur = 15;
    ctx.shadowColor = player.color;
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);

    // Draw Ball
    ctx.shadowBlur = 20;
    ctx.shadowColor = ball.color;
    ctx.fillStyle = ball.color;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();

    // Reset shadow
    ctx.shadowBlur = 0;
}

// Main Game Loop
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
