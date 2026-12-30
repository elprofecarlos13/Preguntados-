const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const src = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
function setup() {
    const elements = new Map(), data = new Map();
    let writeFails = false;
    function elem() {
        const classes = new Set();
        return {
            children: [], value: '', textContent: '', style: {}, dataset: {},
            classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
            addEventListener() {}, setAttribute() {}, removeAttribute() {}, focus() {}, querySelector() { return null; },
            querySelectorAll() { return []; }, appendChild(child) { this.children.push(child); },
            set innerHTML(v) { this._html = v; this.children = []; },
            get innerHTML() { return this._html || ''; },
        };
    }
    const get = (id) => {
        if (!elements.has(id)) elements.set(id, elem());
        return elements.get(id);
    };
    const document = {
        body: elem(), getElementById: get, createElement: elem,
        querySelectorAll(selector) { return selector === '.option-btn' ? get('options-grid').children : []; },
        addEventListener() {},
    };
    const context = vm.createContext({
        document, window: { scrollTo() {} }, confirm: () => true,
        console: { warn() {}, error() {} },
        localStorage: {
            getItem: k => data.get(k) ?? null,
            setItem(k, v) { if (writeFails) throw Error('blocked'); data.set(k, v); }
        }
    });
    vm.runInContext(src('preguntas.js'), context);
    vm.runInContext(src('app.js'), context);
    const app = vm.runInContext('app', context), bank = vm.runInContext('BANCO_PREGUNTAS', context);
    app.init();
    const start = (name = 'Ana') => { get('player-name').value = name; app.startGame(); app.selectCategory('matematicas'); };
    function answer(correct = true) {
        const q = app.state.questions[app.state.currentQuestionIndex];
        const idx = correct ? q.correcta : (q.correcta + 1) % 4;
        app.handleAnswer(idx, get('options-grid').children[idx]);
    }
    return { app, bank, data, get, start, answer, failWrites: () => { writeFails = true; } };
}
const plain = v => JSON.parse(JSON.stringify(v));

test('siete categorías y 356 preguntas únicas con opciones válidas', () => {
    const { bank } = setup();
    assert.equal(Object.keys(bank).length, 7);
    const all = Object.values(bank).flatMap(c => c.preguntas);
    assert.equal(all.length, 356);
    assert.equal(new Set(all.map(q => q.pregunta)).size, 356);
    for (const q of all) {
        assert.equal(q.opciones.length, 4);
        assert.equal(new Set(q.opciones).size, 4);
        assert.ok(Number.isInteger(q.correcta) && q.correcta >= 0 && q.correcta < 4);
    }
    const medico = all.find(q => q.pregunta.includes('MÉDICO'));
    assert.equal(medico.opciones[medico.correcta], 'Mé');
});

test('permutar preguntas y opciones conserva respuesta y no altera banco', () => {
    const { app, bank, start } = setup();
    const initial = plain(bank);
    start();
    assert.equal(app.state.questions.length, 5);
    for (const q of app.state.questions) {
        const original = bank.matematicas.preguntas.find(item => item.pregunta === q.pregunta);
        assert.equal(q.opciones[q.correcta], original.opciones[original.correcta]);
    }
    assert.deepEqual(plain(bank), initial);
});

test('dos rondas perfectas acumulan 50 y doble avance no omite preguntas', () => {
    const { app, start, answer } = setup(); start();
    app.nextQuestion(); assert.equal(app.state.currentQuestionIndex, 0);
    for (let i = 0; i < 5; i++) {
        answer(); answer(); app.nextQuestion(); app.nextQuestion();
    }
    assert.equal(app.getPlayerTotal('Ana'), 25);
    assert.equal(app.state.activeScreen, 'screen-report');
    app.playAgain(); app.selectCategory('matematicas');
    for (let i = 0; i < 5; i++) { answer(); app.nextQuestion(); }
    assert.equal(app.getPlayerTotal('Ana'), 50);
});

test('primeras dos preguntas sin descuento; error posterior resta 2', () => {
    const { app, start, answer } = setup(); start();
    answer(); app.nextQuestion();
    answer(false); assert.equal(app.state.roundPoints, 5); app.nextQuestion();
    answer(false); assert.equal(app.state.roundPoints, 3);
});

test('escudo cuesta 3, se puede deshacer antes de responder, protege dos respuestas', () => {
    const { app, start, answer } = setup(); start();
    answer(); app.nextQuestion(); answer(); app.nextQuestion();
    app.activateShield(); assert.equal(app.state.roundPoints, 7);
    assert.equal(app.state.shieldQuestionsLeft, 2);
    app.undoLastAction(); assert.equal(app.state.roundPoints, 10);
    assert.equal(app.state.shieldQuestionsLeft, 0);
    assert.equal(app.state.powerUsesLeft.shield, 1);
    app.activateShield();
    answer(); assert.equal(app.state.shieldQuestionsLeft, 1);
    app.undoLastAction(); assert.equal(app.state.roundPoints, 12);
    app.nextQuestion(); answer(false); assert.equal(app.state.shieldQuestionsLeft, 0);
    assert.equal(app.state.roundPoints, 12);
    app.nextQuestion(); answer(false); assert.equal(app.state.roundPoints, 10);
});

test('sabotaje valida objetivo y deshacer restaura puntos exactos, sin inflación', () => {
    const { app, start, answer } = setup();
    app.saveScore('Rival', 2);
    start(); answer(); app.nextQuestion();
    app.applySabotage('Inexistente'); assert.equal(app.state.roundPoints, 5);
    app.applySabotage('Ana'); assert.equal(app.state.roundPoints, 5);
    app.applySabotage('Rival'); assert.equal(app.getPlayerTotal('Rival'), 0);
    assert.equal(app.state.roundPoints, 0);
    app.undoLastAction(); assert.equal(app.getPlayerTotal('Rival'), 2);
    assert.equal(app.state.roundPoints, 5);
    assert.equal(app.state.powerUsesLeft.sabotage, 1);
});

test('salir de una ronda guarda una vez; ranking sin jugador pide nombre', () => {
    const { app, start, answer, get } = setup(); start(); answer();
    app.cancelGame(); assert.equal(app.getPlayerTotal('Ana'), 5);
    assert.equal(app.state.playerName, '');
    app.cancelGame();
    app.showRanking(); app.playAgain();
    assert.equal(app.state.activeScreen, 'screen-home');
    assert.equal(get('player-name').value, '');
    assert.equal(app.getRanking().length, 1);
});

test('más de cincuenta jugadores conservados aunque se muestren los 50 primeros', () => {
    const { app } = setup();
    for (let i = 0; i < 60; i++) app.saveScore('Estudiante ' + i, i);
    assert.equal(app.getRanking().length, 60);
    assert.equal(app.getPlayerTotal('Estudiante 1'), 1);
    assert.equal(app.getPlayerTotal('Estudiante 59'), 59);
});

test('ranking dañado no bloquea; fallback de sesión si falla escritura', () => {
    const { app, data, failWrites } = setup();
    data.set(app.STORAGE_KEY, '{"error": true}');
    assert.equal(app.getRanking().length, 0);
    app.saveScore('Ana', 5); assert.equal(app.getPlayerTotal('Ana'), 5);
    failWrites();
    app.saveScore('Ana', 10); assert.equal(app.getPlayerTotal('Ana'), 10);
});
