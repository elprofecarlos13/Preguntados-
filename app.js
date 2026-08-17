/**
 * PREGUNTADOS EDUCATIVO - Lógica del Juego
 * Autor: Profesor Carlos Simancas
 * Licencia: GNU General Public License v3.0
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
        answered: false
    },

    // ---------- Constantes ----------
    STORAGE_KEY: 'preguntados_educativo_ranking',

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
    },

    // ---------- Navegación entre pantallas ----------
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
        window.scrollTo(0, 0);
    },

    goHome() {
        this.resetRoundState();
        document.getElementById('player-name').value = '';
        document.getElementById('name-error').classList.remove('visible');
        this.showScreen('screen-home');
    },

    // ---------- Utilidades de UI ----------
    scrollToTop() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    cancelGame() {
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
        const name = nameInput.value.trim();
        const errorMsg = document.getElementById('name-error');

        if (!name || name.length < 2) {
            errorMsg.classList.add('visible');
            nameInput.focus();
            return;
        }

        errorMsg.classList.remove('visible');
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
        this.state.currentCategory = categoryKey;
        this.prepareQuestions();
        this.showScreen('screen-question');
        this.renderQuestion();
    },

    // ---------- Preparación de preguntas ----------
    prepareQuestions() {
        const allQuestions = [...BANCO_PREGUNTAS[this.state.currentCategory].preguntas];
        // Aleatorizar (Fisher-Yates)
        for (let i = allQuestions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allQuestions[i], allQuestions[j]] = [allQuestions[j], allQuestions[i]];
        }
        // Tomar solo las primeras N
        this.state.questions = allQuestions.slice(0, this.state.totalQuestionsPerRound);
        this.state.currentQuestionIndex = 0;
        this.state.roundPoints = 0;
        this.state.correctAnswers = 0;
        this.state.shieldQuestionsLeft = 0;
        this.state.answered = false;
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
            hint.textContent = 'Escudo activo: la próxima pregunta no te descuenta puntos.';
        } else {
            hint.textContent = 'Sin protección: cada error resta 2 puntos.';
        }

        const noShieldUses = !(this.state.powerUsesLeft && this.state.powerUsesLeft.shield > 0);
        const noSabUses = !(this.state.powerUsesLeft && this.state.powerUsesLeft.sabotage > 0);

        shieldBtn.disabled = shieldActive || this.state.answered || noShieldUses;
        sabotageBtn.disabled = this.state.answered || noSabUses;
    },

    activateShield() {
        if (this.state.answered) return;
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
        this.state.lastAction = { type: 'shield', cost };
        this.addActionLog(this.state.playerName, `Activó Escudo (-${cost} pts)`);
        this.showFeedback(true, `🛡️ Escudo activado: las próximas 2 preguntas no descuentan puntos. Coste: -${cost}`);
        this.updatePowerState();
        this.saveLiveScore();
    },
    // Abre modal para seleccionar competidor desde ranking
    openSabotageModal() {
        if (this.state.answered) return;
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
            div.innerHTML = `<span>${this.escapeHtml(entry.name)}</span>`;
            const btn = document.createElement('button');
            btn.className = 'btn btn-primary';
            btn.textContent = `-5 pts`;
            btn.onclick = () => this.applySabotage(entry.name);
            div.appendChild(btn);
            list.appendChild(div);
        });

        modal.classList.remove('hidden');
    },

    closeSabotageModal() {
        const modal = document.getElementById('modal-sabotage');
        modal.classList.add('hidden');
    },

    applySabotage(targetName) {
        const cleaned = String(targetName).trim();
        if (!cleaned) return;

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

        // aplicar coste al jugador que usa el poder (preferir roundPoints)
        if (this.state.roundPoints >= cost) {
            this.state.roundPoints -= cost;
        } else {
            const rem = cost - this.state.roundPoints;
            this.state.roundPoints = 0;
            this.state.basePoints = Math.max(0, this.state.basePoints - rem);
        }

        // aplicar penalización al objetivo en ranking
        const ranking = this.getRanking();
        const targetIndex = ranking.findIndex(r => r.name.toLowerCase() === cleaned.toLowerCase());
        if (targetIndex < 0) {
            this.showFeedback(false, `No se encontró a ${cleaned} en el ranking.`);
            return;
        }

        const target = ranking[targetIndex];
        const oldPoints = Number(target.points || 0);
        target.points = Math.max(0, oldPoints - penalty);
        target.totalPoints = target.points;
        target.date = new Date().toLocaleDateString('es-ES');
        target.timestamp = Date.now();

        // guardar cambios
        ranking.sort((a, b) => b.totalPoints - a.totalPoints);
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(ranking.slice(0, 50)));

        // registrar acción y permitir deshacer
        this.state.powerUsesLeft.sabotage--;
        const action = { type: 'sabotage', target: target.name, penalty, cost, timestamp: Date.now() };
        this.state.lastAction = action;
        this.addActionLog(this.state.playerName, `Afectó a ${target.name}: -${penalty} pts (coste ${cost})`);

        this.showFeedback(true, `💥 Has afectado a ${target.name}: -${penalty} puntos. Coste: -${cost}`);
        this.closeSabotageModal();
        this.updatePowerState();
        this.saveLiveScore();
    },

    undoLastAction() {
        const last = this.state.lastAction;
        if (!last) {
            this.showFeedback(false, 'No hay acción reciente para deshacer.');
            return;
        }

        if (last.type === 'sabotage') {
            const ranking = this.getRanking();
            const idx = ranking.findIndex(r => r.name.toLowerCase() === last.target.toLowerCase());
            if (idx >= 0) {
                ranking[idx].points = Number(ranking[idx].points || 0) + last.penalty;
                ranking[idx].totalPoints = ranking[idx].points;
                ranking.sort((a, b) => b.totalPoints - a.totalPoints);
                localStorage.setItem(this.STORAGE_KEY, JSON.stringify(ranking.slice(0, 50)));
                // devolver coste al jugador
                const refund = last.cost || 0;
                this.state.roundPoints += refund;
                this.addActionLog(this.state.playerName, `Deshizo sabotaje a ${last.target}: +${last.penalty} pts, refund ${refund}`);
                this.state.lastAction = null;
                this.showFeedback(true, 'Acción deshecha. Se devolvieron puntos.');
                this.updatePowerState();
                this.saveLiveScore();
                return;
            }
        } else if (last.type === 'shield') {
            // devolver coste
            const refund = last.cost || 0;
            this.state.roundPoints += refund;
            this.addActionLog(this.state.playerName, `Deshizo Escudo: +${refund} pts`);
            this.state.lastAction = null;
            this.showFeedback(true, 'Escudo deshecho. Puntos devueltos.');
            this.updatePowerState();
            this.saveLiveScore();
            return;
        }

        this.showFeedback(false, 'No se pudo deshacer la última acción.');
    },

    // ---------- Pantalla 3: Pregunta ----------
    renderQuestion() {
        const q = this.state.questions[this.state.currentQuestionIndex];
        const cat = BANCO_PREGUNTAS[this.state.currentCategory];

        // Actualizar stats
        document.getElementById('round-points').textContent = this.state.roundPoints;
        document.getElementById('current-q').textContent = this.state.currentQuestionIndex + 1;
        document.getElementById('total-q').textContent = this.state.totalQuestionsPerRound;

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
    },

    getCategoryColor(colorClass) {
        const colors = {
            'cat-lengua': '#E74C3C',
            'cat-naturales': '#2ECC71',
            'cat-sociales': '#F39C12',
            'cat-matematicas': '#3498DB',
            'cat-tecnologia': '#9B59B6',
            'cat-entretenimiento': '#E91E63'
        };
        return colors[colorClass] || '#6C5CE7';
    },

    handleAnswer(selectedIndex, btnElement) {
        if (this.state.answered) return;
        this.state.answered = true;

        const q = this.state.questions[this.state.currentQuestionIndex];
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
                this.state.roundPoints = Math.max(0, this.state.roundPoints - penalty);
                this.showFeedback(false, `Incorrecto. Perdiste ${penalty} puntos. La respuesta era: ${q.opciones[q.correcta]}`);
            } else {
                if (shieldActive) {
                    this.state.shieldQuestionsLeft = Math.max(0, this.state.shieldQuestionsLeft - 1);
                }
                this.showFeedback(false, `Zona segura: no perdiste puntos. La respuesta era: ${q.opciones[q.correcta]}`);
            }
        }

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
        this.state.currentQuestionIndex++;

        if (this.state.currentQuestionIndex >= this.state.questions.length) {
            this.finishRound();
        } else {
            this.renderQuestion();
        }
    },

    // ---------- Pantalla 4: Reporte ----------
    finishRound() {
        // Guardar en LocalStorage: total acumulado = basePoints + roundPoints
        const totalAccum = (this.state.basePoints || 0) + (this.state.roundPoints || 0);
        this.saveScore(this.state.playerName, totalAccum);

        // Actualizar reporte
        document.getElementById('report-player').textContent = this.state.playerName;
        document.getElementById('report-round-points').textContent = this.state.roundPoints;
        document.getElementById('report-correct').textContent = 
            `${this.state.correctAnswers} / ${this.state.totalQuestionsPerRound}`;
        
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
        this.resetRoundState();
        this.showScreen('screen-categories');
    },

    resetRoundState() {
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
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error leyendo LocalStorage:', e);
            return [];
        }
    },

    saveScore(playerName, points) {
        const ranking = this.getRanking();
        const now = new Date().toLocaleDateString('es-ES');
        const ts = Date.now();
        const safePoints = Math.max(0, Number(points) || 0);

        const existingIndex = ranking.findIndex(r => r.name.toLowerCase() === playerName.toLowerCase());

        if (existingIndex >= 0) {
            ranking[existingIndex].points = safePoints;
            ranking[existingIndex].date = now;
            ranking[existingIndex].timestamp = ts;
        } else {
            ranking.push({ name: playerName, points: safePoints, totalPoints: 0, date: now, timestamp: ts });
        }

        // Recalcular totales y ordenar
        ranking.forEach(r => { r.totalPoints = r.points; });
        ranking.sort((a, b) => b.totalPoints - a.totalPoints);

        // Limitar a top 50
        const trimmed = ranking.slice(0, 50);

        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(trimmed));
        } catch (e) {
            console.error('Error guardando en LocalStorage:', e);
        }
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
        return player ? player.totalPoints : this.state.roundPoints;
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
                ranking.forEach((entry, index) => {
                    const tr = document.createElement('tr');
                    const rankClass = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : '';
                    const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}`;

                    tr.innerHTML = `
                        <td class="${rankClass}">${medal}</td>
                        <td>${this.escapeHtml(entry.name)}</td>
                        <td><strong>${entry.totalPoints}</strong></td>
                        <td>${entry.date}</td>
                    `;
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
            if (this.state.lastAction) btnUndo.classList.remove('hidden'); else btnUndo.classList.add('hidden');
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
