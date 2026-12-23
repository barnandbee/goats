// Starting a career and moving it on to the next season.
import { processEndOfSeason } from './engine';
import { beginSeason, newFinance, newScouting } from './transfers';
import { createGoat, createYouthIntake, getUniqueId, generateStat, recalculateValue } from './utils';
import { majorTournamentsPool, rivalHerdNames, europeanTeams } from './constants';
import { DIFFICULTIES, RULES_VERSION, startingQuality } from './rules';

export const createNewGame = (profile) => {
    let initialGoats = []; let money = profile.herd.startMoney;
    profile.herd.goatQualities.forEach(q => initialGoats.push(createGoat(q, profile.style.id)));
    initialGoats.push(...createYouthIntake(1));
    
    let herderName = profile.name; let kitCol = profile.kitColor; let fName = profile.herd.name; let tro = [];

    if (herderName.toLowerCase() === 'turnip scart') { kitCol = '#808080'; fName = 'Turnipville, Nebraska'; tro.push({ season: 1, name: 'Better Than A Carrot', icon: '🥕' }); }

    const difficulty = DIFFICULTIES[profile.difficulty] || DIFFICULTIES.steady;
    money = Math.round(money * difficulty.money);
    const startDate = new Date(Date.UTC(2027, 2, 1, 12, 0, 0));
    const pickedComps = [...majorTournamentsPool].sort(() => 0.5 - Math.random()).slice(0, 2).map(c => { const d = new Date(startDate); d.setUTCDate(d.getUTCDate() + generateStat(10, 50)); return { ...c, date: d.toISOString() }; });

    let allLeagueTables = {}; let rivalIndex = 0; let cupTeams = [];
    const rivalNamePool = rivalHerdNames.filter(n => n.toLowerCase() !== fName.toLowerCase());
    for (let level = 1; level <= 5; level++) {
        let teams = [];
        if (level === profile.herd.leagueLevel) teams.push({ id: getUniqueId(), name: fName, P:0, W:0, D:0, L:0, PF:0, PA:0, Pts:0, opponentsPlayed: [], quality: startingQuality(level) });
        while (teams.length < 8) { teams.push({ id: getUniqueId(), name: rivalNamePool[rivalIndex] || `Rival Herd ${rivalIndex + 1}`, P:0, W:0, D:0, L:0, PF:0, PA:0, Pts:0, opponentsPlayed: [], quality: startingQuality(level) }); rivalIndex++; }
        allLeagueTables[level] = teams;
        if (level <= 4) cupTeams = cupTeams.concat(teams.map(t => t.name));
    }

    cupTeams.sort(() => 0.5 - Math.random());
    const initialCupBracket = [];
    for(let i=0; i < cupTeams.length; i+=2) initialCupBracket.push([cupTeams[i], cupTeams[i+1]]);
    
    const isPlayerInCup = profile.herd.leagueLevel <= 4;
    const playerCupMatch = isPlayerInCup ? initialCupBracket.find(m => m.includes(fName)) : null;
    let cupNextOpp = null; let cupNextDate = null;
    if (isPlayerInCup && playerCupMatch) {
        cupNextOpp = playerCupMatch[0] === fName ? playerCupMatch[1] : playerCupMatch[0];
        const cDate = new Date(startDate); cDate.setUTCDate(cDate.getUTCDate() + (3 - cDate.getUTCDay()) % 7 + 7); 
        cupNextDate = cDate;
    }

    const initialState = { 
        rulesVersion: RULES_VERSION, difficulty: difficulty.id,
        needsFormationSelection: true, needsCaptainSelection: true, needsWorldCupSetup: false, seasonSummaryData: null, rivalOffer: null, sponsorshipOffer: null, activeSponsor: null,
        herder: { name: herderName, portrait: profile.portrait || 'goat', style: profile.style, stats: { level: 1, xp: 0, nextLevelXp: 100, tacticalNous: 5, motivation: 5, scouting: 5 } }, 
        farm: { name: fName, reputation: profile.herd.reputation, kitColor: kitCol, formation: null, captainId: null, inventory: { farmingTools: 0 }, buildings: { trainingPitch: 1, stadium: 1, shop: 1, kitStore: 1, medicalCentre: 1, youthAcademy: 1 }, leagueLevel: profile.herd.leagueLevel }, 
        following: { fans: profile.herd.startFans },
        goats: initialGoats, assistantHerders: [], marketGoats: [], scouting: newScouting(), finance: newFinance(1), money: money, date: startDate, competition: null, news: [{message: `Welcome to ${fName}! Get settled in.`, type: 'good'}], scheduledCompetitions: pickedComps, 
        league: { seasonNumber: 1, status: 'active', seasonDay: 0, offSeasonEndDate: null, qualifiedForChampionsBleat: false, goatsUsedThisSeason: [], hasRolledDiceThisSeason: false }, 
        leagueTables: allLeagueTables, 
        record: { wins: 0, losses: 0, draws: 0, totalMatches: 0, biggestWinMargin: 0, biggestLossMargin: 0, currentWinStreak: 0, longestWinStreak: 0, currentLossStreak: 0, longestLossStreak: 0, goatAppearances: {}, managerAwards: {}, turnipSquaredAchieved: false }, 
        trophyCabinet: tro, matchHistory: [], managerHistory: [], 
        championsBleat: {isQualified: false, isActive: false, currentRound: null, bracket: [], nextMatchDate: null, nextOpponent: null},
        nationalCup: { isActive: isPlayerInCup, currentRound: 'Round of 32', bracket: initialCupBracket, nextMatchDate: cupNextDate, nextOpponent: cupNextOpp },
        worldCup: { isActive: false, playerCountry: null, playerSquadIds: [], stage: 'group', currentRound: null, groups: null, bracket: null, nextMatchDate: null, nextOpponent: null }
    };
    return beginSeason(initialState);
};

// The manager's picture and the kit colour can be changed once this many seasons are finished.
// Careers from before pictures existed have no herder.portrait and may choose one straight away.
export const RESTYLE_SEASONS = 5;
export const canRestyle = (state) => state.league.seasonNumber > RESTYLE_SEASONS;
export const canPickPortrait = (state) => canRestyle(state) || !state.herder.portrait;
export const changePortrait = (state, portrait) => (canPickPortrait(state) ? { ...state, herder: { ...state.herder, portrait } } : state);
export const changeKit = (state, kitColor) => (canRestyle(state) && kitColor !== state.farm.kitColor ? { ...state, farm: { ...state.farm, kitColor }, news: [{ message: 'The club has a new kit colour. Last season\'s scarves are now cleaning cloths.', type: 'good' }, ...state.news] } : state);

// Names a captain for the season, with a small permanent boost.
export const appointCaptain = (prev, id) => {
    const target = prev.goats.find(g => g.id === id);
    if (!target) return prev;
    const attrs = Object.keys(target.attributes);
    const attr = attrs[Math.floor(Math.random() * attrs.length)];
    const captain = { ...target, attributes: { ...target.attributes, [attr]: target.attributes[attr] + 2 }, potential: { ...target.potential } };
    captain.potential[attr] = Math.max(captain.potential[attr], captain.attributes[attr]);
    captain.value = recalculateValue(captain);
    return {
        ...prev, needsCaptainSelection: false, farm: { ...prev.farm, captainId: id }, goats: prev.goats.map(g => g.id === id ? captain : g),
        news: [{ message: `${target.name} named Captain! +2 to ${attr}.`, type: 'good' }, ...prev.news]
    };
};

export const startNextSeason = (prev) => {
    const nextState = processEndOfSeason(prev);
    nextState.championsBleat = { ...nextState.championsBleat };
    const startDate = new Date(nextState.date);
    
    nextState.scheduledCompetitions = [...majorTournamentsPool].sort(() => 0.5 - Math.random()).slice(0, 2).map(c => { const d = new Date(startDate); d.setUTCDate(d.getUTCDate() + generateStat(10, 50)); return { ...c, date: d.toISOString() }; });

    if(nextState.league.qualifiedForChampionsBleat) {
        nextState.championsBleat.isQualified = true; nextState.championsBleat.isActive = true; nextState.championsBleat.currentRound = 'Last 16';
        const allTeams = [nextState.farm.name, ...[...europeanTeams].sort(() => 0.5 - Math.random()).slice(0, 15)];
        const bracket = []; for(let i = 0; i < allTeams.length; i+=2) bracket.push([allTeams[i], allTeams[i+1]]);
        nextState.championsBleat.bracket = bracket;
        const playerMatch = bracket.find(m => m.includes(nextState.farm.name));
        nextState.championsBleat.nextOpponent = playerMatch[0] === nextState.farm.name ? playerMatch[1] : playerMatch[0];
        const mDate = new Date(startDate); 
        mDate.setUTCDate(mDate.getUTCDate() + (9 - mDate.getUTCDay()) % 7 + 7);
        nextState.championsBleat.nextMatchDate = mDate;
        nextState.news.unshift({ message: `Qualified for Champions Bleat! Next vs ${nextState.championsBleat.nextOpponent}.`, type: 'good' });
    }
    nextState.league.qualifiedForChampionsBleat = false;
    
    // WORLD CUP TRIGGER (End of Season 4, 8, 12, etc.)
    if (nextState.league.seasonNumber % 4 === 1 && nextState.league.seasonNumber > 1) {
        nextState.needsWorldCupSetup = true;
    }
    return beginSeason(nextState);
};
