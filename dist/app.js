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
    let unlocked = saved.unlocked ?? false;
    let brain = new TTT.Brain(saved.brain);
    let checks = saved.checks || []; // [{g, lost}]
    let record = saved.record || { w: 0, d: 0, l: 0, seq: [] };
    let mode = 1, human = 'X', board = TTT.EMPTY, boards = [], over = false, thinking = false;
    let busy = false, token = 0, saveTimer = 0;
    function snapshot() { return { unlocked, brain: brain.toJSON(), checks: checks.slice(-60), record }; }
    function save() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            store.set(snapshot());
            saveTimer = 0;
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
    const SX = '<span style="color:var(--x)">X</span>';
    const SO = '<span style="color:var(--o)">O</span>';
    let drawn = TTT.EMPTY;
    function isComputer(p) { return mode === 0 || (mode === 1 && p !== human); }
    function render() {
        const wl = TTT.winLine(board), turn = TTT.toMove(board);
        for (let i = 0; i < 9; i++) {
            const c = cells[i], v = board[i];
            if (v !== drawn[i])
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
        $('message').textContent = 'Simulation online';
        const r = TTT.result(board);
        if (mode === 1) {
            const k = r === 'D' ? 'd' : r === human ? 'w' : 'l';
            record[k]++;
            record.seq = (record.seq || []).concat(k).slice(-40);
        }
        save();
        renderStats();
        render();
        checkFinale();
    }
    function place(i) {
        tone(440 + i * 42);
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
        for (const id of ['replay', 'watch', 't100', 't1000', 't5000', 'reset', 'm0', 'm1', 'm2', 'newGame'])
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
        $('message').textContent = 'Simulation online';
        setBusy(true);
        newGame();
        const tally = { X: 0, O: 0, D: 0 };
        let done = 0;
        const step = () => {
            const batch = Math.min(n - done, Math.ceil((done + n / 50) / 18));
            const deadline = performance.now() + 20;
            for (let i = 0; i < batch; i++) {
                const game = TTT.game(b => brain.choose(b, .15), b => brain.choose(b, .15));
                brain.learn(game.boards);
                board = game.boards[game.boards.length - 1];
                tally[game.result]++;
                done++;
                if (performance.now() >= deadline)
                    break;
            }
            if (!reducedMotion || done === n)
                render();
            $('status').textContent = 'Simulation / ' + done.toLocaleString();
            tone(260 + 600 * done / n);
            $('prog').style.width = (done / n * 100) + '%';
            $('trainNote').textContent = `Practising… ${done.toLocaleString()} of ${n.toLocaleString()} games`;
            renderStats(false);
            if (done < n)
                return setTimeout(step, reducedMotion ? 0 : Math.round(90 / (1 + done * 30 / n)));
            runCheck();
            save();
            renderStats();
            const dr = Math.round(tally.D / n * 100);
            $('trainNote').textContent = `Done. In those ${n.toLocaleString()} games it drew ${dr}% against itself, while still trying a random move now and then.`;
            setBusy(false);
            newGame();
            checkFinale();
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
        const level = unlocked ? 5 : 5 - Math.min(3, Math.floor(brain.size() / 150));
        $('level').textContent = 'DEFCON ' + level;
        $('replay').hidden = !unlocked;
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
        $('message').textContent = 'Simulation online';
        unlocked = false;
        brain = new TTT.Brain();
        checks = [];
        record = { w: 0, d: 0, l: 0, seq: [] };
        runCheck();
        save();
        renderStats();
        newGame();
        $('trainNote').textContent = 'Memory wiped. It knows only the rules again.';
    });
    // ---- terminal ----
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function typeLine(el, text) {
        if (reducedMotion) {
            el.textContent = text;
            return;
        }
        el.textContent = '';
        let n = 0;
        const timer = setInterval(() => {
            if (el.textContent !== text.slice(0, n))
                return clearInterval(timer);
            el.textContent = text.slice(0, ++n);
            if (n >= text.length)
                clearInterval(timer);
        }, 26);
    }
    let audio;
    function tone(frequency) {
        if (!audio || audio.state !== 'running')
            return;
        const oscillator = audio.createOscillator(), gain = audio.createGain();
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.035, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .07);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start();
        oscillator.stop(audio.currentTime + .08);
    }
    $('sound').onclick = async () => {
        audio ?? (audio = new AudioContext());
        const on = $('sound').getAttribute('aria-pressed') !== 'true';
        if (on)
            await audio.resume();
        else
            await audio.suspend();
        $('sound').setAttribute('aria-pressed', String(on));
        $('sound').textContent = on ? 'Audio on' : 'Audio off';
        tone(600);
    };
    const playFinale = createFinale(tone, () => setMode(1), reducedMotion);
    function checkFinale() {
        if (unlocked || !TTT.unbeatable(brain))
            return;
        unlocked = true;
        store.set(snapshot());
        renderStats();
        playFinale();
    }
    $('replay').onclick = () => {
        if (!busy && unlocked)
            playFinale();
    };
    window.addEventListener('pagehide', () => { if (saveTimer)
        store.set(snapshot()); });
    typeLine($('boot'), 'MEMORY CHECK ... OK / READY');
    const password = $('password');
    $('prompt').onsubmit = async (event) => {
        event.preventDefault();
        const bytes = new TextEncoder().encode(password.value.toLowerCase());
        password.value = '';
        password.disabled = true;
        try {
            const digest = await crypto.subtle.digest('SHA-256', bytes);
            const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
            if (hex !== 'fc52fabe94c0e037d2df4498e87481a6438960c9f73d517584a7a5c564535ac4') {
                $('response').textContent = 'ACCESS DENIED / RETRY';
                return;
            }
            $('gate').hidden = true;
            $('session').hidden = false;
            typeLine($('message'), 'ACCESS GRANTED // SIMULATION ONLINE');
            $('m1').focus();
            checkFinale();
        }
        catch {
            $('response').textContent = 'HASH UNAVAILABLE / OPEN LOCALLY OR VIA HTTPS';
        }
        finally {
            password.disabled = false;
            if (!$('gate').hidden)
                password.focus();
        }
    };
    // ---- start ----
    if (!checks.length)
        runCheck();
    setMode(mode);
    $('asX').setAttribute('aria-pressed', String(human === 'X'));
    $('asO').setAttribute('aria-pressed', String(human !== 'X'));
    renderStats();
}
