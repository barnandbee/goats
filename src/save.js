// Save / load for the game state, stored in the browser's localStorage.
//
// The whole gameState object is written as JSON. JSON turns Date objects into
// strings, so deserializeGame() turns them back into Dates and fills in any
// fields that older saves don't have. If you add a new Date field or a new
// top-level section to gameState, add it to deserializeGame() as well.

import { ensureIdCounterAbove, ensureUniqueTeamNames, upgradeGoat } from './utils';
import { RULES_VERSION, startingQuality } from './rules';
import { generateOpponentRoster } from './engine';
import { upgradeTransfers } from './transfers';

export const SAVE_KEY = 'GHM_SAVE';         // manual save (Save button)
export const AUTOSAVE_KEY = 'GHM_AUTOSAVE'; // written automatically as you play

const reviveDate = (value) => (value ? new Date(value) : value);

const highestNumericId = (node, max = 0) => {
    if (Array.isArray(node)) return node.reduce((m, item) => highestNumericId(item, m), max);
    if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
            if (key === 'id' && typeof value === 'number') max = Math.max(max, value);
            else if (value && typeof value === 'object') max = highestNumericId(value, max);
        }
    }
    return max;
};

// Careers from before the economy rework (rules version 1) move to the current rules. Squads, money and
// trophies are kept; goats are revalued and rival teams are set to the normal strength of their league.
const upgradeRules = (state) => {
    if ((state.rulesVersion || 1) >= RULES_VERSION) return state;
    const rest = { ...state };
    delete rest.difficultyMultiplier; // the old dashboard slider
    const offer = state.rivalOffer;
    return {
        ...rest, rulesVersion: RULES_VERSION, difficulty: 'steady',
        goats: (state.goats || []).map(upgradeGoat),
        marketGoats: null, // restocked by upgradeTransfers
        rivalOffer: offer ? { ...offer, goat: upgradeGoat(offer.goat), ...(offer.tradeGoat ? { tradeGoat: upgradeGoat(offer.tradeGoat) } : {}) } : offer,
        leagueTables: Object.fromEntries(Object.entries(state.leagueTables || {}).map(([level, teams]) => [level, teams.map(t => ({ ...t, quality: startingQuality(Number(level)) }))])),
        news: [{ message: '📋 Your career has moved to the new rules: goats are revalued, training and morale matter more, and potential has to be discovered.', type: 'good' }, ...(state.news || [])]
    };
};

export const deserializeGame = (raw) => {
    const l = JSON.parse(raw);
    if (!l || typeof l !== 'object' || !l.farm || !l.herder || !l.league) throw new Error('Save data is incomplete');

    l.date = new Date(l.date);
    if (isNaN(l.date.getTime())) throw new Error('Save data has an invalid date');
    l.league.offSeasonEndDate = reviveDate(l.league.offSeasonEndDate);

    // Missing sections from saves made before these features existed
    if (!l.nationalCup) l.nationalCup = { isActive: false, currentRound: null, bracket: [], nextMatchDate: null, nextOpponent: null };
    if (!l.championsBleat) l.championsBleat = { isQualified: false, isActive: false, currentRound: null, bracket: [], nextMatchDate: null, nextOpponent: null };
    if (!l.worldCup) l.worldCup = { isActive: false, playerCountry: null, playerSquadIds: [], stage: 'group', currentRound: null, groups: null, bracket: null, nextMatchDate: null, nextOpponent: null };
    if (!l.assistantHerders) l.assistantHerders = [];
    if (!l.farm.inventory) l.farm.inventory = { farmingTools: 0 };
    if (l.league.hasRolledDiceThisSeason === undefined) l.league.hasRolledDiceThisSeason = false;

    l.nationalCup.nextMatchDate = reviveDate(l.nationalCup.nextMatchDate);
    l.worldCup.nextMatchDate = reviveDate(l.worldCup.nextMatchDate);
    l.championsBleat.nextMatchDate = reviveDate(l.championsBleat.nextMatchDate);

    // A waiting match needs an opposing line-up
    const match = l.competition?.details;
    if (match && !match.opponentRoster) match.opponentRoster = generateOpponentRoster(match.opponentQuality || 50, match.requiredGoats || 3, l.goats);

    // Older versions scheduled Champions Bleat matches on Wednesdays (clashing with the cup).
    // Move them to the Tuesday before, but only if that Tuesday hasn't already passed,
    // otherwise advancing the day would skip the match.
    const bleatDate = l.championsBleat.nextMatchDate;
    if (bleatDate && bleatDate.getUTCDay() === 3) {
        const tuesday = new Date(bleatDate); tuesday.setUTCDate(tuesday.getUTCDate() - 1);
        if (tuesday.getTime() > l.date.getTime()) l.championsBleat.nextMatchDate = tuesday;
    }

    // New ids must not collide with ids already in the save
    ensureIdCounterAbove(highestNumericId(l));

    const upgraded = upgradeRules(l);
    return upgraded.leagueTables ? upgradeTransfers(ensureUniqueTeamNames(upgraded)) : upgraded;
};

export const writeSave = (gameState, key = SAVE_KEY) => {
    try {
        localStorage.setItem(key, JSON.stringify(gameState));
        return { ok: true };
    } catch (error) {
        console.error('Save failed', error);
        return { ok: false, error };
    }
};

// Returns { state } on success, { missing: true } if there is no save, or { error } if it can't be read.
export const readSave = (key = SAVE_KEY) => {
    let raw;
    try { raw = localStorage.getItem(key); } catch (error) { return { error }; }
    if (!raw) return { missing: true };
    try { return { state: deserializeGame(raw) }; } catch (error) { console.error('Load failed', error); return { error }; }
};

// Small description of the saved game for the start screen, or null if there isn't a usable one.
export const getSaveSummary = (key = SAVE_KEY) => {
    const { state } = readSave(key);
    if (!state) return null;
    return { farmName: state.farm.name, herderName: state.herder.name, portrait: state.herder.portrait, kitColor: state.farm.kitColor, season: state.league.seasonNumber, date: state.date };
};
