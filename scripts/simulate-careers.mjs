// Balance check: plays whole careers against the game's own rules, without a browser.
//   node scripts/simulate-careers.mjs [careers] [seasons] [startLeague] [difficulty]
//   MONEY=1 in front also prints income, wages and debt in each league
// Compares ways of running a club on every difficulty:
//   develop  trains hard, rotates, signs upgrades it can afford, sells surplus goats
//   flip     sells every youngster on arrival and spends the money on signings
//   skip     like develop, but skips every match to the result
//   splash   spends every penny on goats and never sells: should run into debt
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
const transfers = await load('/src/transfers.js');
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

// Haggles like a sensible player: opens low, meets in the middle, then pays up if the last price is fair
const buy = (state, id) => {
    let s = state;
    for (const share of [0.82, 0.92, 1]) {
        const goat = transfers.findListing(s, id); if (!goat || goat.listing.off) break;
        const { state: next, result } = transfers.placeBid(s, id, rules.nicePrice(goat.listing.ask * share));
        s = next; if (result !== 'countered') break;
    }
    return s;
};
const answerBid = (state, policy) => {
    let s = state;
    while (s.rivalOffer) {
        const o = s.rivalOffer; const key = best(s.goats).slice(0, 4).some(g => g.id === o.goat.id);
        if (o.type === 'forced') return transfers.acceptOffer(s);
        if (o.type === 'trade' || o.off || (key && o.price < o.goat.value * 1.4 && !o.goat.forSale)) return transfers.declineOffer(s);
        if (o.price >= o.goat.value || policy === 'casual' || o.patience <= 1) return transfers.acceptOffer(s);
        s = transfers.askForMore(s, rules.nicePrice(o.goat.value * 1.02)).state;
    }
    return s;
};

// Buys the best goat it can afford every day and never sells: this should end in debt
const splash = (state) => {
    let s = state;
    const target = best([...s.marketGoats, ...s.scouting.finds].filter(g => !g.listing.off && g.listing.ask <= s.money && transfers.getInterest(s, g).status !== 'refuses'))[0];
    if (target && transfers.getWindow(s).open && s.goats.length < 16) s = buy(s, target.id);
    return s;
};

const manageMarket = (state, policy) => {
    if (policy === 'splash') return splash(state);
    let s = state; const window = transfers.getWindow(s);
    const worth = (g) => (g.age <= 4 ? visibleCeiling(g) : getAbility(g));
    if (policy !== 'casual' && !s.scouting.trip && s.money > 0) {
        const trip = rules.TRIPS.find(t => t.id === (policy === 'flip' ? 'overseas' : 'villages'));
        if (rules.tripCost(trip, s.farm.leagueLevel) < s.money * 0.12) s = transfers.sendScout(s, trip.id);
    }
    if (!window.open) { if (s.goats.length < 4 && s.marketGoats.length) s = transfers.placeBid(s, s.marketGoats[0].id, 0).state; return s; }
    if (policy === 'flip') s.goats.filter(g => g.youth && getAbility(g) < getAbility(best(s.goats)[2])).forEach(g => { if (s.goats.length > 4) s = transfers.quickSell(s, g.id); });
    const weekly = transfers.weeklySales(s); const spare = policy === 'casual' ? s.money : s.money - Math.max(0, transfers.wageBill(s) - weekly.shop - weekly.kits) * 3;
    const fourth = best(s.goats)[Math.min(4, s.goats.length) - 1];
    const forSale = [...s.marketGoats, ...s.scouting.finds].filter(g => !g.listing.off && g.listing.ask * 0.95 <= spare && transfers.getInterest(s, g).status !== 'refuses');
    const target = best(forSale)[0];
    if (target && getAbility(target) > getAbility(fourth) + (policy === 'casual' ? 6 : 3)) s = buy(s, target.id);
    const prospect = policy === 'develop' && [...s.scouting.finds].filter(g => g.age <= 2 && g.listing.ask < spare * 0.4 && !g.listing.off).sort((a, b) => worth(b) - worth(a))[0];
    if (prospect && s.goats.length < 11 && worth(prospect) > worth(fourth) + 2) s = buy(s, prospect.id);
    if (s.goats.length > 8) {
        const topThree = best(s.goats).slice(0, 3); const surplus = s.goats.filter(g => !topThree.includes(g)).sort((a, b) => worth(a) - worth(b)).slice(0, s.goats.length - 8);
        s = { ...s, goats: s.goats.map(g => ({ ...g, forSale: surplus.includes(g) })) };
        if (window.lastDay) surplus.forEach(g => { s = transfers.quickSell(s, g.id); });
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
    let days = 0; let debt = 0; let boardSales = 0;
    while (log.length < seasons && days < seasons * 150) {
        days++;
        if (s.seasonSummaryData) {
            log.push({ level: s.farm.leagueLevel, pos: s.seasonSummaryData.finalPosition, money: s.money, a: s.seasonSummaryData.accounts, tax: s.seasonSummaryData.taxAmount, goats: s.goats.length, debt, boardSales, top3: mean(best(s.goats).slice(0, 3).map(getAbility)) });
            s = { ...career.startNextSeason(s), needsWorldCupSetup: false }; debt = 0; boardSales = 0;
        }
        if (s.needsFormationSelection) s = career.appointCaptain({ ...s, needsFormationSelection: false }, best(s.goats)[0].id);
        if (s.sponsorshipOffer) s = { ...s, money: s.money + s.sponsorshipOffer.amount, finance: transfers.book(s.finance, 'sponsors', s.sponsorshipOffer.amount), activeSponsor: s.sponsorshipOffer.sponsorName, sponsorshipOffer: null };
        if (s.rivalOffer) s = answerBid(s, policy);
        const monday = s.date.getUTCDay() === 1;
        if (policy !== 'casual' && monday) s = invest(planTraining(s));
        if (policy !== 'casual' || monday) s = manageMarket(s, policy);
        s = engine.advanceDay(s);
        if (s.date.getUTCDay() === 1 && s.money < 0) debt++;
        if (s.rivalOffer?.debt) boardSales++;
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
    for (const policy of process.env.POLICY ? [process.env.POLICY] : ['develop', 'skip', 'flip', 'casual', 'splash']) {
        const runs = Array.from({ length: careers }, () => playCareer(difficulty, policy));
        const reached = [4, 3, 2, 1].filter(l => l < startLeague).map(l => {
            const hits = runs.map(r => r.findIndex(x => x.level <= l)).filter(i => i >= 0);
            return hits.length ? `L${l} season ${median(hits) + 1} (${Math.round(100 * hits.length / runs.length)}%)` : `L${l} never`;
        });
        const detail = [5, 4, 3, 2, 1].map(l => [l, runs.flat().filter(x => x.level === l)]).filter(([, rows]) => rows.length)
            .map(([l, rows]) => `L${l}: ${(rows.length / runs.length).toFixed(1)} seasons, $${Math.round(median(rows.map(x => x.money)) / 1000)}k, top3 ${mean(rows.map(x => x.top3)).toFixed(0)}, pos ${mean(rows.map(x => x.pos)).toFixed(1)}`);
        console.log(`${difficulty} / ${policy}: ${reached.join(', ')}\n    ${detail.join(' | ')}`);
        if (!process.env.MONEY) continue;
        const k = (n) => `${(n / 1000).toFixed(n < 10000 ? 1 : 0)}k`;
        [5, 4, 3, 2, 1].map(l => [l, runs.flat().filter(x => x.level === l)]).filter(([, rows]) => rows.length).forEach(([l, rows]) => {
            const m = (f) => mean(rows.map(f)); const income = m(x => x.a.shop + x.a.kits + x.a.prizes + x.a.sponsors);
            console.log(`      L${l}: earned ${k(income)} (prizes ${k(m(x => x.a.prizes))}, shop+kits ${k(m(x => x.a.shop + x.a.kits))}, sponsors ${k(m(x => x.a.sponsors))}), wages ${k(m(x => x.a.wages))} = ${Math.round(100 * m(x => x.a.wages) / income)}%, bought ${k(m(x => x.a.bought))}, sold ${k(m(x => x.a.sold))}, scouts ${k(m(x => x.a.scouts))}, tax ${k(m(x => x.tax))}, herd ${m(x => x.goats).toFixed(1)}, weeks in debt ${m(x => x.debt).toFixed(2)}, board sales ${m(x => x.boardSales).toFixed(2)}`);
        });
    }
}
await server.close();
