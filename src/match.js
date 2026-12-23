// Live matches. A match has one round per tested stat; a goat's round scores add up to the final score.
// The match in progress is kept in state.competition.live, so it survives a reload.
//   beginMatch -> playRound -> endRound -> (planSwap) -> playRound ... then startCompetition in engine.js settles it.
// Decisions are worth about 8-10% of the score at best. scripts/simulate-matches.mjs measures that.
import { lineupPowers, matchFatigue, matchLuck, nousBonus, getDifficulty, getAbility } from './rules';
import { tacticalRoles } from './constants';
import { lookOf } from './art/goat';
import { openingLines, roundLines } from './commentary';

export const APPROACHES = {
    easy: { id: 'easy', name: 'Hold back', desc: 'Scores 6% less, but goats keep most of their fitness.', score: 0.94, drain: 0.4 },
    steady: { id: 'steady', name: 'Steady', desc: 'The normal pace.', score: 1, drain: 1 },
    hard: { id: 'hard', name: 'All out', desc: 'Scores 7% more, but is nearly twice as tiring.', score: 1.07, drain: 1.9 }
};

// Rival managers make decisions too. This balances out what a thoughtful player gains, so promotion takes as long as before.
export const RIVAL_CRAFT = 1.03;

const hasTrait = (goat, name) => (goat.traits || []).some(t => t.name === name);
export const LOW_MORALE = 70;
export const isBold = (goat) => goat.attributes.BRV >= getAbility(goat); // brave for a goat of its standard
export const TALKS = {
    rousing: { id: 'rousing', name: 'Rouse them', desc: `Lifts goats with morale under ${LOW_MORALE}%. Skittish goats hate shouting.`, effect: (g) => (hasTrait(g, 'Skittish') ? -0.03 : g.morale < LOW_MORALE ? 0.045 : 0.005) },
    calm: { id: 'calm', name: 'Keep it calm', desc: `Settles goats with morale of ${LOW_MORALE}% or more. Does little for gloomy ones.`, effect: (g) => (g.morale >= LOW_MORALE || hasTrait(g, 'Skittish') ? 0.03 : 0.005) },
    demand: { id: 'demand', name: 'Demand a win', desc: 'Bold goats rise to it and the rest wilt. Morale drops further if you lose.', effect: (g) => (isBold(g) && !hasTrait(g, 'Skittish') ? 0.055 : -0.025) }
};
export const talkEffect = (goat, talk) => TALKS[talk]?.effect(goat) || 0;
export const reaction = (effect) => (effect >= 0.025 ? 'Lifted' : effect < 0 ? 'Rattled' : 'Unmoved');

const sum = (nums) => nums.reduce((a, b) => a + b, 0);
export const roleOfSlot = (slot) => tacticalRoles[slot.split('_')[1]] || tacticalRoles.solo;
export const slotsFor = (formation, requiredGoats) => (requiredGoats > 1 ? formation.slice(0, requiredGoats).map((role, i) => `${i}_${role}`) : ['0_solo']);
export const liveCondition = (live, goat) => Math.round(live?.condition[goat.id] ?? goat.condition);

// Goats who can come on: rested enough and not already used
export const getBench = (goats, live, exhaustedBelow) => goats.filter(g => !Object.values(live.lineup).includes(g.id) && !live.off.includes(g.id) && g.condition >= exhaustedBelow);

export const matchScore = (live) => ({ p: sum(live.rounds.map(r => r.p)), o: sum(live.rounds.map(r => r.o)) });

const withLive = (state, live) => ({ ...state, competition: { ...state.competition, stage: 'live', live } });

// lineup: { slot: goat }. talk may be null (no team talk).
export const beginMatch = (state, lineup, talk = null) => {
    const ids = Object.fromEntries(Object.entries(lineup).filter(([, g]) => g).map(([slot, g]) => [slot, g.id]));
    const { details } = state.competition;
    const live = { phase: 'ready', talk, lineup: ids, starters: ids, off: [], swap: null, condition: {}, theirCondition: details.opponentRoster.map(g => g.condition ?? 90), rounds: [], used: [] };
    live.opening = openingLines({ home: state.farm.name, away: details.opponentName, title: details.title }, live.used);
    return withLive(state, live);
};

// A swap can be changed until the next round starts
export const planSwap = (state, slot, goatId) => withLive(state, { ...state.competition.live, swap: slot ? { slot, on: goatId, off: state.competition.live.lineup[slot] } : null });

const roundScores = (powers, rounds) => {
    const total = sum(powers) * rounds;
    // Luck is shared out so that the whole match is as unpredictable as a single roll of matchLuck
    return powers.map(p => Math.max(0, Math.round(p + matchLuck(total) / Math.sqrt(rounds * powers.length))));
};

export const playRound = (state, approachId = 'steady') => {
    const { details, live } = state.competition;
    const approach = APPROACHES[approachId];
    const count = details.keyAttributes.length; const index = live.rounds.length; const stat = details.keyAttributes[index];
    const { tacticalNous = 5, motivation = 5 } = state.herder.stats || {};

    const lineup = { ...live.lineup }; const off = [...live.off];
    if (live.swap) { lineup[live.swap.slot] = live.swap.on; off.push(live.swap.off); }

    const condition = { ...live.condition };
    const team = Object.entries(lineup).map(([slot, id]) => { const g = state.goats.find(x => x.id === id); return g && { slot, goat: { ...g, condition: condition[id] ?? g.condition }, bonuses: roleOfSlot(slot).bonuses }; }).filter(Boolean);
    const powers = lineupPowers(team, [stat], { captainId: state.farm.captainId, motivation }).map((p, i) => p * (1 + nousBonus(tacticalNous)) * approach.score * (1 + talkEffect(team[i].goat, live.talk)));
    const scores = roundScores(powers, count);
    const mine = team.map(({ slot, goat }, i) => ({ id: goat.id, name: goat.name, look: lookOf(goat), slot, score: scores[i] }));
    const easyLegs = state.herder.style.id === 'C' ? 4 : 0; // the Competitor's goats tire less
    team.forEach(({ goat }) => { condition[goat.id] = Math.max(0, goat.condition - (matchFatigue(goat) - easyLegs) / count * approach.drain); });

    const rivals = details.opponentRoster.map((g, i) => ({ goat: { ...g, condition: live.theirCondition[i] }, bonuses: tacticalRoles[g.assignedRole]?.bonuses || [] }));
    const rivalScores = roundScores(lineupPowers(rivals, [stat]).map(p => p * getDifficulty(state).rival * RIVAL_CRAFT), count);
    const theirs = rivals.map(({ goat }, i) => ({ name: goat.name, look: lookOf(goat), score: rivalScores[i] }));

    const before = matchScore(live);
    const round = { stat, approach: approachId, mine, theirs, p: sum(scores), o: sum(rivalScores) };
    const used = [...live.used];
    const name = (id) => state.goats.find(g => g.id === id)?.name;
    round.beats = roundLines({ home: state.farm.name, away: details.opponentName, round, index, count, before, swap: live.swap && { on: name(live.swap.on), off: name(live.swap.off) } }, used);
    return withLive(state, { ...live, phase: 'playing', lineup, off, swap: null, condition, theirCondition: rivals.map(({ goat }) => Math.max(0, goat.condition - matchFatigue(goat) / count)), rounds: [...live.rounds, round], used });
};

export const isLastRound = (state) => state.competition.live.rounds.length >= state.competition.details.keyAttributes.length;
export const endRound = (state) => withLive(state, { ...state.competition.live, phase: 'break' });
// Plays whatever is left at a steady pace, with no more swaps
export const playOut = (state) => { let s = state; while (!isLastRound(s)) s = playRound(s); return s; };

// Marks out of ten: a goat's score against the average goat on the other side, over the rounds it played
export const getReport = (competition) => {
    const { details, live } = competition;
    const rate = (key, other) => {
        const goats = new Map();
        live.rounds.forEach(r => {
            const par = sum(r[other].map(g => g.score)) / Math.max(1, r[other].length);
            r[key].forEach((g, i) => { const id = g.id ?? i; const t = goats.get(id) || { id, name: g.name, look: g.look, score: 0, par: 0 }; t.score += g.score; t.par += par; goats.set(id, t); });
        });
        return [...goats.values()].map(({ id, name, look, score, par }) => ({ id, name, look, score, rating: Math.round(Math.max(1, Math.min(10, 6.2 + (score / Math.max(1, par) - 1) * 9)) * 10) / 10 }));
    };
    const mine = rate('mine', 'theirs'); const theirs = rate('theirs', 'mine');
    const best = [...mine.map(g => ({ ...g, ours: true })), ...theirs].sort((a, b) => b.rating - a.rating)[0];
    return { stats: details.keyAttributes, rounds: live.rounds.map(r => [r.p, r.o]), mine, theirs, best: { name: best.name, look: best.look, rating: best.rating, ours: !!best.ours } };
};

// What your scouts can tell you about the other side. A better scouting eye tells you more.
export const SCOUT_LEVELS = { strong: 6, weak: 7, stats: 8 };
export const scoutOpponent = (details, scouting = 5) => {
    const roster = details.opponentRoster || [];
    const rounds = details.keyAttributes.map((stat, i) => ({ stat, index: i, average: sum(roster.map(g => (stat === 'condition' ? (g.condition ?? 90) / 2 : g.attributes[stat]) * (tacticalRoles[g.assignedRole]?.bonuses.includes(stat) ? 1.2 : 1))) / Math.max(1, roster.length) }));
    const ranked = [...rounds].sort((a, b) => b.average - a.average);
    return {
        strong: scouting >= SCOUT_LEVELS.strong ? ranked[0].stat : null,
        weak: scouting >= SCOUT_LEVELS.weak ? ranked[ranked.length - 1].stat : null,
        stats: scouting >= SCOUT_LEVELS.stats,
        next: scouting < SCOUT_LEVELS.strong ? `Scouting eye ${SCOUT_LEVELS.strong} shows their strongest round.` : scouting < SCOUT_LEVELS.weak ? `Scouting eye ${SCOUT_LEVELS.weak} shows their weakest round.` : scouting < SCOUT_LEVELS.stats ? `Scouting eye ${SCOUT_LEVELS.stats} shows every goat's tested stats.` : null
    };
};
