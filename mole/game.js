// Grundgesetz Articles & Statements Database
const ggArticles = [
    {
        id: 1,
        title: "Art. 1 GG: Menschenwürde",
        desc: "„Die Würde des Menschen ist unantastbar.“",
        hint: "⚠️ Verboten: Entwürdigung, Folter, Diskriminierung der Würde!",
        violations: [
            "Menschen zweiter Klasse einführen",
            "Folter als Verhör-Mittel erlauben",
            "Gruppen öffentlich entmenschlichen",
            "Menschenrechte nach Herkunft gewähren"
        ],
        compliant: [
            "Jeden Menschen mit Respekt behandeln",
            "Schutz vor willkürlicher Behandlung",
            "Stärkung der sozialen Mindeststandards",
            "Garantie des Existenzminimums"
        ]
    },
    {
        id: 3,
        title: "Art. 3 GG: Gleichheit",
        desc: "„Alle Menschen sind vor dem Gesetz gleich.“",
        hint: "⚠️ Verboten: Benachteiligung, Bevorzugung nach Geschlecht/Herkunft!",
        violations: [
            "Frauen vom aktiven Wahlrecht ausschließen",
            "Steuerfreiheit nur für Politiker",
            "Ausgrenzung von Minderheiten per Gesetz",
            "Bevorzugung einer bestimmten Religion"
        ],
        compliant: [
            "Gleiche Rechte und Pflichten für alle",
            "Gleicher Lohn für gleiche Arbeit",
            "Bekämpfung von rassistischer Diskriminierung",
            "Chancengleichheit in der Bildung"
        ]
    },
    {
        id: 5,
        title: "Art. 5 GG: Meinungsfreiheit",
        desc: "„Jeder hat das Recht, seine Meinung frei zu äußern.“",
        hint: "⚠️ Verboten: Zensur, Kritikverbot an der Regierung!",
        violations: [
            "Kritik an der Regierung unter Strafe stellen",
            "Zensur für unbequeme Zeitungen",
            "Verbieten von unliebsamen Meinungen",
            "Journalisten ohne Urteil einsperren"
        ],
        compliant: [
            "Freie Berichterstattung der Presse",
            "Wissenschaft und Kunst sind frei",
            "Offene Debatte über Gesetze",
            "Meinungsfreiheit im Rahmen der Gesetze"
        ]
    },
    {
        id: 2,
        title: "Art. 2 GG: Freiheit & Leben",
        desc: "„Jeder hat das Recht auf freie Entfaltung seiner Persönlichkeit.“",
        hint: "⚠️ Verboten: Willkürliche Überwachung, Freiheitseinschränkung ohne Richter!",
        violations: [
            "Ausgangssperre ohne richterlichen Beschluss",
            "Dauerhafte Videoüberwachung in Wohnungen",
            "Wahllose Festnahmen auf Verdacht",
            "Verbot des Verlassens der Gemeinde"
        ],
        compliant: [
            "Freie Wahl des Wohnortes und Berufs",
            "Recht auf körperliche Unversehrtheit",
            "Schutz der Privatsphäre",
            "Recht auf freie Entfaltung"
        ]
    },
    {
        id: 4,
        title: "Art. 4 GG: Glaubensfreiheit",
        desc: "„Die Freiheit des Glaubens, des Gewissens ist unverletzlich.“",
        hint: "⚠️ Verboten: Religionszwang, Verbot friedlicher Glaubensausübung!",
        violations: [
            "Staatsreligion für alle gesetzlich erzwingen",
            "Ausübung bestimmter Religionen verbieten",
            "Gebetshäuser zwangsweise schließen",
            "Glaubensbekenntnis staatlich vorschreiben"
        ],
        compliant: [
            "Ungestörte Religionsausübung",
            "Freiheit, keinem Glauben anzugehören",
            "Respekt vor weltanschaulicher Neutralität",
            "Schutz von religiösen Feiertagen"
        ]
    }
];

// Game State
let score = 0;
let highscore = 0;
let lives = 3;
let timer = 60;
let gameInterval = null;
let moleTimer = null;
let articleTimer = null;
let currentArticleIndex = 0;
let activeMoles = new Set();
let gameActive = false;

// Audio Context for Web Audio API Sound Effects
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

        if (type === 'hammer') {
            // Thud / Gavel strike
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
            gain.gain.setValueAtTime(0.5, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
        } else if (type === 'correct') {
            // Success chime
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.setValueAtTime(660, now + 0.08);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.start(now);
            osc.stop(now + 0.3);
        } else if (type === 'error') {
            // Buzzer error
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(120, now);
            osc.frequency.setValueAtTime(90, now + 0.15);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
            osc.start(now);
            osc.stop(now + 0.25);
        }
    } catch (e) {
        // Audio error ignored
    }
}

// DOM Elements
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('start-btn');
const resumeBtn = document.getElementById('resume-btn');
const restartFromPauseBtn = document.getElementById('restart-from-pause-btn');
const restartBtn = document.getElementById('restart-btn');
const pauseBtn = document.getElementById('pause-btn');
const scoreEl = document.getElementById('score');
const highscoreEl = document.getElementById('highscore');
const timerEl = document.getElementById('timer');
const livesEl = document.querySelector('.lives-display');
const finalScoreEl = document.getElementById('final-score');
const finalHighscoreEl = document.getElementById('final-highscore');
const gameOverMsg = document.getElementById('game-over-msg');
const articleTitleEl = document.getElementById('article-title');
const articleDescEl = document.getElementById('article-desc');
const articleHintEl = document.getElementById('article-hint');
const feedbackPopup = document.getElementById('feedback-popup');
const hammer = document.getElementById('hammer');
const holes = document.querySelectorAll('.hole');

// Load Highscore
function loadHighscore() {
    const saved = localStorage.getItem('rechtsstaat_highscore');
    if (saved) {
        highscore = parseInt(saved, 10);
    }
    highscoreEl.textContent = highscore;
}

function saveHighscore() {
    if (score > highscore) {
        highscore = score;
        localStorage.setItem('rechtsstaat_highscore', highscore);
        highscoreEl.textContent = highscore;
    }
}

// Update HUD
function updateHUD() {
    scoreEl.textContent = score;
    timerEl.textContent = timer;
    let hearts = '';
    for (let i = 0; i < 3; i++) {
        hearts += (i < lives) ? '❤️' : '🖤';
    }
    livesEl.innerHTML = hearts;
}

// Set Active Article
function updateArticleBanner() {
    const article = ggArticles[currentArticleIndex];
    articleTitleEl.textContent = article.title;
    articleDescEl.textContent = article.desc;
    articleHintEl.textContent = article.hint;
}

// Show Floating Feedback
function showFeedback(text, type) {
    feedbackPopup.textContent = text;
    feedbackPopup.style.color = type === 'success' ? '#00ffcc' : '#ff416c';
    feedbackPopup.classList.add('show');
    setTimeout(() => {
        feedbackPopup.classList.remove('show');
    }, 600);
}

// Start Game
function startGame() {
    initAudio();
    score = 0;
    lives = 3;
    timer = 60;
    currentArticleIndex = 0;
    gameActive = true;
    activeMoles.clear();

    startScreen.classList.remove('active');
    pauseScreen.classList.remove('active');
    gameOverScreen.classList.remove('active');

    updateArticleBanner();
    updateHUD();

    // Clear any existing moles
    holes.forEach(hole => hole.classList.remove('up'));

    // Start Timers
    clearInterval(gameInterval);
    clearInterval(moleTimer);
    clearInterval(articleTimer);

    gameInterval = setInterval(() => {
        if (!gameActive) return;
        timer--;
        updateHUD();
        if (timer <= 0) {
            endGame();
        }
    }, 1000);

    // Speed reduced to half: spawn interval 2200ms (was 1100ms)
    moleTimer = setInterval(() => {
        if (!gameActive) return;
        spawnMole();
    }, 2200);

    articleTimer = setInterval(() => {
        if (!gameActive) return;
        currentArticleIndex = (currentArticleIndex + 1) % ggArticles.length;
        updateArticleBanner();
        showFeedback(`Neuer Artikel: ${ggArticles[currentArticleIndex].title}`, 'success');
    }, 30000); // Also doubled article rotation speed for consistency
}

// Spawn Mole
function spawnMole() {
    // Find available holes (not currently up)
    const availableHoles = Array.from(holes).filter((_, idx) => !activeMoles.has(idx));
    if (availableHoles.length === 0) return;

    const randomHole = availableHoles[Math.floor(Math.random() * availableHoles.length)];
    const index = parseInt(randomHole.dataset.index, 10);
    activeMoles.add(index);

    const article = ggArticles[currentArticleIndex];
    // 55% chance of violation, 45% chance of compliant
    const isViolation = Math.random() < 0.55;
    const statements = isViolation ? article.violations : article.compliant;
    const statementText = statements[Math.floor(Math.random() * statements.length)];

    const moleEl = randomHole.querySelector('.mole');
    const bubbleTextEl = randomHole.querySelector('.bubble-text');
    const avatarEl = randomHole.querySelector('.politician-avatar');

    // Random politician avatar
    const avatars = ['👤', '🧑‍💼', '👨‍⚖️', '👩‍💼', '🏛️'];
    avatarEl.textContent = avatars[Math.floor(Math.random() * avatars.length)];
    bubbleTextEl.textContent = statementText;

    // Store state on hole element
    randomHole.dataset.isViolation = isViolation;

    moleEl.classList.remove('hit', 'correct-hit');
    randomHole.classList.add('up');

    // Pop down timeout (doubled duration so moles stay up twice as long / slower)
    const popDownTime = Math.max(2800, 4800 - (60 - timer) * 30);
    setTimeout(() => {
        if (!gameActive) return;
        if (randomHole.classList.contains('up')) {
            randomHole.classList.remove('up');
            activeMoles.delete(index);

            // If it was a violation and wasn't hit -> penalty!
            if (randomHole.dataset.isViolation === 'true') {
                lives--;
                score = Math.max(0, score - 5);
                updateHUD();
                showFeedback('-5 Verfassungsbruch!', 'error');
                playSound('error');
                if (lives <= 0) {
                    endGame();
                }
            }
        }
    }, popDownTime);
}

// Whack Mole Handler
function whackHole(hole) {
    if (!gameActive) return;
    const index = parseInt(hole.dataset.index, 10);
    if (!hole.classList.contains('up')) return; // Missed click on empty hole

    const isViolation = hole.dataset.isViolation === 'true';
    const moleEl = hole.querySelector('.mole');

    playSound('hammer');

    if (isViolation) {
        // CORRECT HIT! It was a violation and we hit it!
        score += 15;
        moleEl.classList.add('correct-hit');
        showFeedback('+15 Richtig bestraft! ⚖️', 'success');
        playSound('correct');
    } else {
        // WRONG HIT! It was verfassungskonform and we hit it!
        score = Math.max(0, score - 10);
        lives--;
        moleEl.classList.add('hit');
        showFeedback('-10 Verfassungskonform! ❌', 'error');
        playSound('error');
    }

    updateHUD();
    saveHighscore();

    // Pull down quickly
    setTimeout(() => {
        hole.classList.remove('up');
        activeMoles.delete(index);
    }, 200);

    if (lives <= 0) {
        endGame();
    }
}

// End Game
function endGame() {
    gameActive = false;
    clearInterval(gameInterval);
    clearInterval(moleTimer);
    clearInterval(articleTimer);

    holes.forEach(hole => hole.classList.remove('up'));
    saveHighscore();

    finalScoreEl.textContent = score;
    finalHighscoreEl.textContent = highscore;

    if (score >= 150) {
        gameOverMsg.textContent = "Ausgezeichnet! Ein wahrer Hüter des Grundgesetzes!";
    } else if (score >= 70) {
        gameOverMsg.textContent = "Solide! Der Rechtsstaat wurde gut verteidigt.";
    } else {
        gameOverMsg.textContent = "Der Rechtsstaat wurde geschwächt! Probiere es noch einmal!";
    }

    gameOverScreen.classList.add('active');
}

// Pause Game
function pauseGame() {
    if (!gameActive) return;
    gameActive = false;
    pauseScreen.classList.add('active');
}

function resumeGame() {
    gameActive = true;
    pauseScreen.classList.remove('active');
}

// Hammer Cursor Tracking
window.addEventListener('mousemove', (e) => {
    hammer.style.left = `${e.clientX}px`;
    hammer.style.top = `${e.clientY}px`;
});

window.addEventListener('mousedown', () => {
    hammer.classList.add('swing');
    setTimeout(() => hammer.classList.remove('swing'), 100);
});

// Event Listeners for Holes (Touch & Click)
holes.forEach(hole => {
    hole.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        whackHole(hole);
    });
});

// UI Buttons
startBtn.addEventListener('click', startGame);
resumeBtn.addEventListener('click', resumeGame);
restartFromPauseBtn.addEventListener('click', () => {
    pauseScreen.classList.remove('active');
    startGame();
});
restartBtn.addEventListener('click', startGame);
pauseBtn.addEventListener('click', pauseGame);

// Initial Setup
loadHighscore();
updateArticleBanner();
