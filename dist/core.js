"use strict";
/* Tic-tac-toe rules and a self-taught player.
   The player knows only the rules: legal moves and how a game ends.
   It learns a value for each position it has seen from its own games. */
const TTT = (() => {
    const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    // The 8 rotations and mirror images of the board, as index maps.
    const SYM = [
        [0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 3, 0, 7, 4, 1, 8, 5, 2], [8, 7, 6, 5, 4, 3, 2, 1, 0], [2, 5, 8, 1, 4, 7, 0, 3, 6],
        [2, 1, 0, 5, 4, 3, 8, 7, 6], [6, 7, 8, 3, 4, 5, 0, 1, 2], [0, 3, 6, 1, 4, 7, 2, 5, 8], [8, 5, 2, 7, 4, 1, 6, 3, 0]
    ];
    const EMPTY = '.........';
    function winLine(b) {
        for (const l of LINES)
            if (b[l[0]] !== '.' && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]])
                return l;
        return null;
    }
    // 'X', 'O', 'D' (draw) or null (game on)
    function result(b) {
        const l = winLine(b);
        if (l)
            return b[l[0]];
        return b.includes('.') ? null : 'D';
    }
    function toMove(b) {
        let x = 0, o = 0;
        for (const c of b) {
            if (c === 'X')
                x++;
            else if (c === 'O')
                o++;
        }
        return x === o ? 'X' : 'O';
    }
    function moves(b) { const m = []; for (let i = 0; i < 9; i++)
        if (b[i] === '.')
            m.push(i); return m; }
    function play(b, i, p) { return b.slice(0, i) + p + b.slice(i + 1); }
    function canon(b) {
        let best = null;
        for (const s of SYM) {
            let t = '';
            for (let i = 0; i < 9; i++)
                t += b[s[i]];
            if (best === null || t < best)
                best = t;
        }
        return best;
    }
    class Brain {
        constructor(data) {
            this.V = new Map(); // canonical position -> chance the player who just moved does well (0..1)
            this.N = new Map(); // how often each position has been learned from
            this.games = 0;
            if (data && data.v)
                for (const k in data.v) {
                    this.V.set(k, data.v[k][0]);
                    this.N.set(k, data.v[k][1]);
                }
            if (data && data.games)
                this.games = data.games;
        }
        // Value of a position for the player who just moved into it.
        value(b) {
            const r = result(b);
            if (r === 'D')
                return 0.5;
            if (r)
                return 1; // the move that made the line won
            const v = this.V.get(canon(b));
            return v === undefined ? 0.5 : v;
        }
        // Values of every legal move for the player to move.
        moveValues(b) {
            const p = toMove(b);
            return moves(b).map(i => ({ i, v: this.value(play(b, i, p)) }));
        }
        choose(b, explore = 0, rnd = Math.random) {
            const mv = this.moveValues(b);
            if (rnd() < explore)
                return mv[Math.floor(rnd() * mv.length)].i;
            const picks = this.bestMoves(mv);
            return picks[Math.floor(rnd() * picks.length)];
        }
        bestMoves(mv) {
            let best = -1, picks = [];
            for (const m of mv) {
                if (m.v > best + 1e-9) {
                    best = m.v;
                    picks = [m.i];
                }
                else if (Math.abs(m.v - best) <= 1e-9)
                    picks.push(m.i);
            }
            return picks;
        }
        // Learn from the positions one finished game passed through, last first.
        // Each position's value moves toward what the best reply it knows leaves the player who moved.
        learn(boards) {
            for (let k = boards.length - 1; k >= 0; k--) {
                const b = boards[k];
                if (result(b))
                    continue;
                const q = toMove(b);
                let best = 0;
                for (const i of moves(b)) {
                    const v = this.value(play(b, i, q));
                    if (v > best)
                        best = v;
                }
                const target = 1 - best;
                const key = canon(b);
                const n = (this.N.get(key) || 0) + 1;
                const old = this.V.get(key) ?? 0.5;
                const a = Math.max(0.15, 1 / n);
                this.V.set(key, old + a * (target - old));
                this.N.set(key, n);
            }
            this.games++;
        }
        size() { return this.V.size; }
        toJSON() {
            const v = {};
            for (const [k, x] of this.V)
                v[k] = [Math.round(x * 10000) / 10000, Math.min(this.N.get(k) || 1, 999)];
            return { v, games: this.games };
        }
    }
    // One game between two move-choosers; returns { boards, result }.
    function game(chooseX, chooseO) {
        let b = EMPTY;
        const boards = [];
        while (!result(b)) {
            const p = toMove(b);
            const i = (p === 'X' ? chooseX : chooseO)(b);
            b = play(b, i, p);
            boards.push(b);
        }
        return { boards, result: result(b) };
    }
    const randomMove = (b, rnd = Math.random) => { const m = moves(b); return m[Math.floor(rnd() * m.length)]; };
    // Self-play training: both sides are the same brain, trying a random move now and then.
    function selfPlay(brain, explore = 0.15) {
        const g = game(b => brain.choose(b, explore), b => brain.choose(b, explore));
        brain.learn(g.boards);
        return g.result;
    }
    // Skill check against a player that moves at random. Nothing is learned.
    function check(brain, n = 100) {
        let lost = 0, won = 0;
        for (let k = 0; k < n; k++) {
            const asX = k % 2 === 0;
            const g = asX ? game(b => brain.choose(b), randomMove) : game(randomMove, b => brain.choose(b));
            const me = asX ? 'X' : 'O';
            if (g.result === me)
                won++;
            else if (g.result !== 'D')
                lost++;
        }
        return { lost, won, n };
    }
    // Audit the learned policy without changing how the player chooses moves.
    function unbeatable(brain) {
        function safeAs(side) {
            const visited = new Set();
            function safe(board) {
                const outcome = result(board);
                if (outcome)
                    return outcome === side || outcome === 'D';
                if (visited.has(board))
                    return true;
                visited.add(board);
                const turn = toMove(board);
                const options = turn === side ? brain.bestMoves(brain.moveValues(board)) : moves(board);
                return options.every(i => safe(play(board, i, turn)));
            }
            return safe(EMPTY);
        }
        return safeAs('X') && safeAs('O');
    }
    return { unbeatable, EMPTY, LINES, winLine, result, toMove, moves, play, canon, Brain, game, randomMove, selfPlay, check };
})();
if (typeof module !== 'undefined')
    module.exports = TTT;
