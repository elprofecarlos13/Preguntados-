/**
 * PREGUNTADOS EDUCATIVO - Lógica del Juego
 * Autor: Profesor Carlos Simancas
 * Copyright (C) 2026 Profesor Carlos Simancas
 * SPDX-License-Identifier: GPL-3.0-or-later
 * 
 * Descripción: Maneja la navegación SPA, la lógica de preguntas,
 * puntuación, aleatorización y persistencia en LocalStorage.
 */

const app = {
    // ---------- Estado del juego ----------
    state: {
        playerName: '',
        currentCategory: null,
        questions: [],
        currentQuestionIndex: 0,
        roundPoints: 0,
        correctAnswers: 0,
        basePoints: 0,
        totalQuestionsPerRound: 5,
        pointsPerCorrect: 5,
        pointsPerWrong: 2,
        safeZoneQuestions: 2,
        shieldQuestionsLeft: 0,
        answered: false,
        roundActive: false,
        activeScreen: 'screen-home'
    },

    // ---------- Constantes ----------
    STORAGE_KEY: 'preguntados_educativo_ranking',
    // Cache de sesión: permite jugar si el navegador bloquea el almacenamiento.
    rankingCache: [],
    memoryOnlyRanking: false,

    // ---------- Inicialización ----------
    init() {
        this.renderCategories();
        this.setupEnterKey();
        // inicializar límites y usos de poderes
        this.state.powerLimits = { shield: 1, sabotage: 1 };
        this.state.powerUsesLeft = { shield: 1, sabotage: 1 };
        this.state.powerCosts = { shield: 3, sabotage: 5 };
        this.state.lastAction = null; // para undo
        this.loadActionLog();
        document.body.dataset.screen = this.state.activeScreen;
    },

    // ---------- Navegación entre pantallas ----------
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
        this.state.activeScreen = screenId;
        document.body.dataset.screen = screenId;
        window.scrollTo(0, 0);
        document.getElementById(screenId).querySelector('h2')?.focus({ preventScroll: true });
    },

    goHome() {
        this.resetRoundState();
        this.state.playerName = '';
        this.state.basePoints = 0;
        document.getElementById('player-name').value = '';
        document.getElementById('name-error').classList.remove('visible');
        document.getElementById('player-name').removeAttribute('aria-invalid');
        this.showScreen('screen-home');
    },

    // ---------- Utilidades de UI ----------
    scrollToTop() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    cancelGame() {
        if (!this.state.roundActive) { this.goHome(); return; }
        const total = (this.state.basePoints || 0) + (this.state.roundPoints || 0);
        const ok = confirm(`¿Deseas cancelar la partida actual? Se guardarán ${total} puntos en el ranking.`);
        if (!ok) return;
        this.saveLiveScore();
        this.goHome();
    },

    saveAndExit() {
        this.cancelGame();
    },

    // ---------- Pantalla 1: Inicio ----------
    setupEnterKey() {
        document.getElementById('player-name').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.startGame();
        });
    },

    startGame() {
        const nameInput = document.getElementById('player-name');
        const name = nameInput.value.trim().normalize('NFC').replace(/\s+/g, ' ');
        const errorMsg = document.getElementById('name-error');

        if (name.length < 2 || name.length > 20) {
            errorMsg.classList.add('visible');
            nameInput.setAttribute('aria-invalid', 'true');
            nameInput.focus();
            return;
        }

        errorMsg.classList.remove('visible');
        nameInput.removeAttribute('aria-invalid');
        this.resetRoundState();
        this.state.playerName = name;
        // Guardar puntos base del jugador (para evitar doble conteo)
        this.state.basePoints = this.getPlayerTotal(this.state.playerName) || 0;
        this.showScreen('screen-categories');
    },

    // ---------- Pantalla 2: Categorías ----------
    renderCategories() {
        const grid = document.getElementById('categories-grid');
        grid.innerHTML = '';

        Object.keys(BANCO_PREGUNTAS).forEach(key => {
            const cat = BANCO_PREGUNTAS[key];
            const btn = document.createElement('button');
            btn.className = `category-card ${cat.color}`;
            btn.setAttribute('aria-label', `Categoría ${cat.nombre}`);
            btn.innerHTML = `
                <span class="category-icon">${cat.icono}</span>
                <span class="category-name">${cat.nombre}</span>
            `;
            btn.onclick = () => this.selectCategory(key);
            grid.appendChild(btn);
        });
    },

    selectCategory(categoryKey) {
        if (this.state.activeScreen !== 'screen-categories' || !this.state.playerName || !Object.hasOwn(BANCO_PREGUNTAS, categoryKey)) return;
        this.state.currentCategory = categoryKey;
        this.state.basePoints = this.getPlayerTotal(this.state.playerName);
        this.prepareQuestions();
        this.showScreen('screen-question');
        this.renderQuestion();
    },

    // ---------- Preparación de preguntas ----------
    prepareQuestions() {
        const allQuestions = this.shuffle(BANCO_PREGUNTAS[this.state.currentCategory].preguntas);
        // Las opciones también se barajan: se conserva el índice correcto.
        this.state.questions = allQuestions.slice(0, this.state.totalQuestionsPerRound).map(q => {
            const order = this.shuffle(q.opciones.map((_, index) => index));
            return { ...q, opciones: order.map(i => q.opciones[i]), correcta: order.indexOf(q.correcta) };
        });
        this.state.roundActive = this.state.questions.length > 0;
        this.state.currentQuestionIndex = 0;
        this.state.roundPoints = 0;
        this.state.correctAnswers = 0;
        this.state.shieldQuestionsLeft = 0;
        this.state.answered = false;
    },

    shuffle(items) {
        const copy = [...items];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    },

    updatePoints() {
        document.getElementById('round-points').textContent = this.state.roundPoints;
    },

    // ---------- Poderes y zonas de seguridad ----------
    updatePowerState() {
        const shieldBtn = document.getElementById('btn-shield');
        const sabotageBtn = document.getElementById('btn-sabotage');
        const hint = document.getElementById('power-hint');

        if (!shieldBtn || !sabotageBtn || !hint) return;

        const inSafeZone = this.state.currentQuestionIndex < this.state.safeZoneQuestions;
        const shieldActive = this.state.shieldQuestionsLeft > 0;

        if (inSafeZone) {
            hint.textContent = 'Zona segura activa: en las primeras 2 preguntas no pierdes puntos.';
        } else if (shieldActive) {
            hint.textContent = `Escudo activo: quedan ${this.state.shieldQuestionsLeft} pregunta(s) protegida(s).`;
        } else {
            hint.textContent = 'Sin protección: cada error resta 2 puntos.';
        }

        const noShieldUses = !(this.state.powerUsesLeft && this.state.powerUsesLeft.shield > 0);
        const noSabUses = !(this.state.powerUsesLeft && this.state.powerUsesLeft.sabotage > 0);

        shieldBtn.disabled = !this.state.roundActive || shieldActive || this.state.answered || noShieldUses;
        sabotageBtn.disabled = !this.state.roundActive || this.state.answered || noSabUses;
    },

    activateShield() {
        if (!this.state.roundActive || this.state.answered || this.state.shieldQuestionsLeft > 0) return;
        if (this.state.powerUsesLeft.shield <= 0) {
            this.showFeedback(false, 'No te quedan usos de Escudo.');
            return;
        }

        // aplicar coste si corresponde
        const cost = this.state.powerCosts.shield;
        if (this.state.roundPoints < cost && this.state.basePoints + this.state.roundPoints < cost) {
            this.showFeedback(false, 'No tienes suficientes puntos para activar Escudo.');
            return;
        }

        const previous = { roundPoints: this.state.roundPoints, basePoints: this.state.basePoints, shieldQuestionsLeft: this.state.shieldQuestionsLeft };
        // deducir coste preferentemente de roundPoints
        if (this.state.roundPoints >= cost) {
            this.state.roundPoints -= cost;
        } else {
            const remaining = cost - this.state.roundPoints;
            this.state.roundPoints = 0;
            this.state.basePoints = Math.max(0, this.state.basePoints - remaining);
        }

        this.state.shieldQuestionsLeft = 2;
        this.state.powerUsesLeft.shield--;
        this.state.lastAction = { type: 'shield', cost, previous };
        this.updatePoints();
        this.addActionLog(this.state.playerName, `Activó Escudo (-${cost} pts)`);
        this.showFeedback(true, `🛡️ Escudo activado: las próximas 2 preguntas no descuentan puntos. Coste: -${cost}`);
        this.updatePowerState();
        this.saveLiveScore();
    },
    // Abre modal para seleccionar competidor desde ranking
    openSabotageModal() {
        if (!this.state.roundActive || this.state.answered) return;
        if (this.state.powerUsesLeft.sabotage <= 0) {
            this.showFeedback(false, 'No te quedan usos de Afectar rival.');
            return;
        }

        const modal = document.getElementById('modal-sabotage');
        const list = document.getElementById('modal-players-list');
        list.innerHTML = '';
        const ranking = this.getRanking();
        const self = this.state.playerName.toLowerCase();

        ranking.forEach(entry => {
            if (entry.name.toLowerCase() === self) return;
            const div = document.createElement('div');
            div.className = 'modal-item';
            const label = document.createElement('span');
            label.textContent = entry.name;
            div.appendChild(label);
            const btn = document.createElement('button');
            btn.className = 'btn btn-primary';
            btn.textContent = `-5 pts`;
            btn.onclick = () => this.applySabotage(entry.name);
            div.appendChild(btn);
            list.appendChild(div);
        });

        if (!list.children.length) {
            this.showFeedback(false, 'Todavía no hay otro jugador en el ranking.');
            return;
        }
        modal.classList.remove('hidden');
        modal.querySelector('h3')?.focus();
        modal.onkeydown = e => {
            if (e.key === 'Escape') { e.preventDefault(); this.closeSabotageModal(); }
            if (e.key === 'Tab') {
                const buttons = [...modal.querySelectorAll('button:not([disabled])')];
                if (!buttons.length) return;
                const first = buttons[0], last = buttons[buttons.length - 1];
                if (e.shiftKey && (document.activeElement === first || !buttons.includes(document.activeElement))) {
                    e.preventDefault(); last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault(); first.focus();
                }
            }
        };
    },

    closeSabotageModal() {
        const modal = document.getElementById('modal-sabotage');
        const wasOpen = !modal.classList.contains('hidden');
        modal.classList.add('hidden');
        modal.onkeydown = null;
        if (wasOpen) document.getElementById('btn-sabotage').focus({ preventScroll: true });
    },

    applySabotage(targetName) {
        if (!this.state.roundActive || this.state.answered) return;
        const cleaned = String(targetName).trim();
        if (!cleaned || cleaned.toLowerCase() === this.state.playerName.toLowerCase()) return;

        // comprobar usos y coste
        if (this.state.powerUsesLeft.sabotage <= 0) {
            this.showFeedback(false, 'No tienes usos disponibles.');
            return;
        }

        const cost = this.state.powerCosts.sabotage;
        const penalty = 5;

        // verificar fondos
        const available = (this.state.basePoints || 0) + (this.state.roundPoints || 0);
        if (available < cost) {
            this.showFeedback(false, 'No tienes suficientes puntos para usar Afectar rival.');
            return;
        }

        const ranking = this.getRanking();
        const targetIndex = ranking.findIndex(r => r.name.toLowerCase() === cleaned.toLowerCase());
        if (targetIndex < 0) {
            this.showFeedback(false, `No se encontró a ${cleaned} en el ranking.`);
            return;
        }
        const previous = { roundPoints: this.state.roundPoints, basePoints: this.state.basePoints };
        const oldPoints = ranking[targetIndex].points;

        // aplicar coste al jugador que usa el poder (preferir roundPoints)
        if (this.state.roundPoints >= cost) {
            this.state.roundPoints -= cost;
        } else {
            const rem = cost - this.state.roundPoints;
            this.state.roundPoints = 0;
            this.state.basePoints = Math.max(0, this.state.basePoints - rem);
        }

        // aplicar penalización al objetivo en ranking
        const target = ranking[targetIndex];
        target.points = Math.max(0, oldPoints - penalty);
        target.totalPoints = target.points;
        target.date = new Date().toLocaleDateString('es-ES');
        target.timestamp = Date.now();

        // guardar cambios
        ranking.sort((a, b) => b.totalPoints - a.totalPoints);
        this.persistRanking(ranking);

        // registrar acción y permitir deshacer
        this.state.powerUsesLeft.sabotage--;
        const actualPenalty = oldPoints - target.points;
        const action = { type: 'sabotage', target: target.name, penalty: actualPenalty, cost, previous, timestamp: Date.now() };
        this.state.lastAction = action;
        this.addActionLog(this.state.playerName, `Afectó a ${target.name}: -${actualPenalty} pts (coste ${cost})`);

        this.showFeedback(true, `💥 Has afectado a ${target.name}: -${actualPenalty} puntos. Coste: -${cost}`);
        this.closeSabotageModal();
        this.updatePoints();
        this.updatePowerState();
        this.saveLiveScore();
    },

    undoLastAction() {
        const last = this.state.lastAction;
        if (!this.state.roundActive || this.state.answered || !last) {
            this.showFeedback(false, 'No hay acción reciente para deshacer.');
            return;
        }

        if (last.type === 'sabotage') {
            const ranking = this.getRanking();
            const idx = ranking.findIndex(r => r.name.toLowerCase() === last.target.toLowerCase());
            if (idx < 0) {
                this.showFeedback(false, 'No se encontró al jugador afectado.');
                return;
            }
            ranking[idx].points += last.penalty;
            ranking[idx].totalPoints = ranking[idx].points;
            this.persistRanking(ranking);
        } else if (last.type === 'shield') {
            this.state.shieldQuestionsLeft = last.previous.shieldQuestionsLeft;
        } else {
            return;
        }
        // Las acciones se deshacen antes de contestar, sin duplicar puntos.
        this.state.basePoints = last.previous.basePoints;
        this.state.roundPoints = last.previous.roundPoints;
        this.state.powerUsesLeft[last.type]++;
        this.state.lastAction = null;
        this.addActionLog(this.state.playerName, 'Deshizo el último poder.');
        this.showFeedback(true, 'Acción deshecha. Se devolvieron los puntos y el uso.');
        this.updatePoints();
        this.updatePowerState();
        this.saveLiveScore();
    },

    // ---------- Pantalla 3: Pregunta ----------
    renderQuestion() {
        const q = this.state.questions[this.state.currentQuestionIndex];
        const cat = BANCO_PREGUNTAS[this.state.currentCategory];

        // Actualizar stats
        document.getElementById('round-points').textContent = this.state.roundPoints;
        document.getElementById('current-q').textContent = this.state.currentQuestionIndex + 1;
        document.getElementById('total-q').textContent = this.state.questions.length;

        // Badge de categoría
        const badge = document.getElementById('current-category-badge');
        badge.textContent = `${cat.icono} ${cat.nombre}`;
        badge.style.backgroundColor = this.getCategoryColor(cat.color);

        // Texto de pregunta
        document.getElementById('question-text').textContent = q.pregunta;

        // Opciones
        const grid = document.getElementById('options-grid');
        grid.innerHTML = '';

        q.opciones.forEach((opcion, index) => {
            const btn = document.createElement('button');
            btn.className = 'option-btn';
            btn.textContent = opcion;
            btn.setAttribute('aria-label', `Opción ${index + 1}: ${opcion}`);
            btn.onclick = () => this.handleAnswer(index, btn);
            grid.appendChild(btn);
        });

        // Resetear retroalimentación
        const feedback = document.getElementById('feedback');
        feedback.className = 'feedback';
        feedback.classList.add('hidden');

        document.getElementById('btn-next').classList.add('hidden');
        this.state.answered = false;
        this.updatePowerState();
        document.getElementById('question-text').focus({ preventScroll: true });
    },

    getCategoryColor(colorClass) {
        const colors = {
            'cat-lengua': '#B42318',
            'cat-naturales': '#187647',
            'cat-sociales': '#8C4B06',
            'cat-matematicas': '#19679F',
            'cat-tecnologia': '#75448C',
            'cat-entretenimiento': '#A81653', 'cat-cultura': '#245280'
        };
        return colors[colorClass] || '#6C5CE7';
    },

    handleAnswer(selectedIndex, btnElement) {
        if (!this.state.roundActive || this.state.answered) return;
        const q = this.state.questions[this.state.currentQuestionIndex];
        if (!q || !Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= q.opciones.length) return;
        this.state.answered = true;
        // No se puede deshacer un poder después de beneficiarse de él.
        this.state.lastAction = null;
        const isCorrect = selectedIndex === q.correcta;
        const allBtns = document.querySelectorAll('.option-btn');
        const inSafeZone = this.state.currentQuestionIndex < this.state.safeZoneQuestions;
        const shieldActive = this.state.shieldQuestionsLeft > 0;

        // Deshabilitar todos los botones
        allBtns.forEach(b => b.disabled = true);

        // Marcar respuesta correcta
        allBtns[q.correcta].classList.add('correct');

        // Si fue incorrecta, marcar la seleccionada
        if (!isCorrect) {
            btnElement.classList.add('incorrect');
        }

        // Actualizar puntos
        if (isCorrect) {
            this.state.roundPoints += this.state.pointsPerCorrect;
            this.state.correctAnswers++;
            this.showFeedback(true, '¡Correcto! +5 puntos');
        } else {
            const protectedByZone = inSafeZone || shieldActive;
            const penalty = protectedByZone ? 0 : this.state.pointsPerWrong;

            if (penalty > 0) {
                const deducted = Math.min(this.state.roundPoints, penalty);
                this.state.roundPoints -= deducted;
                this.showFeedback(false, `Incorrecto. Perdiste ${deducted} puntos. La respuesta era: ${q.opciones[q.correcta]}`);
            } else {
                this.showFeedback(false, `${inSafeZone ? 'Zona segura' : 'Escudo'}: no perdiste puntos. La respuesta era: ${q.opciones[q.correcta]}`);
            }
        }

        // El escudo dura dos preguntas contestadas, correctas o incorrectas.
        if (shieldActive) this.state.shieldQuestionsLeft--;

        // Actualizar puntos en pantalla
        document.getElementById('round-points').textContent = this.state.roundPoints;

        // Guardar puntuación en progreso en el ranking (sobrescribe el valor total del jugador)
        this.saveLiveScore();
        this.updatePowerState();

        // Mostrar botón siguiente
        const isLast = this.state.currentQuestionIndex >= this.state.questions.length - 1;
        const nextBtn = document.getElementById('btn-next');
        nextBtn.textContent = isLast ? 'Ver Resultados →' : 'Siguiente →';
        nextBtn.classList.remove('hidden');
        nextBtn.focus({ preventScroll: true });
    },

    showFeedback(isCorrect, message) {
        const feedback = document.getElementById('feedback');
        const icon = document.getElementById('feedback-icon');
        const text = document.getElementById('feedback-text');

        feedback.className = 'feedback visible';
        feedback.classList.add(isCorrect ? 'correct-feedback' : 'incorrect-feedback');
        icon.textContent = isCorrect ? '🎉' : '😔';
        text.textContent = message;
    },

    nextQuestion() {
        if (!this.state.roundActive || !this.state.answered) return;
        this.state.answered = false;
        this.state.currentQuestionIndex++;

        if (this.state.currentQuestionIndex >= this.state.questions.length) {
            this.finishRound();
        } else {
            this.renderQuestion();
        }
    },

    // ---------- Pantalla 4: Reporte ----------
    finishRound() {
        if (!this.state.roundActive) return;
        this.state.roundActive = false;
        // Guardar en LocalStorage: total acumulado = basePoints + roundPoints
        const totalAccum = (this.state.basePoints || 0) + (this.state.roundPoints || 0);
        this.saveScore(this.state.playerName, totalAccum);

        // Actualizar reporte
        document.getElementById('report-player').textContent = this.state.playerName;
        document.getElementById('report-round-points').textContent = this.state.roundPoints;
        document.getElementById('report-correct').textContent = 
            `${this.state.correctAnswers} / ${this.state.questions.length}`;
        
        const total = this.getPlayerTotal(this.state.playerName);
        document.getElementById('report-total-points').textContent = total;

        // Renderizar ranking
        this.renderRanking();

        // limpiar estado temporal de poderes/acciones
        this.state.lastAction = null;
        this.state.powerUsesLeft = { shield: this.state.powerLimits.shield, sabotage: this.state.powerLimits.sabotage };

        this.showScreen('screen-report');
    },

    playAgain() {
        if (!this.state.playerName) { this.goHome(); return; }
        this.resetRoundState();
        this.state.basePoints = this.getPlayerTotal(this.state.playerName);
        this.showScreen('screen-categories');
    },

    resetRoundState() {
        this.state.roundActive = false;
        this.state.lastAction = null;
        this.closeSabotageModal();
        this.state.currentCategory = null;
        this.state.questions = [];
        this.state.currentQuestionIndex = 0;
        this.state.roundPoints = 0;
        this.state.correctAnswers = 0;
        this.state.shieldQuestionsLeft = 0;
        this.state.answered = false;
        // reset usos de poderes para nueva ronda
        if (this.state.powerLimits) {
            this.state.powerUsesLeft = { shield: this.state.powerLimits.shield, sabotage: this.state.powerLimits.sabotage };
        }
    },

    // ---------- LocalStorage: Ranking ----------
    getRanking() {
        if (this.memoryOnlyRanking) return this.rankingCache.map(r => ({ ...r }));
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            if (data === null) return this.rankingCache.map(r => ({ ...r }));
            const parsed = JSON.parse(data);
            if (!Array.isArray(parsed)) throw new Error('Ranking inválido');
            const unique = new Map();
            for (const entry of parsed) {
                if (!entry || typeof entry.name !== 'string' || !entry.name.trim()) continue;
                const name = entry.name.trim().normalize('NFC');
                const value = Number(entry.points ?? entry.totalPoints);
                if (!Number.isFinite(value)) continue;
                const points = Math.max(0, value);
                const row = { name, points, totalPoints: points, date: typeof entry.date === 'string' ? entry.date : '', timestamp: Number(entry.timestamp) || 0 };
                const key = name.toLowerCase();
                const old = unique.get(key);
                if (!old || row.timestamp >= old.timestamp) unique.set(key, row);
            }
            this.rankingCache = [...unique.values()].sort((a, b) => b.points - a.points || a.timestamp - b.timestamp || a.name.localeCompare(b.name, 'es'));
        } catch (e) {
            console.warn('No se pudo leer el ranking local:', e);
        }
        return this.rankingCache.map(r => ({ ...r }));
    },

    persistRanking(ranking) {
        this.rankingCache = ranking.map(r => ({ ...r })).sort((a, b) => b.points - a.points || a.timestamp - b.timestamp || a.name.localeCompare(b.name, 'es'));
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.rankingCache));
            this.memoryOnlyRanking = false;
        } catch (e) {
            this.memoryOnlyRanking = true;
            console.warn('El ranking solo estará disponible durante esta sesión:', e);
        }
    },

    saveScore(playerName, points) {
        if (typeof playerName !== 'string' || playerName.trim().length < 2) return;
        const ranking = this.getRanking();
        const now = new Date().toLocaleDateString('es-ES');
        const ts = Date.now();
        const value = Number(points);
        const safePoints = Number.isFinite(value) ? Math.max(0, value) : 0;
        const existingIndex = ranking.findIndex(r => r.name.toLowerCase() === playerName.toLowerCase());

        if (existingIndex >= 0) {
            ranking[existingIndex] = { ...ranking[existingIndex], points: safePoints, totalPoints: safePoints, date: now, timestamp: ts };
        } else {
            ranking.push({ name: playerName, points: safePoints, totalPoints: safePoints, date: now, timestamp: ts });
        }
        // No borrar jugadores fuera del top 50.
        this.persistRanking(ranking);
    },

    // Guarda el puntaje en progreso (basePoints + roundPoints)
    saveLiveScore() {
        const total = (this.state.basePoints || 0) + (this.state.roundPoints || 0);
        this.saveScore(this.state.playerName, total);
        this.renderRanking();
    },

    // ---------- Registro de acciones (log) ----------
    addActionLog(actor, message) {
        try {
            const key = this.STORAGE_KEY + '_actions';
            const data = localStorage.getItem(key);
            const list = data ? JSON.parse(data) : [];
            list.unshift({ actor, message, date: new Date().toLocaleString('es-ES'), ts: Date.now() });
            const trimmed = list.slice(0, 100);
            localStorage.setItem(key, JSON.stringify(trimmed));
        } catch (e) {
            console.error('Error guardando action log', e);
        }
    },

    loadActionLog() {
        try {
            const key = this.STORAGE_KEY + '_actions';
            const data = localStorage.getItem(key);
            this.actionLog = data ? JSON.parse(data) : [];
        } catch (e) {
            this.actionLog = [];
        }
    },

    getPlayerTotal(playerName) {
        const ranking = this.getRanking();
        const player = ranking.find(r => r.name.toLowerCase() === playerName.toLowerCase());
        return player ? player.totalPoints : 0;
    },

    renderRanking() {
        const ranking = this.getRanking();
        const tbody = document.getElementById('ranking-body');
        const emptyMsg = document.getElementById('empty-ranking');

        if (tbody) tbody.innerHTML = '';

        if (ranking.length === 0) {
            if (emptyMsg) emptyMsg.classList.add('visible');
        } else {
            if (emptyMsg) emptyMsg.classList.remove('visible');

            if (tbody) {
                ranking.slice(0, 50).forEach((entry, index) => {
                    const tr = document.createElement('tr');
                    const rankClass = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : '';
                    const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}`;

                    [medal, entry.name, String(entry.totalPoints), entry.date].forEach((value, col) => {
                        const cell = document.createElement('td');
                        if (col === 0) cell.className = rankClass;
                        if (col === 2) {
                            const strong = document.createElement('strong');
                            strong.textContent = value;
                            cell.appendChild(strong);
                        } else {
                            cell.textContent = value;
                        }
                        tr.appendChild(cell);
                    });
                    tbody.appendChild(tr);
                });
            }
        }

        // actualizar contador de usos en UI si existe
        const usShield = document.getElementById('uses-shield');
        const usSab = document.getElementById('uses-sabotage');
        if (usShield) usShield.textContent = `×${(this.state.powerUsesLeft && this.state.powerUsesLeft.shield) || 0}`;
        if (usSab) usSab.textContent = `×${(this.state.powerUsesLeft && this.state.powerUsesLeft.sabotage) || 0}`;

        // mostrar/ocultar boton undo
        const btnUndo = document.getElementById('btn-undo');
        if (btnUndo) {
            if (this.state.roundActive && !this.state.answered && this.state.lastAction) btnUndo.classList.remove('hidden'); else btnUndo.classList.add('hidden');
        }
    },

    showRanking() {
        this.renderRanking();
        // Ocultar resumen de ronda si se accede desde el menú
        document.getElementById('report-player').textContent = '-';
        document.getElementById('report-round-points').textContent = '0';
        document.getElementById('report-correct').textContent = '-';
        document.getElementById('report-total-points').textContent = '-';
        this.showScreen('screen-report');
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Iniciar aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

