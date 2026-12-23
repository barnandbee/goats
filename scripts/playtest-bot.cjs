// Plays the game automatically in headless Chromium and reports crashes, stuck seasons and broken state.
// Run against the production build: npm run build && npx vite preview --port 4173, then:
//   node scripts/playtest-bot.cjs [seasons=6] [runs=1]
const { chromium } = require('playwright');
const { beginCareer } = require('./helpers.cjs');
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
const SEASONS = parseInt(process.argv[2] || '6');
const RUNS = parseInt(process.argv[3] || '1');
// STRESS=1 edits the save after setup so next season has the World Cup and the Champions Bleat
// alongside the league and cup, to test clashing match dates.
const STRESS = process.env.STRESS === '1';

// One action per call, decided from what is on screen. Runs inside the page.
const pageStep = () => {
    const all = (sel, root = document) => [...root.querySelectorAll(sel)];
    const click = (el, name) => { el.click(); return name; };
    if (document.querySelector('[data-choose="club"]')) return 'start-screen';

    const modal = document.querySelector('[data-modal]');
    const kind = modal?.dataset.modal;
    const footer = modal && all('button', modal).filter(b => !b.disabled).pop(); // the main button is last
    if (kind === 'worldcup') {
        const sel = modal.querySelector('select');
        if (sel && !sel.value) return 'need-country';
        const free = all('[data-goat-option][aria-pressed="false"]:not([disabled])', modal)[0];
        if (free) return click(free, 'wc-pick-goat');
        return /Confirm squad/.test(footer.textContent) ? click(footer, 'wc-confirm') : 'wc-cannot-confirm';
    }
    if (kind === 'formation') {
        const groups = all('[role="group"]', modal); const roles = ['vanguard', 'anchor', 'scout'];
        const empty = groups.findIndex(g => !g.querySelector('[aria-pressed="true"]'));
        if (empty >= 0) return click(groups[empty].querySelector(`[data-option="${roles[empty]}"]`), 'formation-slot');
        return click(footer, 'formation-lock');
    }
    if (kind === 'captain') {
        if (!modal.querySelector('[aria-pressed="true"]')) return click(modal.querySelector('[data-goat-option]'), 'captain-pick');
        return click(footer, 'captain-confirm');
    }
    if (kind === 'result') return click(footer, 'match-continue');
    if (kind === 'match') {
        if (modal.querySelector('[data-start]')) { // team talk
            const talk = all('[data-talk]', modal); const plans = all('[data-approach] [data-option]', modal);
            if (!modal.querySelector('[data-talk][aria-pressed="true"]') && Math.random() < 0.8) return click(talk[Math.floor(Math.random() * 3)], 'match-talk');
            if (Math.random() < 0.3) return click(plans[Math.floor(Math.random() * 3)], 'match-approach');
            return click(modal.querySelector('[data-start]'), 'match-start');
        }
        const slots = all('[data-slot]', modal).length; const picked = all('[data-roster] [aria-pressed="true"]', modal).length;
        const free = all('[data-roster] [aria-pressed="false"]:not([disabled])', modal)[0]; // best goats come first
        if (picked < slots && free) return click(free, 'match-select-goat');
        if (modal.querySelector('[data-forfeit="sure"]')) return click(modal.querySelector('[data-forfeit="sure"]'), 'match-forfeit');
        if (!picked) return click(modal.querySelector('[data-forfeit="ask"]'), 'match-forfeit-ask');
        return Math.random() < 0.3 ? click(modal.querySelector('[data-skip-match]'), 'match-skip') : click(modal.querySelector('[data-to-talk]'), 'match-to-talk');
    }
    if (kind === 'live') {
        const pick = (sel) => { const l = all(sel, modal); return l[Math.floor(Math.random() * l.length)]; };
        if (modal.querySelector('[data-to-report]')) return click(modal.querySelector('[data-to-report]'), 'live-report');
        if (Math.random() < 0.05) return click(modal.querySelector('[data-skip-match]'), 'live-skip');
        if (modal.querySelector('[data-skip-round]')) return click(modal.querySelector('[data-skip-round]'), 'live-end-round');
        if (modal.querySelector('[data-sub]')) return click(pick('[data-sub]'), 'live-swap');
        if (modal.querySelector('[data-swap]') && Math.random() < 0.5) return click(pick('[data-swap]'), 'live-open-bench');
        if (Math.random() < 0.4) return click(pick('[data-approach] [data-option]'), 'live-approach');
        return click(modal.querySelector('[data-next-round]'), 'live-next-round');
    }
    if (kind === 'season') return click(footer, 'next-season');
    if (kind === 'sponsor') return click(modal.querySelector('[data-offer="accept"]'), 'sponsor-accept');
    if (kind === 'bid') { // haggling over someone else's goat
        const pay = modal.querySelector('[data-pay-asking]:not([disabled])'); const bid = modal.querySelector('[data-bid]:not([disabled])'); const roll = Math.random();
        if (roll < 0.3 && modal.querySelector('[data-dial]')) return click(modal.querySelector('[data-dial] [aria-label="Less"]:not([disabled])') || modal.querySelector('[aria-label="Close"]'), 'bid-lower');
        if (roll < 0.75 && bid) return click(bid, 'bid');
        return pay ? click(pay, 'bid-pay-asking') : click(modal.querySelector('[aria-label="Close"]') || footer, 'bid-leave');
    }
    if (kind === 'offer' && modal.querySelector('[data-ask-send]')) return click(modal.querySelector('[data-ask-send]'), 'rival-ask-more');
    if (kind === 'offer' && Math.random() < 0.5 && modal.querySelector('[data-ask-more]')) return click(modal.querySelector('[data-ask-more]'), 'rival-haggle');
    if (kind === 'offer' && Math.random() < 0.3) return click(modal.querySelector('[data-offer="accept"]') || modal.querySelector('[data-offer]'), 'rival-accept');
    if (kind === 'offer') { const no = modal.querySelector('[data-offer="decline"]'); return no ? click(no, 'rival-decline') : click(modal.querySelector('[data-offer="accept"]'), 'rival-forced'); }
    if (kind) return `no-action: unknown dialog ${kind}`;
    const exhibition = document.querySelector('[data-need="exhibition"]') || document.querySelector('[data-enter-exhibition]:not([disabled])');
    if (exhibition) return click(exhibition, 'exhibition-enter');
    const go = document.querySelector('[data-continue]');
    if (go) return click(go, go.dataset.continue === 'match' ? 'resume-match' : 'continue');
    return 'no-action: no Continue button';
};

// Uses the rest of the game between matches: visits every screen, buys, upgrades, trains, sells, uses tools.
const pageExplore = async (kind) => {
    const tick = () => new Promise(r => setTimeout(r, 0)); // let React redraw after a click
    const press = async (el) => { el.click(); await tick(); };
    const go = async (screen, tab) => { await press(document.querySelector(`[data-nav="${screen}"]`)); if (tab) await press(document.querySelector(`main [data-option="${tab}"]`)); };
    const enabled = (sel) => [...document.querySelectorAll(sel)].filter(b => !b.disabled);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const setValue = (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })); };
    let result = kind;
    if (kind === 'visit') {
        for (const [s, t] of [['home'], ['herd', 'mine'], ['herd', 'market'], ['training'], ['matches'], ['club', 'buildings'], ['club', 'manager'], ['club', 'awards'], ['club', 'game']]) await go(s, t);
        await go('herd'); const card = pick(enabled('[data-goat] > button')); if (card) { await press(card); await press(document.querySelector('[data-back]')); }
    }
    if (kind === 'buy') { await go('herd', 'market'); await press(document.querySelector(`main [data-option="${pick(['sale', 'sale', 'star', 'scout'])}"]`)); const b = pick(enabled('main [data-buy]').slice(0, 5)); if (b) await press(b); else result = 'buy-none'; }
    if (kind === 'scout') { await go('herd', 'market'); await press(document.querySelector('main [data-option="scout"]')); const b = pick(enabled('main [data-send]')); if (b) await press(b); else result = 'scout-none'; }
    if (kind === 'upgrade') { await go('club'); const b = pick(enabled('main [data-upgrade]')); if (b) await press(b); else result = 'upgrade-none'; }
    if (kind === 'training') {
        await go('training');
        for (const name of enabled('[data-train]').map(e => e.dataset.train)) {
            const card = [...document.querySelectorAll('[data-train]')].find(e => e.dataset.train === name);
            const sel = card.querySelector('select'); setValue(sel, pick([...sel.options].map(o => o.value).filter(Boolean))); await tick();
            const level = pick([...card.querySelectorAll('[data-option]')].filter(b => !b.disabled)); if (level) await press(level);
        }
    }
    if (kind === 'tool') { await go('training'); const b = enabled('[data-tools] button')[0]; if (b) await press(b); else result = 'tool-none'; }
    if (kind === 'sell') {
        await go('herd'); const cards = enabled('[data-goat] > button');
        if (cards.length > 8) { await press(cards[cards.length - 1]); const list = document.querySelector('[data-for-sale="no"]'); const sell = document.querySelector('[data-sell]'); if (!sell) result = 'sell-window-shut'; else if (list && Math.random() < 0.5) { await press(list); await press(document.querySelector('[data-back]')); result = 'sell-invite-bids'; } else { await press(sell); await press(document.querySelector('[data-sell]')); } } else result = 'sell-none';
    }
    await go('home');
    return result;
};

// Checks on the saved game state. Returns a list of problems.
const checkState = (s) => {
    const problems = [];
    if (!s) return ['no autosave found'];
    const day = d => d ? new Date(d).toISOString().slice(0, 10) : null;
    const today = day(s.date);
    const walk = (node, path) => {
        if (node === null && /money|fans|condition|morale|value|attributes\.|Pts|PF|PA/.test(path)) problems.push(`null/NaN at ${path}`);
        if (typeof node === 'number' && !isFinite(node)) problems.push(`non-finite number at ${path}`);
        if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    };
    walk({ money: s.money, fans: s.following?.fans, goats: s.goats, leagueTables: s.leagueTables, herder: s.herder }, '');
    if (s.money < 0 && s.finance.debtWeeks > 2) problems.push(`in debt for ${s.finance.debtWeeks} weeks and the board has done nothing`);
    if (s.marketGoats.some(g => !g.listing || !isFinite(g.listing.ask) || !(g.listing.floor <= g.listing.ask * 1.5))) problems.push('broken market listing');
    for (const [name, c] of [['nationalCup', s.nationalCup], ['championsBleat', s.championsBleat], ['worldCup', s.worldCup]]) {
        if (c?.isActive && c.nextMatchDate && day(c.nextMatchDate) < today && !s.competition) problems.push(`${name} active but its next match (${day(c.nextMatchDate)}) is in the past (today ${today}): match was skipped`);
    }
    const ids = s.goats.map(g => g.id);
    if (new Set(ids).size !== ids.length) problems.push('duplicate goat ids');
    const teamNames = Object.values(s.leagueTables).flat().map(t => t.name);
    const dupTeams = teamNames.filter((n, i) => teamNames.indexOf(n) !== i);
    if (dupTeams.length) problems.push(`duplicate team names: ${[...new Set(dupTeams)].join(', ')}`);
    if (s.farm.captainId && !ids.includes(s.farm.captainId) && !s.needsCaptainSelection) problems.push('captain is no longer in the herd');
    return [...new Set(problems)];
};

const playRun = async (browser, run) => {
    const p = await browser.newPage(run % 2 ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: 390, height: 844 } }); // even runs on a phone-sized window
    const errors = []; const findings = new Map(); const log = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    p.on('dialog', d => d.accept());
    await p.goto(URL);
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await beginCareer(p, { name: `Bot ${run}`, style: run % 3, club: run % 5 });

    let lastDate = null, sameDateSteps = 0, season = 1, seasonStartDate = null, steps = 0, counts = {};
    const state = async () => p.evaluate(() => JSON.parse(localStorage.getItem('GHM_AUTOSAVE') || 'null'));
    while (season <= SEASONS && steps < 20000) {
        steps++;
        let action;
        try { action = await p.evaluate(pageStep); } catch (e) { errors.push('bot: ' + e.message); break; }
        counts[action] = (counts[action] || 0) + 1;
        if (['continue', 'match-continue'].includes(action) && Math.random() < 0.6 && !await p.locator('[data-modal]').count()) {
            const kinds = ['visit', 'buy', 'buy', 'scout', 'upgrade', 'training', 'training', 'tool', 'sell'];
            const done = await p.evaluate(pageExplore, kinds[Math.floor(Math.random() * kinds.length)]);
            counts['explore-' + done] = (counts['explore-' + done] || 0) + 1;
        }
        if (STRESS && action === 'formation-lock' && !counts.stressed) {
            counts.stressed = 1;
            await p.waitForTimeout(700);
            // Written to the manual slot: the game's own autosave on page close would overwrite the autosave slot
            await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('GHM_AUTOSAVE')); s.league.seasonNumber = 4; s.league.qualifiedForChampionsBleat = true; localStorage.setItem('GHM_SAVE', JSON.stringify(s)); });
            await p.reload(); await p.click('[data-save-slot="GHM_SAVE"] button');
            await p.waitForTimeout(700);
            await p.waitForSelector('header');
            const jumped = await p.evaluate(() => JSON.parse(localStorage.getItem('GHM_AUTOSAVE')).league.seasonNumber);
            season = 4; log.push(`stress: jumped to season ${jumped} with Champions Bleat qualification`);
            continue;
        }
        if (action === 'need-country') { await p.selectOption('[data-modal] select', { index: 1 + (run % 30) }); continue; }
        if (errors.length) break;
        if (action === 'start-screen') { errors.push('Game fell back to the start screen (React crashed or state lost)'); break; }
        if (action.startsWith('no-action') || action === 'wc-cannot-confirm') {
            if (!findings.has(action)) findings.set(action, `Bot could not find anything to do: ${action}`);
        }
        if (steps % 10 === 0 || action === 'next-season') {
            await p.waitForTimeout(600);
            const s = await state();
            if (!s) continue;
            for (const prob of checkState(s)) if (![...findings.keys()].some(k => k.split(' (today')[0] === prob.split(' (today')[0])) { findings.set(prob, `season ${s.league.seasonNumber}, ${new Date(s.date).toDateString()}`); log.push(`!! ${prob}`); }
            const d = new Date(s.date).toISOString().slice(0, 10);
            if (s.league.seasonNumber !== season) {
                log.push(`season ${season} done (${seasonStartDate} → ${d}), league level ${s.farm.leagueLevel}, money $${s.money.toLocaleString()}, trophies: ${s.trophyCabinet.map(t => t.name).join(', ') || 'none'}`);
                season = s.league.seasonNumber; seasonStartDate = d;
            }
            seasonStartDate = seasonStartDate || d;
            if (d === lastDate) sameDateSteps += 10; else { sameDateSteps = 0; lastDate = d; }
            if (sameDateSteps >= 60) { errors.push(`Stuck: date stopped at ${d}, last action ${action}`); break; }
            const days = (new Date(d) - new Date(seasonStartDate)) / 864e5;
            if (days > 200) {
                const st = { league: s.league.status, cup: s.nationalCup?.isActive, bleat: s.championsBleat?.isActive, worldCup: s.worldCup?.isActive && { round: s.worldCup.currentRound, next: s.worldCup.nextMatchDate } };
                errors.push(`Season ${season} never ends: ${days} days in. State: ${JSON.stringify(st)}`); break;
            }
        }
    }
    const final = await state();
    if (process.env.DUMP_DIR) require('fs').writeFileSync(`${process.env.DUMP_DIR}/run-${run}.json`, JSON.stringify(final));
    await p.close();
    return { run, errors, findings, log, counts, final };
};

(async () => {
    const b = await chromium.launch();
    const results = await Promise.all(Array.from({ length: RUNS }, (_, i) => playRun(b, i)));
    for (const r of results) {
        console.log(`\n=== Run ${r.run} ===`);
        r.log.forEach(l => console.log('  ' + l));
        console.log('  actions: ' + JSON.stringify(r.counts));
        console.log(`  matches: ${r.counts['match-continue'] || 0} (${r.counts['match-start'] || 0} live, ${r.counts['live-swap'] || 0} swaps), forfeits: ${r.counts['match-forfeit'] || 0}, Continue taps: ${r.counts['continue'] || 0}, World Cup setups: ${r.counts['wc-confirm'] || 0}`);
        if (r.final) console.log(`  ended: season ${r.final.league.seasonNumber}, ${new Date(r.final.date).toDateString()}, league ${r.final.farm.leagueLevel}`);
        for (const [k, v] of r.findings) console.log(`  FINDING: ${k}  [${v}]`);
        for (const e of r.errors) console.log(`  ERROR: ${e}`);
    }
    await b.close();
})();
