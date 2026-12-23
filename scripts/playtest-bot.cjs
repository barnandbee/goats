// Plays the game automatically in headless Chromium and reports crashes, stuck seasons and broken state.
// Run against the production build: npm run build && npx vite preview --port 4173, then:
//   node scripts/playtest-bot.cjs [seasons=6] [runs=1]
const { chromium } = require('playwright');
const URL = process.env.GAME_URL || 'http://localhost:4173/goats/';
const SEASONS = parseInt(process.argv[2] || '6');
const RUNS = parseInt(process.argv[3] || '1');
// STRESS=1 edits the save after setup so next season has the World Cup and the Champions Bleat
// alongside the league and cup, to test clashing match dates.
const STRESS = process.env.STRESS === '1';

// One action per call, decided from what is on screen. Runs inside the page.
const pageStep = () => {
    const buttons = [...document.querySelectorAll('button')];
    const btn = (txt) => buttons.find(b => b.textContent.trim() === txt && !b.disabled);
    const text = document.body.textContent;
    const click = (el, name) => { el.click(); return name; };

    if (text.includes('Begin Career')) return 'start-screen';

    if (text.includes('Confirm World Cup Squad')) {
        const sel = document.querySelector('.fixed select');
        if (sel && !sel.value) return 'need-country';
        const modal = [...document.querySelectorAll('.fixed')].find(m => m.textContent.includes('Confirm World Cup Squad'));
        const cards = [...modal.querySelectorAll('.grid > div.cursor-pointer')];
        const chosen = cards.filter(c => c.className.includes('bg-blue-900')).length;
        if (chosen < 4 && cards[chosen]) return click(cards.find(c => !c.className.includes('bg-blue-900')), 'wc-pick-goat');
        const confirm = btn('Confirm World Cup Squad');
        return confirm ? click(confirm, 'wc-confirm') : 'wc-cannot-confirm';
    }
    if (text.includes('Lock In Formation')) {
        const roles = ['Vanguard', 'Anchor', 'Scout'];
        const filled = 3 - buttons.filter(b => b.textContent.trim() === 'Vanguard').length;
        if (filled < 3) return click(buttons.filter(b => b.textContent.trim() === roles[filled])[0], 'formation-slot');
        return click(btn('Lock In Formation'), 'formation-lock');
    }
    if (btn('Confirm Captain') || buttons.some(b => b.textContent.trim() === 'Confirm Captain')) {
        const modal = [...document.querySelectorAll('.fixed')].find(m => m.textContent.includes('Confirm Captain'));
        if (!btn('Confirm Captain')) return click(modal.querySelector('.cursor-pointer'), 'captain-pick');
        return click(btn('Confirm Captain'), 'captain-confirm');
    }
    // Match result
    if (/VICTORY|DEFEAT|DRAW/.test(text) && btn('Continue')) return click(btn('Continue'), 'match-continue');
    // Match selection
    if (text.includes('Tactics Board')) {
        const modal = [...document.querySelectorAll('.fixed')].find(m => m.textContent.includes('Tactics Board'));
        const emptySlot = [...modal.querySelectorAll('button.border-dashed')][0];
        const selected = modal.querySelector('.animate-pulse.border-green-500, .animate-pulse');
        if (emptySlot && !emptySlot.disabled) return click(emptySlot, 'match-assign');
        if (emptySlot) {
            const roster = [...modal.querySelectorAll('h3')].find(h => h.textContent === 'Your Roster').nextElementSibling;
            const avail = [...roster.children].filter(c => !c.className.includes('cursor-not-allowed') && !c.className.includes('opacity-40'));
            if (avail.length) {
                const score = c => [...c.querySelectorAll('.font-mono')].reduce((s, e) => s + (parseInt(e.textContent) || 0), 0);
                avail.sort((a, b) => score(b) - score(a));
                return click(avail[0], 'match-select-goat');
            }
        }
        if (btn('Start Match')) return click(btn('Start Match'), 'match-start');
        return click(btn('Forfeit'), 'match-forfeit');
    }
    if (btn('Start Next Season')) return click(btn('Start Next Season'), 'next-season');
    if (btn('Acknowledge')) return click(btn('Acknowledge'), 'rival-forced');
    if (btn('Accept Trade') || (btn('Decline') && text.includes('offer'))) return click(btn('Decline'), 'rival-decline');
    if (btn('Accept')) return click(btn('Accept'), 'sponsor-accept');
    if (btn('Decline')) return click(btn('Decline'), 'decline-other');
    const resume = buttons.find(b => /resume/i.test(b.textContent));
    if (resume) return click(resume, 'resume-match');
    if (btn('Enter Showcase')) return click(btn('Enter Showcase'), 'exhibition-enter');
    const adv = document.querySelector('header button');
    if (adv && !adv.disabled && adv.textContent.includes('Advance Day')) return click(adv, 'advance');
    return 'no-action: ' + (adv ? adv.textContent.trim() : 'no header');
};

// Uses the rest of the game between matches: visits every screen, buys, upgrades, trains, sells, uses tools.
const pageExplore = async (kind) => {
    const tick = () => new Promise(r => setTimeout(r, 0)); // let React redraw after a click
    const go = async (label) => { [...document.querySelectorAll('aside button')].find(b => b.textContent.includes(label)).click(); await tick(); };
    const enabled = (sel) => [...document.querySelectorAll(sel)].filter(b => !b.disabled);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const setValue = (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })); };
    let result = kind;
    if (kind === 'visit') for (const l of ['Dashboard', 'Manager Profile', 'My Herd', 'Pastures', 'Following', 'Goat Market', 'Competitions', 'About']) await go(l);
    if (kind === 'buy') { await go('Goat Market'); const b = enabled('main tbody button')[0]; if (b) b.click(); else result = 'buy-none'; }
    if (kind === 'upgrade') { await go('Following'); const b = pick(enabled('main button').filter(b => b.textContent.startsWith('Upgrade'))); if (b) b.click(); else result = 'upgrade-none'; }
    if (kind === 'training') {
        await go('Pastures');
        for (const sel of enabled('main tbody select')) { const opts = [...sel.options].map(o => o.value).filter(Boolean); setValue(sel, pick(opts)); await tick(); }
    }
    if (kind === 'tool') {
        await go('Pastures');
        const box = [...document.querySelectorAll('main p')].find(p => p.textContent.startsWith('Farming Tools are won'));
        const b = box && enabled('main button').find(x => box.parentElement.contains(x));
        if (b) b.click(); else result = 'tool-none';
    }
    if (kind === 'sell') { await go('My Herd'); const sells = enabled('main button').filter(b => b.textContent.trim().startsWith('Sell $')); if (sells.length > 8) sells[sells.length - 1].click(); else result = 'sell-none'; }
    await go('Competitions');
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
    if (s.money < 0) problems.push(`negative money ${s.money}`);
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
    const p = await browser.newPage();
    const errors = []; const findings = new Map(); const log = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    p.on('dialog', d => d.accept());
    await p.goto(URL);
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await p.fill('input[placeholder="Enter name..."]', `Bot ${run}`);
    await p.locator('form h3').nth(run % 3).click();
    await p.locator('form .md\\:grid-cols-5 > div').nth(run % 5).click();
    await p.click('button[type=submit]');

    let lastDate = null, sameDateSteps = 0, season = 1, seasonStartDate = null, steps = 0, counts = {};
    const state = async () => p.evaluate(() => JSON.parse(localStorage.getItem('GHM_AUTOSAVE') || 'null'));
    while (season <= SEASONS && steps < 20000) {
        steps++;
        let action;
        try { action = await p.evaluate(pageStep); } catch (e) { errors.push('bot: ' + e.message); break; }
        counts[action] = (counts[action] || 0) + 1;
        if (action === 'advance' && counts.advance % 4 === 0) {
            const kinds = ['visit', 'buy', 'upgrade', 'training', 'training', 'tool', 'sell'];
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
        if (action === 'need-country') { await p.selectOption('.fixed select', { index: 1 + (run % 30) }); continue; }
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
        console.log(`  matches: ${r.counts['match-start'] || 0}, forfeits: ${r.counts['match-forfeit'] || 0}, days: ${r.counts['advance'] || 0}, World Cup setups: ${r.counts['wc-confirm'] || 0}`);
        if (r.final) console.log(`  ended: season ${r.final.league.seasonNumber}, ${new Date(r.final.date).toDateString()}, league ${r.final.farm.leagueLevel}`);
        for (const [k, v] of r.findings) console.log(`  FINDING: ${k}  [${v}]`);
        for (const e of r.errors) console.log(`  ERROR: ${e}`);
    }
    await b.close();
})();
