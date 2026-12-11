(function () {
    const canvas = document.getElementById('canvas-apple');
    const ctx = canvas.getContext('2d');

    const scoreEl = document.getElementById('apple-score');
    const bestEl = document.getElementById('apple-best');
    const livesEl = document.getElementById('apple-lives');
    const levelEl = document.getElementById('apple-level');
    const modalEl = document.getElementById('modal-apple');
    const pauseBtn = document.getElementById('pause-apple');

    let basket = { x: 175, y: canvas.height - 46, w: 90, h: 28, speed: 6.5 };
    let items = [];
    let effects = [];
    let keys = { left: false, right: false };
    let score = 0;
    let bestScore = parseInt(localStorage.getItem('apple_best_score'), 10) || 0;
    let lives = 3;
    let level = 1;
    let rafId = null;
    let lastTime = 0;
    let spawnAccumulator = 0;
    let flashAlpha = 0;
    let isPaused = false;
    let isGameOver = false;

    bestEl.innerText = bestScore;

    function updateHUD() {
        scoreEl.innerText = score;
        bestEl.innerText = bestScore;
        levelEl.innerText = level;
        livesEl.innerText = lives > 0 ? '❤️'.repeat(lives) : '💔';
    }

    function addEffect(x, y, text, color) {
        effects.push({ x, y, text, color, life: 1.0 });
    }

    function spawnItem() {
        const rand = Math.random();
        let type = 'red';
        if (rand < 0.16 + Math.min(0.12, level * 0.015)) {
            type = 'bomb';
        } else if (rand < 0.28) {
            type = 'gold';
        } else if (lives < 3 && rand > 0.95) {
            type = 'heart';
        }

        const radius = type === 'gold' ? 15 : 17;
        const baseSpeed = 140 + level * 22 + Math.random() * 55;
        const speed = type === 'gold' ? baseSpeed * 1.25 : baseSpeed;

        items.push({
            x: radius + 12 + Math.random() * (canvas.width - (radius + 12) * 2),
            y: -radius,
            r: radius,
            speed,
            type,
            swayPhase: Math.random() * Math.PI * 2
        });
    }

    function drawBackground() {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#162038');
        grad.addColorStop(0.75, '#1b2845');
        grad.addColorStop(1, '#1e352f');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Ground strip
        ctx.fillStyle = '#264639';
        ctx.fillRect(0, canvas.height - 20, canvas.width, 20);
        ctx.fillStyle = '#2ecc71';
        ctx.fillRect(0, canvas.height - 22, canvas.width, 3);
    }

    function drawBasket() {
        const { x, y, w, h } = basket;
        ctx.save();
        // Basket body (trapezoid)
        ctx.fillStyle = '#d35400';
        ctx.beginPath();
        ctx.moveTo(x + 4, y);
        ctx.lineTo(x + w - 4, y);
        ctx.lineTo(x + w - 12, y + h);
        ctx.lineTo(x + 12, y + h);
        ctx.closePath();
        ctx.fill();

        // Woven lines
        ctx.strokeStyle = 'rgba(255, 234, 167, 0.35)';
        ctx.lineWidth = 2;
        for (let i = 1; i < 4; i++) {
            const lx = x + (w / 4) * i;
            ctx.beginPath();
            ctx.moveTo(lx, y + 3);
            ctx.lineTo(lx, y + h - 2);
            ctx.stroke();
        }

        // Basket rim
        ctx.fillStyle = '#f39c12';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x, y - 5, w, 9, 4) : ctx.rect(x, y - 5, w, 9);
        ctx.fill();
        ctx.restore();
    }

    function drawItem(it) {
        ctx.save();
        if (it.type === 'red' || it.type === 'gold') {
            const isGold = it.type === 'gold';
            ctx.shadowColor = isGold ? '#fdcb6e' : '#ff7675';
            ctx.shadowBlur = isGold ? 12 : 6;
            ctx.fillStyle = isGold ? '#f1c40f' : '#e74c3c';
            ctx.beginPath();
            ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
            ctx.fill();

            // Shine
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath();
            ctx.arc(it.x - 5, it.y - 5, 4, 0, Math.PI * 2);
            ctx.fill();

            // Stem & leaf
            ctx.strokeStyle = '#8e5a2b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(it.x, it.y - it.r + 2);
            ctx.lineTo(it.x + 2, it.y - it.r - 6);
            ctx.stroke();

            ctx.fillStyle = '#2ecc71';
            ctx.beginPath();
            ctx.ellipse(it.x + 6, it.y - it.r - 3, 5, 2.5, -0.4, 0, Math.PI * 2);
            ctx.fill();
        } else if (it.type === 'bomb') {
            ctx.fillStyle = '#2d3436';
            ctx.strokeStyle = '#636e72';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Fuse & spark
            ctx.strokeStyle = '#dfe6e9';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(it.x, it.y - it.r);
            ctx.quadraticCurveTo(it.x + 6, it.y - it.r - 8, it.x + 10, it.y - it.r - 4);
            ctx.stroke();

            ctx.fillStyle = '#ff7675';
            ctx.beginPath();
            ctx.arc(it.x + 10, it.y - it.r - 4, 3.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ff7675';
            ctx.font = 'bold 14px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('✕', it.x, it.y + 1);
        } else if (it.type === 'heart') {
            ctx.font = '24px Segoe UI Emoji, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('❤️', it.x, it.y);
        }
        ctx.restore();
    }

    function drawEffects(dt) {
        for (let i = effects.length - 1; i >= 0; i--) {
            const ef = effects[i];
            ef.y -= 45 * dt;
            ef.life -= dt * 1.4;
            if (ef.life <= 0) {
                effects.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, ef.life);
            ctx.fillStyle = ef.color;
            ctx.font = 'bold 17px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(ef.text, ef.x, ef.y);
            ctx.restore();
        }
    }

    function endAppleGame() {
        isGameOver = true;
        cancelAnimationFrame(rafId);
        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem('apple_best_score', bestScore);
            updateHUD();
        }
        modalEl.style.display = 'flex';
        modalEl.innerHTML =
            '<div class="aim-result-box">' +
                '<h3>🍎 Hết Mạng Rồi!</h3>' +
                '<p>Điểm số đạt được: <strong>' + score + '</strong></p>' +
                '<p>🏆 Kỷ lục: <strong>' + bestScore + '</strong> (Cấp ' + level + ')</p>' +
                '<button type="button" class="action-btn" id="modal-apple-btn" style="margin-top:14px;">Chơi Lại Ngay</button>' +
            '</div>';
        document.getElementById('modal-apple-btn').addEventListener('click', initApple);
    }

    function loop(ts) {
        if (isPaused || isGameOver) return;
        const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
        lastTime = ts;

        // Keyboard movement
        if (keys.left) basket.x -= basket.speed * 60 * dt;
        if (keys.right) basket.x += basket.speed * 60 * dt;
        basket.x = Math.max(4, Math.min(canvas.width - basket.w - 4, basket.x));

        // Spawn timer
        const spawnInterval = Math.max(0.42, 1.15 - level * 0.08);
        spawnAccumulator += dt;
        if (spawnAccumulator >= spawnInterval) {
            spawnAccumulator = 0;
            spawnItem();
        }

        // Update items
        for (let i = items.length - 1; i >= 0; i--) {
            const it = items[i];
            it.y += it.speed * dt;

            // Check catch collision with basket
            const hitY = it.y + it.r >= basket.y - 4 && it.y - it.r <= basket.y + basket.h * 0.65;
            const hitX = it.x + it.r * 0.6 >= basket.x && it.x - it.r * 0.6 <= basket.x + basket.w;

            if (hitY && hitX) {
                if (it.type === 'red') {
                    score += 10;
                    addEffect(it.x, basket.y - 12, '+10', '#55efc4');
                } else if (it.type === 'gold') {
                    score += 25;
                    addEffect(it.x, basket.y - 12, '+25 ⭐', '#ffeaa7');
                } else if (it.type === 'heart') {
                    lives = Math.min(3, lives + 1);
                    addEffect(it.x, basket.y - 12, '+1 ❤️', '#ff7675');
                } else if (it.type === 'bomb') {
                    lives--;
                    flashAlpha = 0.45;
                    addEffect(it.x, basket.y - 12, '💥 -1 Mạng', '#ff7675');
                }

                level = 1 + Math.floor(score / 100);
                if (score > bestScore) {
                    bestScore = score;
                    localStorage.setItem('apple_best_score', bestScore);
                }
                updateHUD();
                items.splice(i, 1);

                if (lives <= 0) {
                    drawBackground();
                    drawBasket();
                    endAppleGame();
                    return;
                }
                continue;
            }

            // Missed item
            if (it.y - it.r > canvas.height) {
                if (it.type === 'red' || it.type === 'gold') {
                    lives--;
                    flashAlpha = 0.25;
                    addEffect(Math.min(canvas.width - 35, Math.max(35, it.x)), canvas.height - 28, 'Hụt!', '#ff7675');
                    updateHUD();
                    if (lives <= 0) {
                        items.splice(i, 1);
                        drawBackground();
                        drawBasket();
                        endAppleGame();
                        return;
                    }
                }
                items.splice(i, 1);
            }
        }

        // Render
        drawBackground();
        items.forEach(drawItem);
        drawBasket();
        drawEffects(dt);

        if (flashAlpha > 0) {
            ctx.fillStyle = `rgba(255, 71, 87, ${flashAlpha})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            flashAlpha = Math.max(0, flashAlpha - dt * 1.5);
        }

        rafId = requestAnimationFrame(loop);
    }

    function togglePauseApple() {
        if (isGameOver) return;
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

    function stopApple() {
        cancelAnimationFrame(rafId);
        rafId = null;
        keys.left = false;
        keys.right = false;
    }

    function initApple() {
        stopApple();
        modalEl.style.display = 'none';
        basket.x = (canvas.width - basket.w) / 2;
        items = [];
        effects = [];
        score = 0;
        lives = 3;
        level = 1;
        spawnAccumulator = 0.6;
        flashAlpha = 0;
        isPaused = false;
        isGameOver = false;
        pauseBtn.innerText = 'Tạm Dừng';
        updateHUD();
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
    }

    function moveBasketToClientX(clientX) {
        if (currentGame !== 'apple' || isPaused || isGameOver) return;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const cx = (clientX - rect.left) * scaleX;
        basket.x = Math.max(4, Math.min(canvas.width - basket.w - 4, cx - basket.w / 2));
    }

    canvas.addEventListener('mousemove', (e) => moveBasketToClientX(e.clientX));
    canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            e.preventDefault();
            moveBasketToClientX(e.touches[0].clientX);
        }
    }, { passive: false });

    document.addEventListener('keydown', (e) => {
        if (currentGame !== 'apple') return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') { e.preventDefault(); keys.left = true; }
        else if (k === 'arrowright' || k === 'd') { e.preventDefault(); keys.right = true; }
        else if (k === ' ' || k === 'p') { e.preventDefault(); togglePauseApple(); }
    });

    document.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') keys.left = false;
        else if (k === 'arrowright' || k === 'd') keys.right = false;
    });

    document.getElementById('restart-apple').addEventListener('click', initApple);
    pauseBtn.addEventListener('click', togglePauseApple);

    document.getElementById('back-apple').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    });

    document.getElementById('fullscreen-apple').addEventListener('click', () => {
        const sec = document.getElementById('game-apple');
        if (!document.fullscreenElement) sec.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
    });

    document.addEventListener('fullscreenchange', () => {
        const btn = document.getElementById('fullscreen-apple');
        if (btn) btn.innerText = document.fullscreenElement === document.getElementById('game-apple') ? '🗗 Thu nhỏ' : '⛶ Toàn màn hình';
    });

    window.initApple = initApple;
    window.stopApple = stopApple;
})();
