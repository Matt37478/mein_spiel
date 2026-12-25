// Flak Defense Game - Neon Arcade Style with Web Audio API Sound & Screen Shake
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    // DOM Elements
    const startScreen = document.getElementById('start-screen');
    const pauseScreen = document.getElementById('pause-screen');
    const gameOverScreen = document.getElementById('game-over-screen');
    const startBtn = document.getElementById('start-btn');
    const resumeBtn = document.getElementById('resume-btn');
    const restartBtn = document.getElementById('restart-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const soundBtn = document.getElementById('sound-btn');
    const hud = document.getElementById('hud');
    const scoreEl = document.getElementById('score');
    const highScoreEl = document.getElementById('highScore');
    const livesEl = document.getElementById('lives');
    const finalScoreEl = document.getElementById('final-score');
    const finalHighScoreEl = document.getElementById('final-high-score');

    // Game Virtual Dimensions (Portrait)
    const VIRTUAL_WIDTH = 480;
    const VIRTUAL_HEIGHT = 800;

    canvas.width = VIRTUAL_WIDTH;
    canvas.height = VIRTUAL_HEIGHT;

    // Game States: 'START', 'PLAYING', 'PAUSED', 'GAMEOVER'
    let gameState = 'START';

    // Game Variables
    let score = 0;
    let highScore = localStorage.getItem('flak_highscore') || 0;
    let lives = 3;

    highScoreEl.textContent = highScore;

    // Audio & Screen Shake Variables
    let audioCtx = null;
    let soundEnabled = true;

    let screenShake = {
        duration: 0,
        intensity: 0
    };

    function triggerShake(duration = 200, intensity = 5) {
        screenShake.duration = duration;
        screenShake.intensity = intensity;
    }

    function initAudio() {
        if (!audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                audioCtx = new AudioContext();
            }
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    function playShootSound() {
        if (!soundEnabled) return;
        initAudio();
        if (!audioCtx) return;

        try {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(550, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.08);

            gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);

            osc.connect(gain);
            gain.connect(audioCtx.destination);

            osc.start();
            osc.stop(audioCtx.currentTime + 0.08);
        } catch (e) {}
    }

    function playExplosionSound(isBig = false) {
        if (!soundEnabled) return;
        initAudio();
        if (!audioCtx) return;

        try {
            const duration = isBig ? 0.45 : 0.25;
            const bufferSize = audioCtx.sampleRate * duration;
            const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }

            const noise = audioCtx.createBufferSource();
            noise.buffer = buffer;

            const filter = audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(isBig ? 500 : 800, audioCtx.currentTime);
            filter.frequency.exponentialRampToValueAtTime(isBig ? 60 : 120, audioCtx.currentTime + duration);

            const gain = audioCtx.createGain();
            gain.gain.setValueAtTime(isBig ? 0.5 : 0.35, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(audioCtx.destination);

            noise.start();
        } catch (e) {}
    }

    // Flak Gun Cannon
    const cannon = {
        x: VIRTUAL_WIDTH / 2,
        y: VIRTUAL_HEIGHT - 60,
        length: 50,
        angle: -Math.PI / 2,
        targetAngle: -Math.PI / 2,
        lastShotTime: 0,
        shootCooldown: 350 // ms
    };

    let bullets = [];
    let airplanes = [];
    let bombs = [];
    let particles = [];
    let explosions = [];

    // Spawning timers
    let planeSpawnTimer = 0;
    let planeSpawnInterval = 2500; // ms

    // Input state
    let isAiming = false;
    let aimX = VIRTUAL_WIDTH / 2;
    let aimY = 0;
    let keys = {};

    // Landscape Skyline Points
    const skyline = [];
    function initSkyline() {
        skyline.length = 0;
        let points = 20;
        let step = VIRTUAL_WIDTH / points;
        for (let i = 0; i <= points; i++) {
            let h = 40 + Math.sin(i * 1.5) * 20 + Math.cos(i * 0.8) * 15 + (i === 10 ? 30 : 0);
            skyline.push({ x: i * step, y: VIRTUAL_HEIGHT - h });
        }
    }
    initSkyline();

    function getMountainHeightAt(x) {
        for (let i = 0; i < skyline.length - 1; i++) {
            let p1 = skyline[i];
            let p2 = skyline[i+1];
            if (x >= p1.x && x <= p2.x) {
                let t = (x - p1.x) / (p2.x - p1.x);
                return p1.y + t * (p2.y - p1.y);
            }
        }
        return VIRTUAL_HEIGHT - 50;
    }

    // Touch & Pointer Event Handlers
    function handleTouchStart(clientX, clientY) {
        if (gameState !== 'PLAYING') return;
        isAiming = true;

        const rect = canvas.getBoundingClientRect();
        const scaleX = VIRTUAL_WIDTH / rect.width;
        const scaleY = VIRTUAL_HEIGHT / rect.height;
        aimX = (clientX - rect.left) * scaleX;
        aimY = (clientY - rect.top) * scaleY;

        let dx = aimX - cannon.x;
        let dy = aimY - cannon.y;
        let angle = Math.atan2(dy, dx);
        if (angle > 0) {
            angle = angle > Math.PI / 2 ? 0 : -Math.PI;
        }
        if (angle < -Math.PI) angle = -Math.PI;
        if (angle > 0) angle = 0;

        cannon.targetAngle = angle;
        cannon.angle = cannon.targetAngle;

        fireBullet();
    }

    function handleTouchMove(clientX, clientY) {
        if (gameState !== 'PLAYING' || !isAiming) return;
        const rect = canvas.getBoundingClientRect();
        const scaleX = VIRTUAL_WIDTH / rect.width;
        const scaleY = VIRTUAL_HEIGHT / rect.height;
        aimX = (clientX - rect.left) * scaleX;
        aimY = (clientY - rect.top) * scaleY;

        let dx = aimX - cannon.x;
        let dy = aimY - cannon.y;
        let angle = Math.atan2(dy, dx);
        if (angle > 0) {
            angle = angle > Math.PI / 2 ? 0 : -Math.PI;
        }
        if (angle < -Math.PI) angle = -Math.PI;
        if (angle > 0) angle = 0;

        cannon.targetAngle = angle;
    }

    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (e.touches && e.touches.length > 0) {
            handleTouchStart(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (e.touches && e.touches.length > 0) {
            handleTouchMove(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: false });

    canvas.addEventListener('touchend', () => { isAiming = false; });
    canvas.addEventListener('touchcancel', () => { isAiming = false; });

    canvas.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return;
        handleTouchStart(e.clientX, e.clientY);
    });

    canvas.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        handleTouchMove(e.clientX, e.clientY);
    });

    canvas.addEventListener('pointerup', () => { isAiming = false; });
    canvas.addEventListener('pointercancel', () => { isAiming = false; });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
        keys[e.key] = true;
        if (gameState === 'PLAYING') {
            if (e.key === ' ' || e.key === 'ArrowUp') {
                fireBullet();
                e.preventDefault();
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.key] = false;
    });

    function fireBullet() {
        const now = performance.now();
        if (now - cannon.lastShotTime < cannon.shootCooldown) return;
        cannon.lastShotTime = now;

        playShootSound();

        const speed = 10;
        const vx = Math.cos(cannon.angle) * speed;
        const vy = Math.sin(cannon.angle) * speed;

        bullets.push({
            x: cannon.x + Math.cos(cannon.angle) * cannon.length,
            y: cannon.y + Math.sin(cannon.angle) * cannon.length,
            vx: vx,
            vy: vy,
            trail: []
        });

        // Muzzle flash particles
        for (let i = 0; i < 5; i++) {
            particles.push({
                x: cannon.x + Math.cos(cannon.angle) * cannon.length,
                y: cannon.y + Math.sin(cannon.angle) * cannon.length,
                vx: (Math.random() - 0.5) * 4,
                vy: (Math.random() - 0.5) * 4,
                color: '#00ffff',
                life: 15
            });
        }
    }

    // Start Game & UI Event Listeners
    startBtn.addEventListener('click', startGame);
    restartBtn.addEventListener('click', startGame);
    resumeBtn.addEventListener('click', resumeGame);
    pauseBtn.addEventListener('click', pauseGame);

    soundBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
        if (soundEnabled) {
            initAudio();
            playShootSound();
        }
    });

    function startGame() {
        score = 0;
        lives = 3;
        bullets = [];
        airplanes = [];
        bombs = [];
        particles = [];
        explosions = [];
        planeSpawnInterval = 2500;
        
        scoreEl.textContent = score;
        updateLivesDisplay();

        startScreen.classList.add('hidden');
        gameOverScreen.classList.add('hidden');
        pauseScreen.classList.add('hidden');
        hud.classList.remove('hidden');

        gameState = 'PLAYING';
    }

    function pauseGame() {
        if (gameState === 'PLAYING') {
            gameState = 'PAUSED';
            pauseScreen.classList.remove('hidden');
        }
    }

    function resumeGame() {
        if (gameState === 'PAUSED') {
            gameState = 'PLAYING';
            pauseScreen.classList.add('hidden');
        }
    }

    function gameOver() {
        gameState = 'GAMEOVER';
        hud.classList.add('hidden');
        finalScoreEl.textContent = score;
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('flak_highscore', highScore);
            highScoreEl.textContent = highScore;
        }
        finalHighScoreEl.textContent = highScore;
        gameOverScreen.classList.remove('hidden');
    }

    function updateLivesDisplay() {
        let hearts = '';
        for (let i = 0; i < lives; i++) hearts += '❤️';
        livesEl.textContent = hearts;
    }

    // Spawn Airplanes
    function spawnAirplane(timestamp) {
        if (timestamp - planeSpawnTimer > planeSpawnInterval) {
            planeSpawnTimer = timestamp;
            const fromLeft = Math.random() < 0.5;
            const y = 80 + Math.random() * 250;
            const speed = (1.5 + Math.random() * 2) * (fromLeft ? 1 : -1);
            
            airplanes.push({
                x: fromLeft ? -50 : VIRTUAL_WIDTH + 50,
                y: y,
                vx: speed,
                width: 50,
                height: 20,
                fromLeft: fromLeft,
                bombDropped: false,
                dropX: 100 + Math.random() * (VIRTUAL_WIDTH - 200)
            });

            if (planeSpawnInterval > 1000) {
                planeSpawnInterval -= 30;
            }
        }
    }

    // Main Game Loop
    let lastTime = 0;
    function gameLoop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        let dt = timestamp - lastTime;
        lastTime = timestamp;

        if (gameState === 'PLAYING') {
            update(timestamp, dt);
            render(dt);
        }

        requestAnimationFrame(gameLoop);
    }

    function update(timestamp, dt) {
        // Keyboard aiming support
        if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
            cannon.targetAngle -= 0.05;
        }
        if (keys['ArrowRight'] || keys['d'] || keys['D']) {
            cannon.targetAngle += 0.05;
        }
        if (cannon.targetAngle < -Math.PI) cannon.targetAngle = -Math.PI;
        if (cannon.targetAngle > 0) cannon.targetAngle = 0;

        let angleDiff = cannon.targetAngle - cannon.angle;
        cannon.angle += angleDiff * 0.2;

        spawnAirplane(timestamp);

        // Update Screen Shake duration
        if (screenShake.duration > 0) {
            screenShake.duration -= dt;
            if (screenShake.duration < 0) screenShake.duration = 0;
        }

        // Update Airplanes
        for (let i = airplanes.length - 1; i >= 0; i--) {
            let p = airplanes[i];
            p.x += p.vx;

            if (!p.bombDropped && ((p.fromLeft && p.x >= p.dropX) || (!p.fromLeft && p.x <= p.dropX))) {
                if (Math.random() < 0.7) {
                    bombs.push({
                        x: p.x,
                        y: p.y + 10,
                        vx: p.vx * 0.5,
                        vy: 1.0,
                        gravity: 0.12
                    });
                    p.bombDropped = true;
                }
            }

            if ((p.fromLeft && p.x > VIRTUAL_WIDTH + 60) || (!p.fromLeft && p.x < -60)) {
                airplanes.splice(i, 1);
            }
        }

        // Update Bombs
        for (let i = bombs.length - 1; i >= 0; i--) {
            let b = bombs[i];
            b.vy += b.gravity;
            b.x += b.vx;
            b.y += b.vy;

            let mountainY = getMountainHeightAt(b.x);

            if (b.y >= mountainY) {
                createExplosion(b.x, mountainY, '#ff4500', 35, true);
                bombs.splice(i, 1);
                lives--;
                updateLivesDisplay();
                if (lives <= 0) {
                    gameOver();
                }
                continue;
            }

            let distToBase = Math.hypot(b.x - cannon.x, b.y - cannon.y);
            if (distToBase < 35) {
                createExplosion(b.x, b.y, '#ff00ff', 40, true);
                bombs.splice(i, 1);
                lives--;
                updateLivesDisplay();
                if (lives <= 0) {
                    gameOver();
                }
                continue;
            }
        }

        // Update Bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
            let bl = bullets[i];
            bl.trail.push({ x: bl.x, y: bl.y });
            if (bl.trail.length > 8) bl.trail.shift();

            bl.x += bl.vx;
            bl.y += bl.vy;

            if (bl.x < 0 || bl.x > VIRTUAL_WIDTH || bl.y < 0 || bl.y > VIRTUAL_HEIGHT) {
                bullets.splice(i, 1);
                continue;
            }

            let hitPlane = false;
            for (let j = airplanes.length - 1; j >= 0; j--) {
                let p = airplanes[j];
                let dist = Math.hypot(bl.x - p.x, bl.y - p.y);
                if (dist < 30) {
                    createExplosion(p.x, p.y, '#00ffff', 25, false);
                    airplanes.splice(j, 1);
                    bullets.splice(i, 1);
                    score += 100;
                    scoreEl.textContent = score;
                    hitPlane = true;
                    break;
                }
            }
            if (hitPlane) continue;

            for (let j = bombs.length - 1; j >= 0; j--) {
                let b = bombs[j];
                let dist = Math.hypot(bl.x - b.x, bl.y - b.y);
                if (dist < 18) {
                    createExplosion(b.x, b.y, '#ffff00', 20, false);
                    bombs.splice(j, 1);
                    bullets.splice(i, 1);
                    score += 200;
                    scoreEl.textContent = score;
                    hitPlane = true;
                    break;
                }
            }
        }

        // Update Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            let pt = particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.life--;
            if (pt.life <= 0) {
                particles.splice(i, 1);
            }
        }

        // Update Explosions
        for (let i = explosions.length - 1; i >= 0; i--) {
            let ex = explosions[i];
            ex.radius += ex.growth;
            ex.alpha -= 0.04;
            if (ex.alpha <= 0) {
                explosions.splice(i, 1);
            }
        }
    }

    function createExplosion(x, y, color, maxRadius, isBig = false) {
        playExplosionSound(isBig);
        triggerShake(isBig ? 300 : 150, isBig ? 6 : 3);

        explosions.push({
            x: x,
            y: y,
            radius: 4,
            growth: 3,
            maxRadius: maxRadius,
            alpha: 1.0,
            color: color
        });

        // Glowing sparks
        for (let i = 0; i < (isBig ? 25 : 15); i++) {
            let angle = Math.random() * Math.PI * 2;
            let speed = 1.5 + Math.random() * 5;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color: color,
                size: 2 + Math.random() * 2,
                life: 20 + Math.random() * 15,
                maxLife: 35
            });
        }
        // White-hot core sparks
        for (let i = 0; i < 8; i++) {
            let angle = Math.random() * Math.PI * 2;
            let speed = 2 + Math.random() * 6;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color: '#ffffff',
                size: 1 + Math.random() * 1.5,
                life: 12 + Math.random() * 8,
                maxLife: 20
            });
        }
    }

    function render(dt) {
        ctx.save();

        // Screen shake transform
        if (screenShake.duration > 0) {
            let offsetX = (Math.random() - 0.5) * screenShake.intensity * 2;
            let offsetY = (Math.random() - 0.5) * screenShake.intensity * 2;
            ctx.translate(offsetX, offsetY);
        }

        ctx.fillStyle = '#0d0d1a';
        ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

        ctx.fillStyle = 'rgba(0, 255, 255, 0.15)';
        for (let i = 50; i < VIRTUAL_WIDTH; i += 80) {
            ctx.fillRect(i, 0, 1, VIRTUAL_HEIGHT);
        }

        // Skyline
        ctx.fillStyle = '#080812';
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, VIRTUAL_HEIGHT);
        skyline.forEach(pt => ctx.lineTo(pt.x, pt.y));
        ctx.lineTo(VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Flak Base
        ctx.fillStyle = '#ff00ff';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff00ff';
        ctx.beginPath();
        ctx.arc(cannon.x, cannon.y, 22, Math.PI, 0, false);
        ctx.fill();

        // Flak Barrel
        ctx.strokeStyle = '#00ffff';
        ctx.shadowColor = '#00ffff';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(cannon.x, cannon.y);
        ctx.lineTo(cannon.x + Math.cos(cannon.angle) * cannon.length, cannon.y + Math.sin(cannon.angle) * cannon.length);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Bullets
        bullets.forEach(bl => {
            ctx.strokeStyle = 'rgba(255, 255, 0, 0.4)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (bl.trail.length > 0) {
                ctx.moveTo(bl.trail[0].x, bl.trail[0].y);
                bl.trail.forEach(t => ctx.lineTo(t.x, t.y));
            }
            ctx.stroke();

            ctx.fillStyle = '#ffff00';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#ffff00';
            ctx.beginPath();
            ctx.arc(bl.x, bl.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        });

        // Airplanes
        airplanes.forEach(p => {
            ctx.fillStyle = '#ff0055';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff0055';
            ctx.beginPath();
            if (p.fromLeft) {
                ctx.moveTo(p.x - 25, p.y);
                ctx.lineTo(p.x + 25, p.y - 8);
                ctx.lineTo(p.x + 25, p.y + 8);
            } else {
                ctx.moveTo(p.x + 25, p.y);
                ctx.lineTo(p.x - 25, p.y - 8);
                ctx.lineTo(p.x - 25, p.y + 8);
            }
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
        });

        // Bombs
        bombs.forEach(b => {
            ctx.fillStyle = '#ff3300';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#ff3300';
            ctx.beginPath();
            ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        });

        // Particles
        particles.forEach(pt => {
            ctx.save();
            ctx.fillStyle = pt.color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = pt.color;
            ctx.globalAlpha = Math.max(0, pt.life / (pt.maxLife || 30));
            ctx.fillRect(pt.x - (pt.size || 2)/2, pt.y - (pt.size || 2)/2, pt.size || 2, pt.size || 2);
            ctx.restore();
        });

        // Explosions
        explosions.forEach(ex => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, ex.alpha);
            ctx.strokeStyle = ex.color;
            ctx.shadowBlur = 25;
            ctx.shadowColor = ex.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(ex.x, ex.y, ex.radius, 0, Math.PI * 2);
            ctx.stroke();

            // Inner shockwave ring
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(ex.x, ex.y, ex.radius * 0.65, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        });

        ctx.restore();
    }

    requestAnimationFrame(gameLoop);
});
