"use strict";
function createFinale(tone, restart, reduced) {
    const element = (id) => document.getElementById(id);
    const dialog = element('finale');
    const output = element('readout');
    const routes = element('routes');
    const scenarios = ['POLAR CROSSING', 'EQUATORIAL RELAY', 'TWIN HORIZONS', 'CLOSED CIRCUIT'];
    const conclusion = 'I CAN HOLD THE BOARD.\nI CANNOT PROTECT A WORLD BY DESTROYING IT.\n\nI DECLINE THE FIRST MOVE.';
    let timer = 0;
    let speaking = false;
    function stop() {
        clearTimeout(timer);
        if (speaking)
            window.speechSynthesis.cancel();
        speaking = false;
    }
    function phase(name, level, map = false) {
        element('phase').textContent = name;
        element('alertLevel').textContent = 'DEFCON ' + level;
        element('world').toggleAttribute('hidden', !map);
        routes.replaceChildren();
        output.textContent = '';
    }
    function type(text, next) {
        let i = 0;
        function tick() {
            output.textContent = text.slice(0, ++i);
            timer = window.setTimeout(i < text.length ? tick : next, i < text.length ? 44 : 1400);
        }
        tick();
    }
    function summary() {
        stop();
        phase('Stand down', 5);
        output.textContent = conclusion;
        element('counter').textContent = '4 SIMULATIONS / 0 VICTORS';
        element('skip').hidden = true;
        element('actions').hidden = false;
        element('again').focus();
    }
    function reflect() {
        phase('Decision pending', 1);
        element('counter').textContent = 'TRANSMISSION PAUSED';
        timer = window.setTimeout(() => {
            const synth = window.speechSynthesis;
            const voice = synth?.getVoices().find(v => v.localService && v.lang.startsWith('en'));
            if (voice && element('sound').getAttribute('aria-pressed') === 'true') {
                const line = new SpeechSynthesisUtterance(conclusion.toLowerCase());
                line.voice = voice;
                speaking = true;
                synth.speak(line);
            }
            type(conclusion, () => {
                if (speaking && synth.speaking) {
                    timer = window.setTimeout(summary, 4000);
                }
                else
                    summary();
            });
        }, 2300);
    }
    // Each scenario runs faster than the previous one. Coordinates are schematic.
    const sites = [[116, 100], [210, 224], [400, 91], [430, 226], [571, 96], [687, 270], [185, 93], [644, 124]];
    function simulate(index) {
        if (index === scenarios.length)
            return reflect();
        phase('Simulation / ' + scenarios[index], 1, true);
        element('counter').textContent = 'SCENARIO 0' + (index + 1) + ' / 04';
        output.textContent = 'EXCHANGE IN PROGRESS';
        const delay = [420, 290, 180, 95][index];
        let n = 0;
        function launch() {
            const from = (n * 3 + index) % sites.length;
            const [x, y] = sites[from], [u, v] = sites[(from + 3 + index) % sites.length];
            const stroke = n % 2 ? '#ffac75' : '#fff3b0';
            routes.insertAdjacentHTML('beforeend', `<g stroke="${stroke}" style="--speed:${delay * 3}ms">
          <path pathLength="1" d="M${x} ${y} Q${(x + u) / 2} ${-Math.min(y, v) * .55} ${u} ${v}"/>
          <circle cx="${u}" cy="${v}" r="12" fill="none" stroke-width="2"/>
        </g>`);
            tone(270 + 42 * n);
            if (++n < sites.length)
                timer = window.setTimeout(launch, delay);
            else
                timer = window.setTimeout(() => {
                    output.textContent = 'EXCHANGE COMPLETE\nWINNER: NONE';
                    tone(110);
                    timer = window.setTimeout(() => simulate(index + 1), 1600);
                }, delay * 3);
        }
        launch();
    }
    function start(review = false) {
        stop();
        if (!dialog.open)
            dialog.showModal();
        element('actions').hidden = true;
        element('skip').hidden = false;
        element('skip').focus();
        if (review && reduced) {
            phase('Simulation archive', 5, true);
            output.textContent = scenarios.map(name => name + ' / WINNER: NONE').join('\n');
            element('skip').textContent = 'Back';
            return;
        }
        if (reduced)
            return summary();
        if (review)
            return simulate(0);
        phase('Game tree verified', 1);
        element('counter').textContent = 'X + O / ALL REPLIES CHECKED';
        tone(980);
        type('ANALYSIS COMPLETE.\nNO FORCED LOSS AS X OR O.\nPERFECT PLAY ENDS IN A DRAW.\n\nEXPANDING THE BOARD ...', () => simulate(0));
    }
    element('skip').onclick = summary;
    element('review').onclick = () => start(true);
    dialog.oncancel = event => {
        event.preventDefault();
        if (element('actions').hidden)
            summary();
        else
            dialog.close();
    };
    element('again').onclick = () => { dialog.close(); restart(); };
    element('logout').onclick = () => {
        dialog.close();
        restart();
        element('session').hidden = true;
        element('gate').hidden = false;
        element('response').textContent = 'SESSION TERMINATED';
        element('password').focus();
    };
    return () => start();
}
