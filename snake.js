(function () {
    const canvas = document.getElementById('canvas-snake');
    const ctx = canvas.getContext('2d');
    const GRID = 20;
    const CELL = canvas.width / GRID;

    let snake = [];
    let dir = { x: 1, y: 0 };
    let inputQueue = [];
    let food = null;
    let bonusFood = null;
    let bonusTimer = 0;
    let score = 0;
    let bestScore = parseInt(localStorage.getItem('snake_best_score'), 10) || 0;
    let loopId = null;
    let isPaused = false;
    let isGameOver = false;
    let isWaitingStart = true;

    const scoreEl = document.getElementById('snake-score');
    const bestEl = document.getElementById('snake-best');
    const modalEl = document.getElementById('modal-snake');
    const diffEl = document.getElementById('snake-diff');
    const pauseBtn = document.getElementById('pause-snake');

    bestEl.innerText = bestScore;

    function getBaseSpeed() {
        const d = diffEl.value;
        if (d === 'easy') return 145;
        if (d === 'hard') return 75;
        return 110;
    }

    function getCurrentSpeed() {
        const base = getBaseSpeed();
        const speedup = Math.min(40, Math.floor(score / 30) * 3);
        return Math.max(55, base - speedup);
    }

    function randomFreeCell() {
        const occupied = new Set(snake.map(s => s.x + ',' + s.y));
        if (food) occupied.add(food.x + ',' + food.y);
        if (bonusFood) occupied.add(bonusFood.x + ',' + bonusFood.y);

        const free = [];
        for (let x = 0; x < GRID; x++) {
            for (let y = 0; y < GRID; y++) {
                if (!occupied.has(x + ',' + y)) free.push({ x, y });
            }
        }
        if (free.length === 0) return null;
        return free[Math.floor(Math.random() * free.length)];
    }

    function spawnFood() {
        food = randomFreeCell();
    }

    function drawRoundedRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.fill();
    }

    function drawSnakeGame() {
        // Background
        ctx.fillStyle = '#151824';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Subtle grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        for (let i = 1; i < GRID; i++) {
            ctx.beginPath();
            ctx.moveTo(i * CELL, 0);
            ctx.lineTo(i * CELL, canvas.height);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, i * CELL);
            ctx.lineTo(canvas.width, i * CELL);
            ctx.stroke();
        }

        // Normal food (red apple)
        if (food) {
            const cx = food.x * CELL + CELL / 2;
            const cy = food.y * CELL + CELL / 2;
            ctx.save();
            ctx.shadowColor = '#ff7675';
            ctx.shadowBlur = 10;
            ctx.fillStyle = '#ff5252';
            ctx.beginPath();
            ctx.arc(cx, cy + 1, CELL * 0.38, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Leaf
            ctx.fillStyle = '#55efc4';
            ctx.beginPath();
            ctx.ellipse(cx + 3, cy - 6, 4, 2.2, -0.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // Bonus food (golden apple)
        if (bonusFood) {
            const cx = bonusFood.x * CELL + CELL / 2;
            const cy = bonusFood.y * CELL + CELL / 2;
            const pulse = 1 + Math.sin(Date.now() / 120) * 0.1;
            ctx.save();
            ctx.shadowColor = '#ffeaa7';
            ctx.shadowBlur = 14;
            ctx.fillStyle = '#fdcb6e';
            ctx.beginPath();
            ctx.arc(cx, cy + 1, CELL * 0.4 * pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Remaining progress arc
            ctx.strokeStyle = '#00cec9';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy + 1, CELL * 0.48, -Math.PI / 2, -Math.PI / 2 + (bonusTimer / 60) * Math.PI * 2);
            ctx.stroke();
        }

        // Snake body
        for (let i = snake.length - 1; i >= 0; i--) {
            const seg = snake[i];
            const isHead = i === 0;
            const ratio = 1 - (i / Math.max(snake.length, 1)) * 0.55;
            if (isHead) {
                ctx.fillStyle = '#00cec9';
            } else {
                const g = Math.floor(170 + 60 * ratio);
                const b = Math.floor(140 + 60 * ratio);
                ctx.fillStyle = `rgb(0, ${g}, ${b})`;
            }
            const pad = isHead ? 1 : 2;
            drawRoundedRect(
                seg.x * CELL + pad,
                seg.y * CELL + pad,
                CELL - pad * 2,
                CELL - pad * 2,
                isHead ? 6 : 5
            );

            // Eyes on head
            if (isHead) {
                ctx.fillStyle = '#1e1e2f';
                const ex1 = seg.x * CELL + (dir.x === 1 ? 13 : dir.x === -1 ? 5 : 5);
                const ey1 = seg.y * CELL + (dir.y === 1 ? 13 : dir.y === -1 ? 5 : 5);
                const ex2 = seg.x * CELL + (dir.x === 1 ? 13 : dir.x === -1 ? 5 : 13);
                const ey2 = seg.y * CELL + (dir.y === 1 ? 13 : dir.y === -1 ? 5 : 13);
                ctx.beginPath();
                ctx.arc(ex1, ey1, 2.3, 0, Math.PI * 2);
                ctx.arc(ex2, ey2, 2.3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Start prompt overlay on canvas
        if (isWaitingStart && !isGameOver) {
            ctx.fillStyle = 'rgba(20, 24, 30, 0.55)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#00cec9';
            ctx.font = 'bold 18px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Nhấn phím mũi tên hoặc WASD để bắt đầu', canvas.width / 2, canvas.height / 2);
        }
    }

    function scheduleNextTick() {
        clearTimeout(loopId);
        if (isPaused || isGameOver || isWaitingStart) return;
        loopId = setTimeout(tickSnake, getCurrentSpeed());
    }

    function showSnakeModal(title, msg) {
        modalEl.style.display = 'flex';
        modalEl.innerHTML =
            '<div class="aim-result-box">' +
                '<h3>' + title + '</h3>' +
                '<p>' + msg + '</p>' +
                '<p>🏆 Kỷ lục: <strong>' + bestScore + '</strong></p>' +
                '<button type="button" class="action-btn" id="modal-snake-btn" style="margin-top:14px;">Chơi Lại Ngay</button>' +
            '</div>';
        document.getElementById('modal-snake-btn').addEventListener('click', initSnake);
    }

    function endSnake(won) {
        isGameOver = true;
        clearTimeout(loopId);
        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem('snake_best_score', bestScore);
            bestEl.innerText = bestScore;
        }
        if (won) {
            showSnakeModal('🏆 Chiến Thắng Tuyệt Đối!', 'Bạn đã lấp đầy toàn bộ bản đồ với <strong>' + score + '</strong> điểm!');
        } else {
            showSnakeModal('🐍 Rắn Đã Đụng Tường / Thân!', 'Điểm số đạt được: <strong>' + score + '</strong>');
        }
    }

    function tickSnake() {
        if (isPaused || isGameOver || isWaitingStart) return;

        if (inputQueue.length > 0) {
            dir = inputQueue.shift();
        }

        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

        // Wall collision
        if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID) {
            endSnake(false);
            return;
        }

        // Self collision (ignore tail if not growing)
        const willEatNormal = food && head.x === food.x && head.y === food.y;
        const willEatBonus = bonusFood && head.x === bonusFood.x && head.y === bonusFood.y;
        const checkLen = (willEatNormal || willEatBonus) ? snake.length : snake.length - 1;
        for (let i = 0; i < checkLen; i++) {
            if (snake[i].x === head.x && snake[i].y === head.y) {
                endSnake(false);
                return;
            }
        }

        snake.unshift(head);

        if (willEatNormal) {
            score += 10;
            scoreEl.innerText = score;
            if (score > bestScore) {
                bestScore = score;
                localStorage.setItem('snake_best_score', bestScore);
                bestEl.innerText = bestScore;
            }
            spawnFood();
            if (!food) {
                drawSnakeGame();
                endSnake(true);
                return;
            }
            // Occasionally spawn golden bonus apple
            if (!bonusFood && Math.random() < 0.22) {
                bonusFood = randomFreeCell();
                bonusTimer = 60;
            }
        } else if (willEatBonus) {
            score += 30;
            scoreEl.innerText = score;
            if (score > bestScore) {
                bestScore = score;
                localStorage.setItem('snake_best_score', bestScore);
                bestEl.innerText = bestScore;
            }
            bonusFood = null;
            bonusTimer = 0;
        } else {
            snake.pop();
        }

        if (bonusFood) {
            bonusTimer--;
            if (bonusTimer <= 0) {
                bonusFood = null;
            }
        }

        drawSnakeGame();
        scheduleNextTick();
    }

    function togglePauseSnake() {
        if (isGameOver || isWaitingStart) return;
        isPaused = !isPaused;
        pauseBtn.innerText = isPaused ? 'Tiếp Tục' : 'Tạm Dừng';
        if (isPaused) {
            clearTimeout(loopId);
            ctx.fillStyle = 'rgba(20, 24, 30, 0.55)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ffeaa7';
            ctx.font = 'bold 24px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⏸️ Đang Tạm Dừng', canvas.width / 2, canvas.height / 2);
        } else {
            drawSnakeGame();
            scheduleNextTick();
        }
    }

    function stopSnake() {
        clearTimeout(loopId);
        loopId = null;
    }

    function initSnake() {
        stopSnake();
        modalEl.style.display = 'none';
        snake = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        dir = { x: 1, y: 0 };
        inputQueue = [];
        bonusFood = null;
        bonusTimer = 0;
        score = 0;
        isPaused = false;
        isGameOver = false;
        isWaitingStart = true;

        scoreEl.innerText = '0';
        bestEl.innerText = bestScore;
        pauseBtn.innerText = 'Tạm Dừng';

        spawnFood();
        drawSnakeGame();
    }

    document.addEventListener('keydown', (e) => {
        if (currentGame !== 'snake') return;
        const k = e.key.toLowerCase();

        if (k === ' ' || k === 'p') {
            e.preventDefault();
            togglePauseSnake();
            return;
        }

        let nextDir = null;
        if (k === 'arrowup' || k === 'w') nextDir = { x: 0, y: -1 };
        else if (k === 'arrowdown' || k === 's') nextDir = { x: 0, y: 1 };
        else if (k === 'arrowleft' || k === 'a') nextDir = { x: -1, y: 0 };
        else if (k === 'arrowright' || k === 'd') nextDir = { x: 1, y: 0 };

        if (!nextDir) return;
        e.preventDefault();
        if (isGameOver || isPaused) return;

        const lastDir = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir;
        // Prevent 180-degree reversal
        if (nextDir.x === -lastDir.x && nextDir.y === -lastDir.y) return;
        if (nextDir.x === lastDir.x && nextDir.y === lastDir.y && !isWaitingStart) return;

        if (isWaitingStart) {
            isWaitingStart = false;
            dir = nextDir;
            drawSnakeGame();
            scheduleNextTick();
            return;
        }

        if (inputQueue.length < 2) {
            inputQueue.push(nextDir);
        }
    });

    document.getElementById('restart-snake').addEventListener('click', initSnake);
    pauseBtn.addEventListener('click', togglePauseSnake);
    diffEl.addEventListener('change', initSnake);

    document.getElementById('back-snake').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    });

    document.getElementById('fullscreen-snake').addEventListener('click', () => {
        const sec = document.getElementById('game-snake');
        if (!document.fullscreenElement) sec.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
    });

    document.addEventListener('fullscreenchange', () => {
        const btn = document.getElementById('fullscreen-snake');
        if (btn) btn.innerText = document.fullscreenElement === document.getElementById('game-snake') ? '🗗 Thu nhỏ' : '⛶ Toàn màn hình';
    });

    window.initSnake = initSnake;
    window.stopSnake = stopSnake;
})();
