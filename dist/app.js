"use strict";
{
    function $(id) {
        const element = document.getElementById(id);
        if (!element)
            throw new Error(`Missing element #${id}`);
        return element;
    }
    const KEY = 'ttt-learner-v1';
    const store = {
        get() { try {
            return JSON.parse(localStorage.getItem(KEY) || 'null');
        }
        catch (e) {
            return null;
        } },
        set(v) { try {
            localStorage.setItem(KEY, JSON.stringify(v));
        }
        catch (e) { } }
    };
    // ---- state ----
    const saved = store.get() ?? {};
    let brain = new TTT.Brain(saved.brain);
    let checks = saved.checks || []; // [{g, lost}]
    let record = saved.record || { w: 0, d: 0, l: 0, seq: [] };
    let mode = 1, human = 'X', board = TTT.EMPTY, boards = [], over = false, thinking = false;
    let busy = false, token = 0, saveTimer = 0;
    function snapshot() { return { brain: brain.toJSON(), checks: checks.slice(-60), record }; }
    function save() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            store.set(snapshot());
        }, 600);
    }
    // ---- board ----
    const cells = [];
    for (let i = 0; i < 9; i++) {
        const c = document.createElement('button');
        c.className = 'cell';
        c.id = 'c' + i;
        c.setAttribute('aria-label', 'Square ' + (i + 1));
        c.addEventListener('click', () => humanMove(i));
        $('board').insertBefore(c, $('strike'));
        cells.push(c);
    }
    const SX = '<svg class="mx" viewBox="0 0 60 60"><path d="M10 10 L50 50"/><path d="M50 10 L10 50"/></svg>';
    const SO = '<svg class="mo" viewBox="0 0 60 60"><circle cx="30" cy="30" r="21"/></svg>';
    let drawn = TTT.EMPTY;
    function isComputer(p) { return mode === 0 || (mode === 1 && p !== human); }
    function render() {
        const wl = TTT.winLine(board), turn = TTT.toMove(board);
        for (let i = 0; i < 9; i++) {
            const c = cells[i], v = board[i];
            if (v !== drawn[i] || (v === '.' && c.querySelector('svg')))
                c.innerHTML = v === 'X' ? SX : v === 'O' ? SO : '';
            c.classList.toggle('win', !!(wl && wl.includes(i)));
            c.disabled = over || v !== '.' || isComputer(turn) || busy;
            const h = c.querySelector('.hint');
            if (h)
                h.remove();
        }
        drawn = board;
        if (thinking && !over) {
            const mv = brain.moveValues(board);
            const best = Math.max(...mv.map(m => m.v));
            for (const m of mv) {
                const d = document.createElement('span');
                d.className = 'hint' + (m.v >= best - 1e-9 ? ' top' : '');
                const b = document.createElement('b');
                b.textContent = String(Math.round(m.v * 100));
                d.append(b);
                cells[m.i].append(d);
            }
        }
        const sv = $('strike');
        if (wl) {
            const p = (i) => [(i % 3) * 10 + 5, Math.floor(i / 3) * 10 + 5];
            const [a, b] = [p(wl[0]), p(wl[2])];
            sv.innerHTML = `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
        }
        else
            sv.innerHTML = '';
        const r = TTT.result(board), st = $('status');
        const mark = (p) => `<span class="${p.toLowerCase()}">${p}</span>`;
        if (r === 'D')
            st.innerHTML = 'Draw';
        else if (r)
            st.innerHTML = mode === 1 ? (r === human ? 'You win!' : 'The computer wins') : mark(r) + ' wins';
        else if (mode === 1)
            st.innerHTML = turn === human ? `Your turn (${mark(turn)})` : 'Computer is thinking…';
        else if (mode === 0)
            st.innerHTML = board === TTT.EMPTY ? 'Watch it play itself, or let it practice' : `${mark(turn)} to move`;
        else
            st.innerHTML = `${mark(turn)} to move`;
    }
    function finish() {
        over = true;
        brain.learn(boards);
        const r = TTT.result(board);
        if (mode === 1) {
            const k = r === 'D' ? 'd' : r === human ? 'w' : 'l';
            record[k]++;
            record.seq = (record.seq || []).concat(k).slice(-40);
        }
        save();
        renderStats();
        render();
    }
    function place(i) {
        const p = TTT.toMove(board);
        board = TTT.play(board, i, p);
        boards.push(board);
        if (TTT.result(board))
            finish();
        else {
            render();
            maybeComputer();
        }
    }
    function humanMove(i) {
        if (over || busy || board[i] !== '.' || isComputer(TTT.toMove(board)))
            return;
        place(i);
    }
    function maybeComputer() {
        if (over || mode !== 1 || TTT.toMove(board) === human)
            return;
        const t = token;
        setTimeout(() => { if (t === token && !over)
            place(brain.choose(board)); }, 500);
    }
    function newGame() {
        token++;
        board = TTT.EMPTY;
        boards = [];
        over = false;
        drawn = TTT.EMPTY;
        cells.forEach(c => c.innerHTML = '');
        render();
        maybeComputer();
    }
    function setMode(m) {
        mode = m;
        for (const k of [0, 1, 2])
            $('m' + k).setAttribute('aria-pressed', String(k === m));
        $('side1').classList.toggle('hidden', m !== 1);
        $('trainPanel').classList.toggle('hidden', m !== 0);
        newGame();
    }
    function setHuman(p) {
        human = p;
        $('asX').setAttribute('aria-pressed', String(p === 'X'));
        $('asO').setAttribute('aria-pressed', String(p === 'O'));
        newGame();
    }
    // ---- practice ----
    function setBusy(b) {
        busy = b;
        for (const id of ['watch', 't100', 't1000', 't5000', 'reset', 'm0', 'm1', 'm2', 'newGame'])
            $(id).toggleAttribute('disabled', b);
        render();
    }
    function runCheck() {
        const c = TTT.check(brain, 200);
        checks.push({ g: brain.games, lost: c.lost });
        checks = checks.slice(-60);
    }
    function train(n) {
        if (busy)
            return;
        setBusy(true);
        newGame();
        const tally = { X: 0, O: 0, D: 0 };
        let done = 0;
        const step = () => {
            const t0 = performance.now();
            while (done < n && performance.now() - t0 < 30) {
                tally[TTT.selfPlay(brain)]++;
                done++;
            }
            $('prog').style.width = (done / n * 100) + '%';
            $('trainNote').textContent = `Practising… ${done.toLocaleString()} of ${n.toLocaleString()} games`;
            renderStats(false);
            if (done < n)
                return setTimeout(step, 0);
            runCheck();
            save();
            renderStats();
            const dr = Math.round(tally.D / n * 100);
            $('trainNote').textContent = `Done. In those ${n.toLocaleString()} games it drew ${dr}% against itself, while still trying a random move now and then.`;
            setBusy(false);
        };
        step();
    }
    function watch() {
        if (busy)
            return;
        newGame();
        setBusy(true);
        const t = token;
        const step = () => {
            if (t !== token)
                return;
            if (TTT.result(board)) {
                setBusy(false);
                finish();
                return;
            }
            const p = TTT.toMove(board);
            board = TTT.play(board, brain.choose(board, 0.05), p);
            boards.push(board);
            if (TTT.result(board)) {
                busy = false;
                setBusy(false);
                finish();
                return;
            }
            render();
            setTimeout(step, 650);
        };
        setTimeout(step, 400);
    }
    // ---- stats ----
    function renderStats(full = true) {
        $('nGames').textContent = brain.games.toLocaleString();
        $('nPos').textContent = brain.size().toLocaleString();
        if (!full)
            return;
        const last = checks[checks.length - 1];
        $('nLoss').textContent = last ? String(last.lost) : '–';
        const pts = checks.length ? checks : [];
        const max = Math.max(20, ...pts.map(c => c.lost));
        $('chart').innerHTML = pts.map(c => `<i class="${c.lost === 0 ? 'zero' : ''}" style="height:${Math.max(2, c.lost / max * 100)}%" title="${c.g} games: ${c.lost} lost"></i>`).join('');
        $('axL').textContent = pts.length ? pts[0].g.toLocaleString() + ' games' : 'start';
        $('axR').textContent = pts.length > 1 ? pts[pts.length - 1].g.toLocaleString() : '';
        $('rW').textContent = String(record.w);
        $('rD').textContent = String(record.d);
        $('rL').textContent = String(record.l);
        const col = { w: 'var(--o)', d: 'var(--soft)', l: 'var(--x)' };
        $('recBar').innerHTML = (record.seq || []).map(k => `<span style="flex:1;background:${col[k]}"></span>`).join('');
    }
    // ---- controls ----
    for (const k of [0, 1, 2])
        $('m' + k).addEventListener('click', () => setMode(k));
    $('asX').addEventListener('click', () => setHuman('X'));
    $('asO').addEventListener('click', () => setHuman('O'));
    $('newGame').addEventListener('click', newGame);
    $('think').addEventListener('click', () => {
        thinking = !thinking;
        $('think').setAttribute('aria-pressed', String(thinking));
        $('thinkNote').classList.toggle('hidden', !thinking);
        render();
    });
    $('watch').addEventListener('click', watch);
    $('t100').addEventListener('click', () => train(100));
    $('t1000').addEventListener('click', () => train(1000));
    $('t5000').addEventListener('click', () => train(5000));
    $('reset').addEventListener('click', () => $('confirm').classList.add('on'));
    $('noReset').addEventListener('click', () => $('confirm').classList.remove('on'));
    $('yesReset').addEventListener('click', () => {
        $('confirm').classList.remove('on');
        brain = new TTT.Brain();
        checks = [];
        record = { w: 0, d: 0, l: 0, seq: [] };
        runCheck();
        save();
        renderStats();
        newGame();
        $('trainNote').textContent = 'Memory wiped. It knows only the rules again.';
    });
    // ---- start ----
    if (!checks.length)
        runCheck();
    setMode(mode);
    $('asX').setAttribute('aria-pressed', String(human === 'X'));
    $('asO').setAttribute('aria-pressed', String(human !== 'X'));
    renderStats();
}
