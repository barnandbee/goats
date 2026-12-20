// Save / load for the game state, stored in the browser's localStorage.
//
// The whole gameState object is written as JSON. JSON turns Date objects into
// strings, so deserializeGame() turns them back into Dates and fills in any
// fields that older saves don't have. If you add a new Date field or a new
// top-level section to gameState, add it to deserializeGame() as well.

import { ensureIdCounterAbove, ensureUniqueTeamNames } from './utils';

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

    return l.leagueTables ? ensureUniqueTeamNames(l) : l;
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
    return { farmName: state.farm.name, herderName: state.herder.name, season: state.league.seasonNumber, date: state.date };
};
