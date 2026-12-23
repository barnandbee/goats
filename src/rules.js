// The numbers behind the game: difficulty, goat values, training and match performance.
// Everything here is a pure function or a table, so scripts/simulate-careers.mjs can test the balance.

export const RULES_VERSION = 2;

export const MATCH_STATS = ['AGI', 'STA', 'STR', 'SPD', 'FOR', 'SEL', 'BRV', 'DIS', 'INT'];
export const PRODUCTION_STATS = ['DIG', 'MYL', 'MQL', 'WQL'];

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const average = (nums) => nums.reduce((a, b) => a + b, 0) / nums.length;

// ---------- Difficulty (chosen at career start) ----------
// growth: training speed. money: starting budget, shop and kit income. wages: what goats ask for. rival: opponents' match score.
export const DIFFICULTIES = {
    brisk: { id: 'brisk', name: 'Brisk', desc: 'Promotion is possible most seasons if you play well.', growth: 1.35, money: 1.5, wages: 0.85, rival: 0.93 },
    steady: { id: 'steady', name: 'Steady', desc: 'A well-run club takes about 2-3 seasons per league.', growth: 1, money: 1, wages: 1, rival: 1 },
    long: { id: 'long', name: 'Long Haul', desc: 'About 4-5 seasons per league. The top flight is a real achievement.', growth: 0.55, money: 0.45, wages: 0.9, rival: 1.04 }
};
export const getDifficulty = (state) => DIFFICULTIES[state?.difficulty] || DIFFICULTIES.steady;

// ---------- Leagues ----------
// Team quality runs 0-100; a team's goats average quality * QUALITY_TO_STAT in each stat (stats run 1-50).
export const QUALITY_TO_STAT = 0.475;
export const LEAGUE_QUALITY = { 1: 94, 2: 72, 3: 54, 4: 36, 5: 18 };
export const LEAGUE_SPREAD = 8;
// Scale for one-off windfalls (takeovers, viral fans, exhibitions), so they suit the size of the club.
export const LEAGUE_CASH = { 1: 150000, 2: 60000, 3: 25000, 4: 10000, 5: 4000 };
export const LEAGUE_FAN_BOOST = { 1: 2000, 2: 1000, 3: 500, 4: 200, 5: 75 };
export const leagueStat = (level) => LEAGUE_QUALITY[level] * QUALITY_TO_STAT;

// Rivals drift back towards their league's normal strength each season, so no league fills up with giants.
export const nextSeasonQuality = (quality, level) =>
    Math.round(clamp((quality + LEAGUE_QUALITY[level]) / 2 + (Math.random() * 2 - 1) * LEAGUE_SPREAD, LEAGUE_QUALITY[level] - LEAGUE_SPREAD, Math.min(100, LEAGUE_QUALITY[level] + LEAGUE_SPREAD)));
export const startingQuality = (level) => Math.min(100, Math.round(LEAGUE_QUALITY[level] + (Math.random() * 2 - 1) * LEAGUE_SPREAD));

// ---------- Ability, potential and value ----------
export const QUALITY_TIERS = [
    ['world class', 45], ['elite', 40], ['excellent', 35], ['very good', 30], ['good', 25],
    ['decent', 20], ['average', 15], ['okay', 10], ['poor', 5], ['very poor', 0]
];
export const tierName = (stat) => QUALITY_TIERS.find(([, min]) => stat >= min)?.[0] || 'very poor';
export const getAbility = (goat) => average(MATCH_STATS.map(k => goat.attributes[k]));
export const getTruePotential = (goat) => average(MATCH_STATS.map(k => Math.max(goat.potential[k], goat.attributes[k])));

// You never see true potential directly, only a range. It narrows as the goat plays and your scouts watch it.
export const FULL_KNOWLEDGE = 12;
export const getPotentialRange = (goat) => {
    const ability = getAbility(goat);
    const truth = getTruePotential(goat);
    const width = clamp(FULL_KNOWLEDGE - (goat.scoutKnowledge ?? FULL_KNOWLEDGE), 0, FULL_KNOWLEDGE);
    const centre = truth + (goat.potentialBias || 0) * width; // bias is within +-0.8, so the truth is always inside
    return { low: clamp(centre - width, ability, 50), high: clamp(centre + width, ability, 50) };
};
export const describePotential = (goat) => {
    const { low, high } = getPotentialRange(goat);
    const a = tierName(low); const b = tierName(high);
    return a === b ? a : `${a} to ${b}`;
};

// A youngster only counts as a wonder kid once you know enough to be sure.
export const isWonderKid = (goat) => !!goat.youth && getAbility(goat) < 40 && getPotentialRange(goat).low >= 40;

// Price follows what a goat can do today and roughly quadruples per league. Potential adds a modest premium
// based on what you can see, so a value never gives away hidden potential.
export const abilityPrice = (stat) => 1500 * Math.exp(0.135 * stat);
export const goatValue = (goat) => {
    const ability = getAbility(goat);
    const { low, high } = getPotentialRange(goat);
    const promise = goat.age <= goat.peakAge ? 1 + Math.max(0, (low + high) / 2 - ability) * 0.03 : 1;
    const production = average(PRODUCTION_STATS.map(k => goat.attributes[k])) * 60;
    const age = goat.age > 8 ? 0.45 : goat.age > 6 ? 0.7 : goat.age > 5 ? 0.85 : 1;
    const mood = 0.85 + 0.1 * (goat.condition / 100) + 0.05 * (goat.morale / 100);
    return Math.max(100, Math.round((abilityPrice(ability) * promise + production) * age * mood));
};
export const QUICK_SALE_RATE = 0.6;
export const quickSalePrice = (goat) => Math.round(goat.value * QUICK_SALE_RATE);

// ---------- Training ----------
export const INTENSITIES = {
    light: { id: 'light', name: 'Light', growth: 0.5, condition: 3, injury: 0 },
    normal: { id: 'normal', name: 'Normal', growth: 0.9, condition: 1, injury: 0 },
    intense: { id: 'intense', name: 'Intense', growth: 1.6, condition: -3, injury: 0.006 }
};
export const GROWTH_PER_DAY = 1.0; // stat points a day for a young goat far from its potential
export const EXHAUSTED_BELOW = 40;
export const RECOVERED_AT = 80;

const ageGrowth = (goat) => goat.age > goat.peakAge ? 0.25 : goat.age <= 3 ? 1.4 : goat.age <= 5 ? 1 : 0.7;

// Chance (0-1) that each trained stat goes up by one today
export const growthChance = (goat, attr, regime, { pitchLevel = 1, coaches = 0, styleId = null, growth = 1 } = {}) => {
    const gap = goat.potential[attr] - goat.attributes[attr];
    if (gap <= 0 || !regime?.affected?.length) return 0;
    let rate = GROWTH_PER_DAY * (regime.efficiency || 1) / regime.affected.length;
    rate *= INTENSITIES[goat.trainingIntensity || 'normal'].growth * ageGrowth(goat) * growth;
    rate *= 1 + 0.06 * (pitchLevel - 1);
    rate *= 1 + Math.min(0.3, 0.03 * coaches);
    rate *= 1 + 0.35 * (goat.trainingBonus || 0); // match sharpness: goats that play develop faster
    if (styleId === 'A' && attr === 'DIS') rate *= 1.1;
    if (styleId === 'B' && (attr === 'STA' || attr === 'FOR')) rate *= 1.1;
    return Math.min(0.95, rate * clamp(gap / 12, 0.2, 1));
};

// ---------- Match performance ----------
// stats: multipliers on the goat's own stats. team: added to every team-mate's performance.
export const TRAIT_EFFECTS = {
    'Pathfinder': { text: '+8% SPD and INT in matches', stats: { SPD: 0.08, INT: 0.08 } },
    'Loyal': { text: 'Morale falls half as fast', morale: 0.5 },
    'Calm Demeanor': { text: '+8% BRV and DIS in matches', stats: { BRV: 0.08, DIS: 0.08 } },
    'Herd Leader': { text: 'Team-mates perform 3% better', team: 0.03 },
    'Pro-Social': { text: 'Team-mates perform 1.5% better', team: 0.015 },
    'Wanderer': { text: '-8% INT in matches', stats: { INT: -0.08 } },
    'Stubborn': { text: '-10% DIS in matches', stats: { DIS: -0.1 } },
    'Skittish': { text: '-10% BRV in matches', stats: { BRV: -0.1 } },
    'Fence Tester': { text: '-8% DIS but +5% AGI in matches', stats: { DIS: -0.08, AGI: 0.05 } },
    'Aggressive': { text: '+8% STR, but team-mates perform 2% worse', stats: { STR: 0.08 }, team: -0.02 },
    'Picky Eater': { text: '-10% FOR in matches', stats: { FOR: -0.1 } }
};
const traitsOf = (goat) => (goat.traits || []).map(t => TRAIT_EFFECTS[t.name]).filter(Boolean);

export const CAPTAIN_BONUS = 0.03;
export const conditionFactor = (goat) => 0.75 + 0.25 * clamp(goat.condition ?? 90, 0, 100) / 100;
export const moraleFactor = (goat) => 0.9 + 0.13 * clamp(goat.morale ?? 75, 0, 100) / 100;
export const motivationBonus = (motivation = 5) => clamp((motivation - 5) * 0.004, 0, 0.06);

// One goat's contribution to the score, before luck and team effects
export const goatPower = (goat, keyAttributes, bonuses = []) => {
    const traits = traitsOf(goat);
    const raw = keyAttributes.reduce((sum, attr) => {
        let val = attr === 'condition' ? (goat.condition ?? 90) / 2 : (goat.attributes[attr] ?? 10);
        if (bonuses.includes(attr)) val *= 1.2;
        val *= 1 + traits.reduce((t, e) => t + (e.stats?.[attr] || 0), 0);
        return sum + val;
    }, 0);
    return raw * conditionFactor(goat) * moraleFactor(goat);
};

// lineup: [{ goat, bonuses }]. Returns each goat's score before luck.
export const lineupPowers = (lineup, keyAttributes, { captainId = null, motivation = 5 } = {}) => {
    const captain = lineup.some(({ goat }) => captainId && goat.id === captainId) ? CAPTAIN_BONUS : 0;
    return lineup.map(({ goat, bonuses }) => {
        const mates = lineup.filter(o => o.goat !== goat).flatMap(o => traitsOf(o.goat)).reduce((t, e) => t + (e.team || 0), 0);
        return goatPower(goat, keyAttributes, bonuses) * (1 + captain + mates + motivationBonus(motivation));
    });
};

export const matchFatigue = (goat) => Math.round(20 - Math.min(50, goat.attributes.STA) * 0.18); // 11 (fit) to 20
export const moraleChange = (goat, amount, motivation = 5) => {
    const soft = traitsOf(goat).some(e => e.morale) ? 0.5 : 1;
    const change = amount > 0 ? amount + Math.max(0, motivation - 5) * 0.5 : amount * soft;
    return clamp(Math.round(goat.morale + change), 0, 100);
};

// ---------- Money ----------
// Past a crowd that is normal for the league, extra fans spend less and less, so a big club's income can't run away.
export const NORMAL_CROWD = { 1: 24000, 2: 10000, 3: 4000, 4: 1200, 5: 300 };
export const payingFans = (fans, level) => { const usual = NORMAL_CROWD[level]; return fans <= usual ? fans : usual * Math.sqrt(fans / usual); };
export const shopIncomePerFan = (level) => 3 + 2 * level;
export const kitIncomePerFan = (level, wql) => (wql / 50) * (4 + 4 * level);
// Wages are paid every Monday and follow what a goat can do today. wageFactor: extra promised to a star who had to be talked into joining.
export const wageOf = (goat, difficulty = DIFFICULTIES.steady) => Math.max(10, Math.round(25 * Math.exp(0.15 * getAbility(goat)) * (goat.wageFactor || 1) * difficulty.wages / 10) * 10);
export const WEEKS_PER_SEASON = 7; // shop and kit income for a season is paid out in this many weekly parts
export const DEBT_WEEKS = 3; // Mondays in debt before the board sells a goat
export const buildingCost = (baseCost, level) => Math.round(baseCost * Math.pow(1.5, level - 1) / 500) * 500;

// Luck is a share of the score, so upsets happen at every level. Results cluster around zero.
export const matchLuck = (power) => (Math.random() + Math.random() - 1) * (6 + 0.13 * power);
export const nousBonus = (nous = 5) => clamp((nous - 5) * 0.005, 0, 0.08);
// Score for a match between two computer teams
export const rivalScore = (quality) => { const p = quality * QUALITY_TO_STAT * 9; return Math.max(1, Math.round(p + matchLuck(p))); };

export const MATCH_PRIZE = {
    league: (level) => Math.round(LEAGUE_CASH[level] * 0.35),
    cup: (level) => Math.round(LEAGUE_CASH[level] * 0.6),
    bleat: () => 120000,
    worldCup: (level) => LEAGUE_CASH[level]
};

// ---------- Transfers ----------
const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
// Sellers. floor: the least they would take, which you never see. ask: what they say they want. Both are shares of the goat's value.
export const SELLERS = {
    keen: { hint: 'Needs the money', floor: [0.78, 0.9], ask: [1.02, 1.12], patience: 3 },
    fair: { hint: 'Open to a fair price', floor: [0.9, 1], ask: [1.1, 1.22], patience: 3 },
    proud: { hint: 'Would rather keep this goat', floor: [1, 1.12], ask: [1.25, 1.45], patience: 2 },
    unaware: { hint: 'Has no idea what this goat is worth', floor: [0.7, 0.85], ask: [0.9, 1.05], patience: 3 }
};
export const STAR_PREMIUM = 1.9; // bigger clubs charge smaller ones extra
export const DEADLINE_DISCOUNT = 0.9;
// Buyers. open: their first bid. max: the most they would pay, which you never see.
export const BUYERS = { listed: { open: [0.7, 0.9], max: [0.85, 1.12] }, unlisted: { open: [1, 1.25], max: [1.15, 1.5] } };
export const niceStep = (n) => (n < 2000 ? 50 : n < 20000 ? 100 : n < 200000 ? 1000 : 5000);
export const nicePrice = (n) => { const step = niceStep(n); return Math.max(step, Math.round(n / step) * step); };
export const sellerTerms = (mood, value, premium = 1) => ({ ask: nicePrice(value * premium * between(SELLERS[mood].ask)), floor: value * premium * between(SELLERS[mood].floor), patience: SELLERS[mood].patience });
export const buyerTerms = (kind, value) => { const price = nicePrice(value * between(BUYERS[kind].open)); return { price, max: Math.max(price, value * between(BUYERS[kind].max)), patience: 2 + (Math.random() < 0.5 ? 1 : 0) }; };

// How far above your club a goat can be and still join: happily, or for higher wages
export const WILLING_GAP = 6;
export const PERSUADED_GAP = 10;
export const STAR_WAGES = 1.5;
export const clubPull = (level, trophies = 0) => leagueStat(level) + Math.min(3, trophies * 0.5);

// Scouting trips. cost: share of the league's usual windfall. Goats they find are known only to you.
export const TRIPS = [
    { id: 'farms', name: 'Nearby farms', days: 4, cost: 0.1, finds: 2, desc: 'Ordinary goats from owners who undersell them' },
    { id: 'villages', name: 'Mountain villages', days: 9, cost: 0.2, finds: 2, desc: 'Youngsters with room to grow' },
    { id: 'overseas', name: 'Overseas', days: 14, cost: 0.4, finds: 2, desc: 'Goats a cut above your league' }
];
export const tripCost = (trip, level) => nicePrice(LEAGUE_CASH[level] * trip.cost);
