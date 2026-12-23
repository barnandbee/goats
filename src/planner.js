// What is coming up, what needs the player, and the Continue button that plays days until something does.
import { advanceDay } from './engine';
import { calcAWMP, checkGlobalAchievements } from './utils';
import { INTENSITIES, EXHAUSTED_BELOW, RECOVERED_AT, QUALITY_TO_STAT, DEBT_WEEKS, getAbility, buildingCost } from './rules';
import { BUILDINGS } from './constants';
import { dayOf, daysBetween, nextSaturday, getWindow } from './transfers';
import { money, plural, shortDate } from './format';

const DAY = 864e5;

export const sortTable = (table) => [...table].sort((a, b) => b.Pts - a.Pts || calcAWMP(b) - calcAWMP(a));
export const isMatchPending = (state) => !!state.competition && state.competition.stage !== 'result';
export const averageAbility = (goats) => (goats.length ? goats.reduce((t, g) => t + getAbility(g), 0) / goats.length : 0);
export const bestThree = (goats) => [...goats].sort((a, b) => getAbility(b) - getAbility(a)).slice(0, 3);

// Matches in date order. `strength` is the opponents' average ability, when it is known.
// The engine plays one match a day, in this order of priority, and moves the others back a day.
export const getFixtures = (state) => {
    const fixtures = [];
    const add = (id, competition, round, opponent, date, strength = null) => fixtures.push({ id, competition, round, opponent, date: new Date(date), strength });
    const table = state.leagueTables[state.farm.leagueLevel];
    const me = table.find(t => t.name === state.farm.name);
    if (state.league.status === 'active' && me && me.P < 7) {
        const rival = table.find(t => t.name !== state.farm.name && !me.opponentsPlayed.includes(t.name));
        if (rival) add('league', 'League', `Matchday ${me.P + 1} of 7`, rival.name, nextSaturday(state.date), (rival.quality ?? 50) * QUALITY_TO_STAT);
    }
    const cups = [['cup', 'Goat Association Cup', state.nationalCup], ['bleat', 'Champions Bleat', state.championsBleat], ['worldCup', 'Goat World Cup', state.worldCup]];
    const taken = new Set(fixtures.map(f => dayOf(f.date)));
    cups.forEach(([id, name, cup]) => {
        if (!cup?.isActive || !cup.nextMatchDate) return;
        let day = Math.max(dayOf(cup.nextMatchDate), dayOf(state.date) + DAY);
        while (taken.has(day)) day += DAY;
        taken.add(day);
        add(id, name, cup.currentRound, cup.nextOpponent, new Date(day + DAY / 2));
    });
    return fixtures.sort((a, b) => a.date - b.date);
};

export const exhibitionToday = (state) => (state.scheduledCompetitions || []).find(c => daysBetween(state.date, c.date) === 0);

// A goat's condition after some days on its current plan
export const forecastCondition = (goat, days, medicalLevel = 1) => {
    let condition = goat.condition; let recovering = goat.recovering;
    const intensity = INTENSITIES[goat.trainingIntensity] || INTENSITIES.normal;
    for (let i = 0; i < days; i++) {
        if (recovering && condition >= RECOVERED_AT) recovering = false;
        condition += recovering || goat.trainingFocus === 'resting' ? 5 + medicalLevel : intensity.condition + Math.floor((medicalLevel - 1) / 3);
        condition = Math.max(0, Math.min(100, condition));
        if (condition < EXHAUSTED_BELOW) recovering = true;
    }
    return condition;
};

const isOverworked = (g) => !g.recovering && g.trainingFocus !== 'resting' && g.condition < 55 && g.trainingIntensity === 'intense';

// Things worth the player's attention, most urgent first
export const getNeeds = (state) => {
    const needs = [];
    const fit = state.goats.filter(g => g.condition >= EXHAUSTED_BELOW);
    const exhibition = exhibitionToday(state);
    if (exhibition && !state.competition) needs.push({ id: 'exhibition', icon: 'trophy-goat-association-cup', title: `${exhibition.name} is today`, detail: 'Win it for new fans and a farming tool', action: 'Enter', competition: exhibition });
    const market = getWindow(state); const debt = state.finance?.debtWeeks || 0;
    if (state.money < 0) needs.push({ id: 'debt', icon: 'wages', title: `${money(-state.money)} in debt`, detail: debt ? `The board sells a goat in ${plural(Math.max(1, DEBT_WEEKS - debt), 'week')}` : 'The board has noticed', action: 'See why', screen: 'club', tab: 'buildings' });
    if (fit.length < 3) needs.push({ id: 'short', icon: 'condition', title: fit.length ? `Only ${plural(fit.length, 'goat')} fit to play` : 'No goats are fit to play', detail: 'You need three for a full team', ...(market.open || state.goats.length < 4 ? { action: 'Find goats', screen: 'herd', tab: 'market' } : { action: 'Rest them', screen: 'training' }) });
    if (market.open) needs.push({ id: 'window', icon: market.lastDay ? 'deadline' : 'deal', title: market.lastDay ? 'Deadline day' : 'The transfer window is open', detail: market.lastDay ? 'It shuts tonight' : `Until ${shortDate(market.closes)}, ${plural(market.daysLeft, 'day')} left`, action: 'Market', screen: 'herd', tab: 'market' });
    state.goats.filter(isOverworked).forEach(g => needs.push({ id: `tired-${g.id}`, icon: 'resting', title: `${g.name} is at ${g.condition}%`, detail: `${state.farm.captainId === g.id ? 'Your captain' : 'This goat'} needs a lighter week`, action: 'Ease off', screen: 'training' }));
    if ((state.farm.inventory?.farmingTools || 0) > 0) needs.push({ id: 'tools', icon: 'tool', title: `${plural(state.farm.inventory.farmingTools, 'farming tool')} to use`, detail: 'Each one improves three of a goat\'s stats', action: 'Use', screen: 'training' });
    const affordable = BUILDINGS.map(b => ({ ...b, level: state.farm.buildings[b.id] || 1 })).map(b => ({ ...b, cost: buildingCost(b.baseCost, b.level) }))
        .filter(b => b.level < 10 && b.cost <= state.money * 0.6).sort((a, b) => a.cost - b.cost)[0];
    if (affordable) needs.push({ id: 'building', icon: affordable.id, title: `You can improve the ${affordable.name.toLowerCase()}`, detail: `Level ${affordable.level + 1} costs ${money(affordable.cost)}`, action: 'View', screen: 'club', tab: 'buildings' });
    return needs.slice(0, 4);
};

// Why the game should stop today, or null to play on
const stopReason = (before, after) => {
    if (isMatchPending(after)) return { kind: 'match' };
    if (after.rivalOffer || (after.sponsorshipOffer && !before.sponsorshipOffer)) return { kind: 'offer' };
    const exhibition = exhibitionToday(after);
    const was = getWindow(before); const now = getWindow(after);
    if (now.open && !was.open) return { kind: 'window', text: `The transfer window is open until ${shortDate(now.closes)}.` };
    if (after.money < 0 && (after.finance?.debtWeeks || 0) > (before.finance?.debtWeeks || 0)) return { kind: 'debt', text: `Payday left the club ${money(-after.money)} in debt.` };
    if (before.scouting?.trip && !after.scouting?.trip) return { kind: 'scouts', text: `Your scout is back. ${plural(after.scouting.finds.length, 'goat')} to look at in the market.` };
    if (now.lastDay && !was.lastDay) return { kind: 'window', text: 'Deadline day. The transfer window shuts tonight.' };
    if (exhibition) return { kind: 'exhibition', text: `${exhibition.name} is today.` };
    const hurt = after.goats.find(g => { const old = before.goats.find(o => o.id === g.id); return old && g.condition <= old.condition - 14; });
    if (hurt) return { kind: 'injury', text: `${hurt.name} has picked up a knock and is at ${hurt.condition}%.` };
    if (after.date.getUTCDay() === 1) {
        const tired = after.goats.filter(isOverworked);
        if (tired.length) return { kind: 'training', text: `New training week: ${tired.length === 1 ? `${tired[0].name} needs` : `${tired.length} goats need`} a lighter plan.` };
    }
    return null;
};

// Where Continue is heading: the next match, or a transfer window opening or shutting before it
export const nextStop = (state) => {
    const fixture = getFixtures(state)[0]; const market = getWindow(state);
    const change = market.open && !market.lastDay ? { date: market.closes, label: 'to deadline day' } : market.opens ? { date: market.opens, label: 'to the transfer window' } : null;
    if (change && (!fixture || dayOf(change.date) < dayOf(fixture.date))) return change;
    return fixture ? { date: fixture.date } : null;
};

export const playDay = (state) => (isMatchPending(state) ? state : checkGlobalAchievements(advanceDay(state)));

// Plays days until something needs the player. `maxDays` is a safety net: there is always a match before then.
export const continueGame = (state, maxDays = 21) => {
    let current = state; let reason = null;
    if (isMatchPending(state)) return { state, reason: { kind: 'match' } };
    for (let i = 0; i < maxDays && !reason; i++) {
        const next = playDay(current);
        reason = stopReason(current, next);
        current = next;
    }
    return { state: current, reason };
};
