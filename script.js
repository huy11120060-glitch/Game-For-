let currentGame = null;
let is2048Ready = false;
let memTimer = null;
let aimTimer = null;

const allGameIds = ['2048', 'memory', 'aim', 'snake', 'apple', 'brick'];

function stopAllGames() {
    clearInterval(memTimer);
    clearInterval(aimTimer);
    if (typeof stopSnake === 'function') stopSnake();
    if (typeof stopApple === 'function') stopApple();
    if (typeof stopBrick === 'function') stopBrick();
}

function openGame(gameName) {
    currentGame = gameName;
    stopAllGames();

    document.getElementById('welcome-screen').style.display = 'none';
    allGameIds.forEach(id => {
        document.getElementById('game-' + id).classList.remove('active');
        document.getElementById('btn-' + id).classList.remove('active');
    });

    document.getElementById('game-' + gameName).classList.add('active');
    document.getElementById('btn-' + gameName).classList.add('active');

    if (gameName === '2048') {
        if (!is2048Ready) {
            init2048();
            is2048Ready = true;
        }
    } else if (gameName === 'memory') {
        startMemoryLevel(0);
    } else if (gameName === 'aim') {
        initAimLab();
    } else if (gameName === 'snake') {
        initSnake();
    } else if (gameName === 'apple') {
        initApple();
    } else if (gameName === 'brick') {
        initBrick(0);
    }
}

function goHome() {
    currentGame = null;
    stopAllGames();

    allGameIds.forEach(id => {
        document.getElementById('game-' + id).classList.remove('active');
        document.getElementById('btn-' + id).classList.remove('active');
    });

    document.getElementById('welcome-screen').style.display = 'flex';
}

document.getElementById('btn-2048').addEventListener('click', () => openGame('2048'));
document.getElementById('btn-memory').addEventListener('click', () => openGame('memory'));
document.getElementById('btn-aim').addEventListener('click', () => openGame('aim'));
document.getElementById('btn-snake').addEventListener('click', () => openGame('snake'));
document.getElementById('btn-apple').addEventListener('click', () => openGame('apple'));
document.getElementById('btn-brick').addEventListener('click', () => openGame('brick'));

document.getElementById('back-2048').addEventListener('click', goHome);
document.getElementById('back-memory').addEventListener('click', goHome);
document.getElementById('back-aim').addEventListener('click', goHome);
document.getElementById('back-snake').addEventListener('click', goHome);
document.getElementById('back-apple').addEventListener('click', goHome);
document.getElementById('back-brick').addEventListener('click', goHome);

document.getElementById('restart-memory').addEventListener('click', () => startMemoryLevel(0));
document.getElementById('restart-aim').addEventListener('click', initAimLab);
