// Balance check: plays whole careers against the game's own rules, without a browser.
//   node scripts/simulate-careers.mjs [careers] [seasons] [startLeague] [difficulty]
// Compares ways of running a club on every difficulty:
//   develop  trains hard, rotates, signs upgrades it can afford, sells surplus goats
//   flip     sells every youngster on arrival and spends the money on signings
//   skip     like develop, but skips every match to the result
//   casual   never touches training, signs the odd goat, always plays its three best, skips every match
import { fileURLToPath } from 'url';
import path from 'path';
import { createServer } from 'vite';

const [careers = 40, seasons = 15, startLeague = 5] = process.argv.slice(2, 5).map(Number);
const onlyDifficulty = process.argv[5];
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({ root, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom', logLevel: 'error' });
const load = (file) => server.ssrLoadModule(file);
const rules = await load('/src/rules.js');
const engine = await load('/src/engine.js');
const career = await load('/src/career.js');
const constants = await load('/src/constants.jsx');
const utils = await load('/src/utils.js');
const { getAbility, getPotentialRange, goatPower, quickSalePrice, tierName, getTruePotential } = rules;

const match = await load('/src/match.js');
const { smartMatch } = await import('./match-players.mjs');

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);
const visibleCeiling = (g) => { const r = getPotentialRange(g); return (r.low + r.high) / 2; };
const best = (goats) => [...goats].sort((a, b) => getAbility(b) - getAbility(a));

const pickLineup = (s, policy) => {
    const { keyAttributes, requiredGoats } = s.competition.details;
    const squad = s.goats.filter(g => g.condition >= 40);
    const slots = ['0_vanguard', '1_anchor', '2_scout'].slice(0, requiredGoats);
    const lineup = {};
    if (policy === 'casual') {
        best(squad).slice(0, requiredGoats).forEach((g, i) => { lineup[slots[i]] = g; });
        return lineup;
    }
    const options = slots.flatMap(slot => squad.map(g => ({ slot, g, p: goatPower(g, keyAttributes, constants.tacticalRoles[slot.split('_')[1]].bonuses) })));
    options.sort((a, b) => b.p - a.p);
    options.forEach(o => { if (!lineup[o.slot] && !Object.values(lineup).includes(o.g)) lineup[o.slot] = o.g; });
    return lineup;
};

const planTraining = (s) => ({
    ...s,
    goats: s.goats.map(g => ({ ...g, trainingFocus: 'balanced', trainingIntensity: g.condition > 72 ? 'intense' : g.condition > 55 ? 'normal' : 'light' }))
});

const sell = (s, goat) => ({ ...s, money: s.money + quickSalePrice(goat), goats: s.goats.filter(x => x.id !== goat.id) });

const manageMarket = (state, policy) => {
    let s = state;
    if (policy === 'flip') s.goats.filter(g => g.youth).forEach(g => { if (s.goats.length > 4) s = sell(s, g); });
    const fourth = best(s.goats)[Math.min(4, s.goats.length) - 1];
    const target = best(s.marketGoats.filter(g => g.value <= s.money))[0];
    if (target && getAbility(target) > getAbility(fourth) + (policy === 'casual' ? 6 : 3)) {
        s = { ...s, money: s.money - target.value, goats: [...s.goats, target], marketGoats: s.marketGoats.filter(g => g.id !== target.id) };
    }
    if (s.goats.length > 9) {
        const worth = (g) => (g.age <= 4 ? visibleCeiling(g) : getAbility(g));
        const topThree = best(s.goats).slice(0, 3);
        const spare = s.goats.filter(g => !topThree.includes(g)).sort((a, b) => worth(a) - worth(b))[0];
        s = sell(s, spare);
    }
    return s;
};

const invest = (state) => {
    let s = state;
    Object.entries({ trainingPitch: 15000, shop: 10000, kitStore: 12000, youthAcademy: 25000 }).forEach(([id, base]) => {
        const level = s.farm.buildings[id];
        const cost = rules.buildingCost(base, level);
        if (level < 10 && cost < s.money * 0.3) s = { ...s, money: s.money - cost, farm: { ...s.farm, buildings: { ...s.farm.buildings, [id]: level + 1 } } };
    });
    return s;
};

const playCareer = (difficulty, policy) => {
    const herd = constants.startingHerds.find(h => h.leagueLevel === startLeague);
    let s = career.createNewGame({ name: 'Sim', style: constants.managerStyles[1], herd, kitColor: '#fff', difficulty });
    const log = [];
    let days = 0;
    while (log.length < seasons && days < seasons * 150) {
        days++;
        if (s.seasonSummaryData) {
            log.push({ level: s.farm.leagueLevel, pos: s.seasonSummaryData.finalPosition, money: s.money, top3: mean(best(s.goats).slice(0, 3).map(getAbility)) });
            s = { ...career.startNextSeason(s), needsWorldCupSetup: false };
        }
        if (s.needsFormationSelection) s = career.appointCaptain({ ...s, needsFormationSelection: false }, best(s.goats)[0].id);
        if (s.sponsorshipOffer) s = { ...s, money: s.money + s.sponsorshipOffer.amount, activeSponsor: s.sponsorshipOffer.sponsorName, sponsorshipOffer: null };
        if (s.rivalOffer) {
            const o = s.rivalOffer;
            const key = best(s.goats).slice(0, 4).some(g => g.id === o.goat.id);
            if (o.type === 'forced' || (o.type === 'cash' && !key)) s = { ...s, money: s.money + o.price, goats: s.goats.filter(g => g.id !== o.goat.id) };
            s = { ...s, rivalOffer: null };
        }
        const monday = s.date.getUTCDay() === 1;
        if (policy !== 'casual' && monday) s = invest(planTraining(s));
        if (policy !== 'casual' || monday) s = manageMarket(s, policy);
        s = engine.advanceDay(s);
        if (s.competition) {
            const lineup = pickLineup(s, policy);
            if (policy !== 'casual' && policy !== 'skip' && Object.keys(lineup).length) s = smartMatch(match, rules, s, lineup);
            s = { ...engine.startCompetition(s, lineup), competition: null };
        }
    }
    return log;
};

console.log('--- Youth intake (20,000 rolled per academy level) ---');
for (const level of [1, 5, 10]) {
    const kids = Array.from({ length: 20000 }, () => utils.createYouth(level));
    const share = rules.QUALITY_TIERS.map(([tier]) => [tier, kids.filter(k => tierName(getTruePotential(k)) === tier).length / 200]).filter(([, n]) => n > 0);
    console.log(`academy ${level}: median price $${median(kids.map(k => k.value))} | ${share.map(([t, n]) => `${t} ${n.toFixed(1)}%`).join(', ')}`);
}
console.log('--- Median signing price by ability ---');
console.log([5, 10, 15, 20, 25, 30, 35, 40, 45].map(m => `${m}: $${median(Array.from({ length: 400 }, () => utils.createGoatAt(m).value))}`).join('  '));

console.log('--- Ability of a youngster with potential 32, trained hard, by season (facilities level 1) ---');
for (const difficulty of Object.keys(rules.DIFFICULTIES)) {
    const curves = Array.from({ length: 60 }, () => {
        let kid;
        do kid = utils.createYouth(1); while (Math.abs(getTruePotential(kid) - 32) > 1);
        const points = [getAbility(kid)];
        for (let season = 1; season <= 6; season++) {
            for (let day = 0; day < 50; day++) for (const attr of rules.MATCH_STATS) {
                if (Math.random() < rules.growthChance({ ...kid, trainingIntensity: day % 5 < 2 ? 'intense' : 'normal', trainingBonus: 0.3 }, attr, constants.trainingRegimes.balanced, { growth: rules.DIFFICULTIES[difficulty].growth })) kid.attributes[attr]++;
            }
            kid.age++;
            points.push(getAbility(kid));
        }
        return points;
    });
    console.log(`${difficulty}: ${curves[0].map((_, i) => mean(curves.map(c => c[i])).toFixed(0)).join(' > ')}`);
}

console.log(`--- ${careers} careers of ${seasons} seasons, starting in League ${startLeague} ---`);
for (const difficulty of Object.keys(rules.DIFFICULTIES).filter(d => !onlyDifficulty || d === onlyDifficulty)) {
    for (const policy of ['develop', 'skip', 'flip', 'casual']) {
        const runs = Array.from({ length: careers }, () => playCareer(difficulty, policy));
        const reached = [4, 3, 2, 1].filter(l => l < startLeague).map(l => {
            const hits = runs.map(r => r.findIndex(x => x.level <= l)).filter(i => i >= 0);
            return hits.length ? `L${l} season ${median(hits) + 1} (${Math.round(100 * hits.length / runs.length)}%)` : `L${l} never`;
        });
        const detail = [5, 4, 3, 2, 1].map(l => [l, runs.flat().filter(x => x.level === l)]).filter(([, rows]) => rows.length)
            .map(([l, rows]) => `L${l}: ${(rows.length / runs.length).toFixed(1)} seasons, $${Math.round(median(rows.map(x => x.money)) / 1000)}k, top3 ${mean(rows.map(x => x.top3)).toFixed(0)}, pos ${mean(rows.map(x => x.pos)).toFixed(1)}`);
        console.log(`${difficulty} / ${policy}: ${reached.join(', ')}\n    ${detail.join(' | ')}`);
    }
}
await server.close();
