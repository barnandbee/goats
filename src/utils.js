import { firstNames, lastNames, allTraits, rivalHerdNames } from './constants';
import { MATCH_STATS, PRODUCTION_STATS, FULL_KNOWLEDGE, goatValue, tierName, getAbility } from './rules';

export const generateStat = (min = 1, max = 20) => Math.floor(Math.random() * (max - min + 1)) + min;
export const generateName = () => `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;

let nextId = Date.now();
export const getUniqueId = () => nextId++;
export const ensureIdCounterAbove = (n) => { if (n >= nextId) nextId = n + 1; };

export const toRoman = (num) => { 
    const r = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]; 
    return r[num] || num.toString(); 
};

export const resolveGoatName = (baseName, herd) => {
    const existing = herd.filter(g => g.name.startsWith(baseName)).length;
    return existing === 0 ? baseName : `${baseName} ${toRoman(existing + 1)}`;
};

export const normalizeDate = (d) => { 
    const date = new Date(d); 
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()); 
};

export const timeDiff = (d1, d2) => Math.round((normalizeDate(d1) - normalizeDate(d2)) / (1000 * 60 * 60 * 24));

export const calcAWMP = (team) => { 
    if (team.PA === 0) return team.PF === 0 ? 0 : 200.0; 
    return (team.PF / team.PA) * 100; 
};

// Refreshes a goat's price. Its quality label follows its current ability.
export const recalculateValue = (goat) => goatValue(goat);

const normal = () => { let u = 0; while (u === 0) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };
const statAround = (mean, spread) => Math.max(1, Math.min(50, Math.round(mean + (Math.random() * 2 - 1) * spread)));
const ALL_STATS = [...MATCH_STATS, ...PRODUCTION_STATS];

const pickTraits = (positiveChance) => {
    const traits = [];
    const count = Math.random() > 0.3 ? 1 : 2;
    for (let i = 0; i < count; i++) {
        const pool = Math.random() < positiveChance ? allTraits.positive : allTraits.negative;
        traits.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    return [...new Map(traits.map(t => [t.name, t])).values()];
};

const TIER_MEAN = { 'world class': 47.5, 'elite': 42.5, 'excellent': 37.5, 'very good': 32.5, 'good': 27.5, 'decent': 22.5, 'average': 17.5, 'okay': 12.5, 'poor': 7.5, 'very poor': 3 };

// An established goat whose stats average about `mean`
export const createGoatAt = (mean, managerStyleId = null) => {
    const attributes = Object.fromEntries(ALL_STATS.map(k => [k, statAround(mean, 3)]));
    const potential = Object.fromEntries(ALL_STATS.map(k => [k, Math.min(50, attributes[k] + generateStat(2, 8))]));
    const positiveChance = (mean >= 35 ? 0.8 : mean >= 20 ? 0.6 : 0.4) + (managerStyleId === 'A' ? 0.2 : 0);
    const [minMorale, maxMorale] = managerStyleId === 'B' ? [75, 100] : [60, 90];
    const goat = {
        id: getUniqueId(), name: generateName(), age: generateStat(1, 5), peakAge: generateStat(6, 9),
        condition: generateStat(85, 100), morale: generateStat(minMorale, maxMorale), attributes, potential,
        trainingFocus: 'balanced', trainingIntensity: 'normal', trainingBonus: 0, traits: pickTraits(positiveChance),
        scoutKnowledge: generateStat(7, 10), potentialBias: Math.random() * 1.6 - 0.8
    };
    goat.quality = tierName(getAbility(goat));
    goat.value = recalculateValue(goat);
    return goat;
};
export const createGoat = (quality, managerStyleId = null) => createGoatAt(TIER_MEAN[quality] ?? 17.5, managerStyleId);

// Average potential a youngster can reach: usually Decent or Good, rarely Elite, very rarely World Class.
export const rollYouthPotential = (academyLevel = 1) => Math.max(12, Math.min(48.5, 24 + 0.9 * (academyLevel - 1) + normal() * 8));

// A one-year-old from the academy: worth little today, with potential you can only estimate.
export const createYouth = (academyLevel = 1) => {
    const target = rollYouthPotential(academyLevel);
    const start = Math.min(target - 5, 6 + 0.7 * (academyLevel - 1) + Math.random() * 3);
    const attributes = Object.fromEntries(ALL_STATS.map(k => [k, statAround(start, 3)]));
    const potential = Object.fromEntries(ALL_STATS.map(k => [k, Math.max(attributes[k] + 2, statAround(target, 4))]));
    const goat = {
        id: getUniqueId(), name: `Lil' ${firstNames[Math.floor(Math.random() * firstNames.length)]}`,
        age: 1, peakAge: generateStat(6, 9), condition: 100, morale: 90, attributes, potential,
        trainingFocus: 'balanced', trainingIntensity: 'normal', trainingBonus: 0, traits: pickTraits(target >= 35 ? 0.75 : 0.5),
        scoutKnowledge: 1, potentialBias: Math.random() * 1.6 - 0.8, youth: true
    };
    goat.quality = tierName(getAbility(goat));
    goat.value = recalculateValue(goat);
    return goat;
};
export const createYouthIntake = (academyLevel = 1) => Array.from({ length: generateStat(2, 3) }, () => createYouth(academyLevel));

// Moves a goat from the old rules (instant value from potential, no training intensity) to the current ones.
export const upgradeGoat = (g) => {
    const wasWonderKid = g.quality === 'wonderkid';
    const goat = {
        ...g, trainingIntensity: g.trainingIntensity || 'normal',
        scoutKnowledge: g.scoutKnowledge ?? (wasWonderKid ? Math.min(FULL_KNOWLEDGE, 1 + g.age * 1.5) : 9),
        potentialBias: g.potentialBias ?? (Math.random() * 1.6 - 0.8)
    };
    if (wasWonderKid) goat.youth = true;
    goat.quality = tierName(getAbility(goat));
    goat.value = recalculateValue(goat);
    return goat;
};

export const getHerdAverages = (goats) => {
    if (!goats || goats.length === 0) return { WQL: 25, productionScore: 25 };
    let totalWQL = 0; let totalProd = 0;
    goats.forEach(g => {
        totalWQL += (g.attributes.WQL || 25);
        totalProd += ((g.attributes.DIG || 25) + (g.attributes.MYL || 25) + (g.attributes.MQL || 25) + (g.attributes.WQL || 25)) / 4;
    });
    return { WQL: totalWQL / goats.length, productionScore: totalProd / goats.length };
};

export const checkGlobalAchievements = (state) => {
    if (!state || !state.herder || !state.record || !state.goats) return state;
    
    let newState = { ...state, record: { ...state.record, managerAwards: { ...(state.record.managerAwards || {}) } }, news: [...state.news] };
    let updated = false;

    if (newState.herder.name.toLowerCase() === 'turnip scart' && !newState.record.turnipSquaredAchieved) {
        if (newState.goats.some(g => g.name.toLowerCase() === 'turnip scart')) {
            newState.money = 10000000; newState.record.turnipSquaredAchieved = true;
            newState.news.unshift({ message: 'Turnip Scart Squared: you have shorted the financial system and won big!', type: 'good' });
            updated = true;
        }
    }
    if (newState.herder.name.toLowerCase() === 'curtains t. vinegar' && !newState.record.managerAwards['Malt-er Ego']) {
        newState.record.managerAwards['Malt-er Ego'] = 1;
        newState.news.unshift({ message: '🏆 Malt-er Ego Award unlocked!', type: 'good' });
        updated = true;
    }
    if (newState.goats.length === 0 && !newState.record.managerAwards['Clearance Sale']) {
        newState.record.managerAwards['Clearance Sale'] = 1;
        newState.news.unshift({ message: '🏆 Clearance Sale Award unlocked! You sold every goat.', type: 'good' });
        updated = true;
    }
    if (newState.farm.captainId && !newState.goats.some(g => g.id === newState.farm.captainId)) {
        newState.farm.captainId = null;
        if (!newState.record.managerAwards['Captainless']) {
            newState.news.unshift({ message: '🏆 Captainless Award unlocked! Your captain left the herd.', type: 'bad' });
        }
        newState.record.managerAwards['Captainless'] = (newState.record.managerAwards['Captainless'] || 0) + 1;
        updated = true;
    }

    // --- NEW: RED ED ---
    if (newState.herder.name === 'Ed' && newState.farm.kitColor === '#EF4444' && !newState.record.managerAwards['Red Ed']) {
        newState.record.managerAwards['Red Ed'] = 1;
        newState.news.unshift({ message: '🏆 Red Ed Award unlocked! A true crimson tactician.', type: 'good' });
        updated = true;
    }

    // --- NEW: LITTLE L ---
    if (newState.record.wins >= 50 && !newState.record.managerAwards['Little L']) {
        newState.record.managerAwards['Little L'] = 1;
        newState.news.unshift({ message: '🏆 Little L Award unlocked! You hit 50 career wins.', type: 'good' });
        updated = true;
    }

    // --- TOP O' THE WORLD: one per Goat World Cup won (also picks up wins from saves made before this award existed) ---
    const worldCupWins = (newState.trophyCabinet || []).filter(t => t.name === 'World Cup Winner').length;
    if (worldCupWins > (newState.record.managerAwards["Top O' The World"] || 0)) {
        if (!newState.record.managerAwards["Top O' The World"]) newState.news.unshift({ message: "🏆 Top O' The World Award unlocked! You won the Goat World Cup!", type: 'good' });
        newState.record.managerAwards["Top O' The World"] = worldCupWins;
        updated = true;
    }

    return updated ? newState : state;
};
export const isTeamNameTaken = (state, name) => {
    const n = name.trim().toLowerCase();
    return Object.values(state.leagueTables || {}).some(tbl => tbl.some(t => t.name.toLowerCase() === n && t.name !== state.farm.name));
};

// Gives every team in the league tables a unique name. Older versions could create two teams with the
// same name (or a rival with the player's club name), which could stop a season from ever finishing.
export const ensureUniqueTeamNames = (state) => {
    const playerLevel = String(state.farm.leagueLevel);
    const levels = [playerLevel, ...Object.keys(state.leagueTables).filter(l => l !== playerLevel)];
    const seen = new Set();
    const allNames = new Set(levels.flatMap(l => state.leagueTables[l].map(t => t.name)));
    const spare = rivalHerdNames.filter(n => !allNames.has(n) && n !== state.farm.name);
    let changed = false;
    let suffix = 2;
    const tables = { ...state.leagueTables };
    // The player's own row is the first team with the club's name in the player's league
    seen.add(state.farm.name);
    let playerRowFound = false;
    for (const level of levels) {
        tables[level] = tables[level].map(t => {
            if (t.name === state.farm.name && level === playerLevel && !playerRowFound) { playerRowFound = true; return t; }
            if (!seen.has(t.name)) { seen.add(t.name); return t; }
            let newName = spare.shift();
            while (!newName || seen.has(newName)) newName = `${t.name} ${toRoman(suffix++)}`;
            seen.add(newName);
            changed = true;
            return { ...t, name: newName };
        });
    }
    return changed ? { ...state, leagueTables: tables } : state;
};

export const applyTeamRename = (state, newName) => {
    if (!newName || newName.trim() === '' || state.farm.name === newName || isTeamNameTaken(state, newName)) return state;
    const oldName = state.farm.name;
    
    // Selectively deep clone the state to avoid breaking Dates
    let nextState = { 
        ...state, 
        farm: { ...state.farm, name: newName },
        news: [{ message: `📝 The club has officially been renamed to ${newName}!`, type: 'good' }, ...state.news],
        leagueTables: { ...state.leagueTables }
    };
    
    for (let level in nextState.leagueTables) {
        nextState.leagueTables[level] = nextState.leagueTables[level].map(t => {
            let updatedT = { ...t };
            if (updatedT.name === oldName) updatedT.name = newName;
            updatedT.opponentsPlayed = updatedT.opponentsPlayed.map(opp => opp === oldName ? newName : opp);
            return updatedT;
        });
    }
    
    if (state.nationalCup) {
        nextState.nationalCup = { ...state.nationalCup, bracket: state.nationalCup.bracket.map(match => match.map(team => team === oldName ? newName : team)) };
        if (nextState.nationalCup.nextOpponent === oldName) nextState.nationalCup.nextOpponent = newName;
    }
    
    if (state.championsBleat) {
        nextState.championsBleat = { ...state.championsBleat, bracket: state.championsBleat.bracket.map(match => match.map(team => team === oldName ? newName : team)) };
        if (nextState.championsBleat.nextOpponent === oldName) nextState.championsBleat.nextOpponent = newName;
    }

    return nextState;
};
export const isPrime = (num) => {
    if (num <= 1) return false;
    if (num <= 3) return true;
    if (num % 2 === 0 || num % 3 === 0) return false;
    for (let i = 5; i * i <= num; i += 6) {
        if (num % i === 0 || num % (i + 2) === 0) return false;
    }
    return true;
};