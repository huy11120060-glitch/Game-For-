(function () {
    const canvas = document.getElementById('canvas-brick');
    const ctx = canvas.getContext('2d');

    const levelEl = document.getElementById('brick-level');
    const scoreEl = document.getElementById('brick-score');
    const bestEl = document.getElementById('brick-best');
    const livesEl = document.getElementById('brick-lives');
    const modalEl = document.getElementById('modal-brick');
    const pauseBtn = document.getElementById('pause-brick');

    const TOTAL_LEVELS = 5;
    const ROW_COLORS = ['#ff7675', '#fdcb6e', '#55efc4', '#74b9ff', '#a29bfe', '#fab1a0'];

    // 0 = empty, 1 = normal brick, 2 = armored brick (2 hits)
    const LEVEL_MAPS = [
        [
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 1, 1, 1, 1, 0]
        ],
        [
            [2, 1, 1, 1, 1, 1, 1, 2],
            [1, 2, 1, 1, 1, 1, 2, 1],
            [1, 1, 2, 1, 1, 2, 1, 1],
            [1, 1, 1, 2, 2, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1]
        ],
        [
            [1, 0, 1, 2, 2, 1, 0, 1],
            [1, 1, 2, 1, 1, 2, 1, 1],
            [2, 1, 1, 2, 2, 1, 1, 2],
            [1, 1, 2, 1, 1, 2, 1, 1],
            [1, 0, 1, 1, 1, 1, 0, 1]
        ],
        [
            [2, 2, 2, 2, 2, 2, 2, 2],
            [1, 0, 1, 1, 1, 1, 0, 1],
            [1, 2, 1, 2, 2, 1, 2, 1],
            [1, 0, 1, 1, 1, 1, 0, 1],
            [2, 1, 1, 2, 2, 1, 1, 2]
        ],
        [
            [2, 2, 1, 2, 2, 1, 2, 2],
            [2, 1, 2, 1, 1, 2, 1, 2],
            [1, 2, 2, 2, 2, 2, 2, 1],
            [2, 1, 2, 1, 1, 2, 1, 2],
            [2, 2, 1, 2, 2, 1, 2, 2],
            [1, 1, 1, 1, 1, 1, 1, 1]
        ]
    ];

    let paddle = { x: 185, y: canvas.height - 28, w: 92, baseW: 92, h: 12, speed: 7 };
    let ball = { x: 230, y: 380, r: 7.5, vx: 0, vy: 0, speed: 300, attached: true };
    let trail = [];
    let bricks = [];
    let powerups = [];
    let keys = { left: false, right: false };

    let currentLevel = 0;
    let score = 0;
    let bestScore = parseInt(localStorage.getItem('brick_best_score'), 10) || 0;
    let lives = 3;
    let wideTimer = 0;
    let rafId = null;
    let lastTime = 0;
    let isPaused = false;
    let isEnded = false;

    bestEl.innerText = bestScore;

    function updateHUD() {
        levelEl.innerText = (currentLevel + 1) + '/' + TOTAL_LEVELS;
        scoreEl.innerText = score;
        bestEl.innerText = bestScore;
        livesEl.innerText = lives > 0 ? '❤️'.repeat(lives) : '💔';
    }

    function buildBricks(levelIdx) {
        bricks = [];
        const map = LEVEL_MAPS[levelIdx];
        const cols = map[0].length;
        const padX = 16;
        const topOffset = 42;
        const gap = 6;
        const brickW = (canvas.width - padX * 2 - gap * (cols - 1)) / cols;
        const brickH = 22;

        for (let r = 0; r < map.length; r++) {
            for (let c = 0; c < cols; c++) {
                const hp = map[r][c];
                if (hp > 0) {
                    bricks.push({
                        x: padX + c * (brickW + gap),
                        y: topOffset + r * (brickH + gap),
                        w: brickW,
                        h: brickH,
                        hp,
                        maxHp: hp,
                        color: ROW_COLORS[r % ROW_COLORS.length]
                    });
                }
            }
        }
    }

    function resetBall() {
        ball.attached = true;
        ball.speed = 290 + currentLevel * 22;
        ball.vx = 0;
        ball.vy = 0;
        ball.x = paddle.x + paddle.w / 2;
        ball.y = paddle.y - ball.r - 1;
        trail = [];
    }

    function launchBall() {
        if (!ball.attached || isPaused || isEnded) return;
        ball.attached = false;
        const angle = -Math.PI / 2 + (Math.random() * 0.7 - 0.35);
        ball.vx = Math.cos(angle) * ball.speed;
        ball.vy = Math.sin(angle) * ball.speed;
    }

    function spawnPowerup(x, y) {
        if (Math.random() > 0.22) return;
        const rand = Math.random();
        let type = 'bonus';
        if (rand < 0.48) type = 'wide';
        else if (rand < 0.84) type = 'bonus';
        else type = 'life';

        powerups.push({ x, y, r: 11, vy: 135, type });
    }

    function showBrickModal(title, msg, btnText, onClick) {
        isEnded = true;
        cancelAnimationFrame(rafId);
        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem('brick_best_score', bestScore);
            updateHUD();
        }
        modalEl.style.display = 'flex';
        modalEl.innerHTML =
            '<div class="aim-result-box">' +
                '<h3>' + title + '</h3>' +
                '<p>' + msg + '</p>' +
                '<p>Điểm: <strong>' + score + '</strong> | 🏆 Kỷ lục: <strong>' + bestScore + '</strong></p>' +
                '<button type="button" class="action-btn" id="modal-brick-btn" style="margin-top:14px;">' + btnText + '</button>' +
            '</div>';
        document.getElementById('modal-brick-btn').addEventListener('click', onClick);
    }

    function draw() {
        ctx.fillStyle = '#151824';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Bricks
        for (const b of bricks) {
            ctx.save();
            ctx.fillStyle = b.hp === 2 ? '#dfe6e9' : b.color;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 5) : ctx.rect(b.x, b.y, b.w, b.h);
            ctx.fill();

            // Highlight top edge
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 4);

            // Armor indicator for 2-HP bricks
            if (b.hp === 2) {
                ctx.strokeStyle = '#636e72';
                ctx.lineWidth = 2;
                ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
            }
            ctx.restore();
        }

        // Powerups
        for (const p of powerups) {
            ctx.save();
            ctx.fillStyle = p.type === 'wide' ? '#00cec9' : p.type === 'life' ? '#ff7675' : '#fdcb6e';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1e1e2f';
            ctx.font = 'bold 12px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.type === 'wide' ? '↔' : p.type === 'life' ? '+' : '★', p.x, p.y + 0.5);
            ctx.restore();
        }

        // Ball trail
        for (let i = 0; i < trail.length; i++) {
            const t = trail[i];
            const alpha = ((i + 1) / trail.length) * 0.35;
            ctx.fillStyle = `rgba(0, 206, 201, ${alpha})`;
            ctx.beginPath();
            ctx.arc(t.x, t.y, ball.r * ((i + 1) / trail.length) * 0.85, 0, Math.PI * 2);
            ctx.fill();
        }

        // Paddle
        ctx.save();
        ctx.shadowColor = wideTimer > 0 ? '#55efc4' : '#00cec9';
        ctx.shadowBlur = 10;
        ctx.fillStyle = wideTimer > 0 ? '#55efc4' : '#00cec9';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6) : ctx.rect(paddle.x, paddle.y, paddle.w, paddle.h);
        ctx.fill();
        ctx.restore();

        // Ball
        ctx.save();
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Launch hint
        if (ball.attached && !isEnded) {
            ctx.fillStyle = 'rgba(223, 230, 233, 0.85)';
            ctx.font = 'bold 14px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Click hoặc nhấn Space để phóng bóng', canvas.width / 2, canvas.height - 75);
        }
    }

    function loop(ts) {
        if (isPaused || isEnded) return;
        const dt = Math.min(0.035, (ts - lastTime) / 1000 || 0.016);
        lastTime = ts;

        // Wide paddle timer
        if (wideTimer > 0) {
            wideTimer -= dt;
            if (wideTimer <= 0) {
                const center = paddle.x + paddle.w / 2;
                paddle.w = paddle.baseW;
                paddle.x = Math.max(4, Math.min(canvas.width - paddle.w - 4, center - paddle.w / 2));
            }
        }

        // Paddle keyboard move
        if (keys.left) paddle.x -= paddle.speed * 60 * dt;
        if (keys.right) paddle.x += paddle.speed * 60 * dt;
        paddle.x = Math.max(4, Math.min(canvas.width - paddle.w - 4, paddle.x));

        if (ball.attached) {
            ball.x = paddle.x + paddle.w / 2;
            ball.y = paddle.y - ball.r - 1;
        } else {
            trail.push({ x: ball.x, y: ball.y });
            if (trail.length > 7) trail.shift();

            ball.x += ball.vx * dt;
            ball.y += ball.vy * dt;

            // Left / right walls
            if (ball.x - ball.r < 0) {
                ball.x = ball.r;
                ball.vx = Math.abs(ball.vx);
            } else if (ball.x + ball.r > canvas.width) {
                ball.x = canvas.width - ball.r;
                ball.vx = -Math.abs(ball.vx);
            }

            // Top wall
            if (ball.y - ball.r < 0) {
                ball.y = ball.r;
                ball.vy = Math.abs(ball.vy);
            }

            // Paddle collision
            if (
                ball.vy > 0 &&
                ball.y + ball.r >= paddle.y &&
                ball.y - ball.r <= paddle.y + paddle.h &&
                ball.x + ball.r >= paddle.x &&
                ball.x - ball.r <= paddle.x + paddle.w
            ) {
                const hitPos = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
                const clamped = Math.max(-0.92, Math.min(0.92, hitPos));
                const angle = clamped * (Math.PI / 3); // max 60 degrees from vertical
                ball.speed = Math.min(470, ball.speed + 4);
                ball.vx = Math.sin(angle) * ball.speed;
                ball.vy = -Math.cos(angle) * ball.speed;
                ball.y = paddle.y - ball.r - 0.5;
            }

            // Brick collisions
            for (let i = bricks.length - 1; i >= 0; i--) {
                const b = bricks[i];
                const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
                const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
                const dx = ball.x - closestX;
                const dy = ball.y - closestY;

                if (dx * dx + dy * dy <= ball.r * ball.r) {
                    const overlapLeft = (ball.x + ball.r) - b.x;
                    const overlapRight = (b.x + b.w) - (ball.x - ball.r);
                    const overlapTop = (ball.y + ball.r) - b.y;
                    const overlapBottom = (b.y + b.h) - (ball.y - ball.r);
                    const minOverlapX = Math.min(overlapLeft, overlapRight);
                    const minOverlapY = Math.min(overlapTop, overlapBottom);

                    if (minOverlapX < minOverlapY) {
                        ball.vx = -ball.vx;
                    } else {
                        ball.vy = -ball.vy;
                    }

                    b.hp--;
                    if (b.hp <= 0) {
                        score += b.maxHp === 2 ? 20 : 10;
                        spawnPowerup(b.x + b.w / 2, b.y + b.h / 2);
                        bricks.splice(i, 1);
                    } else {
                        score += 5;
                    }

                    if (score > bestScore) {
                        bestScore = score;
                        localStorage.setItem('brick_best_score', bestScore);
                    }
                    updateHUD();
                    break;
                }
            }

            // Fell below bottom
            if (ball.y - ball.r > canvas.height) {
                lives--;
                updateHUD();
                if (lives <= 0) {
                    draw();
                    showBrickModal(
                        '💥 Hết Mạng!',
                        'Bạn dừng bước ở Màn ' + (currentLevel + 1) + '/' + TOTAL_LEVELS + '.',
                        'Chơi Lại Từ Màn 1',
                        () => initBrick(0)
                    );
                    return;
                } else {
                    resetBall();
                }
            }
        }

        // Update powerups
        for (let i = powerups.length - 1; i >= 0; i--) {
            const p = powerups[i];
            p.y += p.vy * dt;

            if (
                p.y + p.r >= paddle.y &&
                p.y - p.r <= paddle.y + paddle.h &&
                p.x + p.r >= paddle.x &&
                p.x - p.r <= paddle.x + paddle.w
            ) {
                if (p.type === 'wide') {
                    const center = paddle.x + paddle.w / 2;
                    paddle.w = 132;
                    paddle.x = Math.max(4, Math.min(canvas.width - paddle.w - 4, center - paddle.w / 2));
                    wideTimer = 10;
                } else if (p.type === 'life') {
                    lives = Math.min(5, lives + 1);
                } else if (p.type === 'bonus') {
                    score += 50;
                    if (score > bestScore) {
                        bestScore = score;
                        localStorage.setItem('brick_best_score', bestScore);
                    }
                }
                updateHUD();
                powerups.splice(i, 1);
                continue;
            }

            if (p.y - p.r > canvas.height) {
                powerups.splice(i, 1);
            }
        }

        draw();

        // Check level clear
        if (bricks.length === 0) {
            if (currentLevel + 1 < TOTAL_LEVELS) {
                const nextLvl = currentLevel + 1;
                showBrickModal(
                    '🎉 Hoàn Thành Màn ' + (currentLevel + 1) + '!',
                    'Tuyệt vời! Sẵn sàng cho thử thách tiếp theo?',
                    'Sang Màn ' + (nextLvl + 1),
                    () => startBrickLevel(nextLvl, false)
                );
            } else {
                showBrickModal(
                    '🏆 Phá Đảo 5/5 Màn!',
                    'Bạn đã phá sạch mọi viên gạch một cách xuất sắc!',
                    'Chơi Lại Từ Đầu',
                    () => initBrick(0)
                );
            }
            return;
        }

        rafId = requestAnimationFrame(loop);
    }

    function togglePauseBrick() {
        if (isEnded) return;
        isPaused = !isPaused;
        pauseBtn.innerText = isPaused ? 'Tiếp Tục' : 'Tạm Dừng';
        if (isPaused) {
            cancelAnimationFrame(rafId);
            ctx.fillStyle = 'rgba(20, 24, 30, 0.55)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ffeaa7';
            ctx.font = 'bold 24px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⏸️ Đang Tạm Dừng', canvas.width / 2, canvas.height / 2);
        } else {
            lastTime = performance.now();
            rafId = requestAnimationFrame(loop);
        }
    }

    function stopBrick() {
        cancelAnimationFrame(rafId);
        rafId = null;
        keys.left = false;
        keys.right = false;
    }

    function startBrickLevel(levelIdx, resetProgress) {
        stopBrick();
        modalEl.style.display = 'none';
        currentLevel = levelIdx;
        if (resetProgress) {
            score = 0;
            lives = 3;
        }
        wideTimer = 0;
        paddle.w = paddle.baseW;
        paddle.x = (canvas.width - paddle.w) / 2;
        powerups = [];
        isPaused = false;
        isEnded = false;
        pauseBtn.innerText = 'Tạm Dừng';

        buildBricks(currentLevel);
        resetBall();
        updateHUD();
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
    }

    function initBrick(levelIdx) {
        startBrickLevel(levelIdx || 0, true);
    }

    function movePaddleToClientX(clientX) {
        if (currentGame !== 'brick' || isPaused || isEnded) return;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const cx = (clientX - rect.left) * scaleX;
        paddle.x = Math.max(4, Math.min(canvas.width - paddle.w - 4, cx - paddle.w / 2));
    }

    canvas.addEventListener('mousemove', (e) => movePaddleToClientX(e.clientX));
    canvas.addEventListener('click', launchBall);
    canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            e.preventDefault();
            movePaddleToClientX(e.touches[0].clientX);
        }
    }, { passive: false });
    canvas.addEventListener('touchstart', (e) => {
        if (ball.attached) launchBall();
        if (e.touches.length > 0) movePaddleToClientX(e.touches[0].clientX);
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
        if (currentGame !== 'brick') return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') { e.preventDefault(); keys.left = true; }
        else if (k === 'arrowright' || k === 'd') { e.preventDefault(); keys.right = true; }
        else if (k === ' ') {
            e.preventDefault();
            if (ball.attached) launchBall();
            else togglePauseBrick();
        } else if (k === 'p') {
            e.preventDefault();
            togglePauseBrick();
        }
    });

    document.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') keys.left = false;
        else if (k === 'arrowright' || k === 'd') keys.right = false;
    });

    document.getElementById('restart-brick').addEventListener('click', () => initBrick(0));
    pauseBtn.addEventListener('click', togglePauseBrick);

    document.getElementById('back-brick').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    });

    document.getElementById('fullscreen-brick').addEventListener('click', () => {
        const sec = document.getElementById('game-brick');
        if (!document.fullscreenElement) sec.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
    });

    document.addEventListener('fullscreenchange', () => {
        const btn = document.getElementById('fullscreen-brick');
        if (btn) btn.innerText = document.fullscreenElement === document.getElementById('game-brick') ? '🗗 Thu nhỏ' : '⛶ Toàn màn hình';
    });

    window.initBrick = initBrick;
    window.stopBrick = stopBrick;
})();
