// Transfers and money: the two windows, the market, haggling, scouting trips, wages and debt.
// Functions take the game state and return a new one. The numbers are in rules.js.
import { getUniqueId, generateStat, createGoatAt, recalculateValue, resolveGoatName, getHerdAverages } from './utils';
import {
    FULL_KNOWLEDGE, MATCH_STATS, PRODUCTION_STATS, STAR_PREMIUM, DEADLINE_DISCOUNT, WILLING_GAP, PERSUADED_GAP, STAR_WAGES, TRIPS, WEEKS_PER_SEASON, DEBT_WEEKS,
    leagueStat, getAbility, getDifficulty, wageOf, payingFans, shopIncomePerFan, kitIncomePerFan, sellerTerms, buyerTerms, nicePrice, clubPull, tripCost, quickSalePrice, tierName
} from './rules';
import { europeanTeams, leagueStructure, rivalHerdNames } from './constants';
import { money, plural, shortDate } from './format';

const DAY = 864e5;
export const dayOf = (d) => { const x = new Date(d); return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()); };
export const daysBetween = (from, to) => Math.round((dayOf(to) - dayOf(from)) / DAY);
export const nextSaturday = (date) => { const d = new Date(date); d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7)); return d; };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const noon = (day) => new Date(day + DAY / 2);

// Gives an award the first time it is earned
const award = (state, name, why) => (state.record.managerAwards?.[name] ? state : {
    ...state, record: { ...state.record, managerAwards: { ...(state.record.managerAwards || {}), [name]: 1 } },
    news: [{ message: `🏆 ${name} Award unlocked! ${why}`, type: 'good' }, ...state.news]
});

// ---------- Windows ----------
// Worked out from the league calendar, so nothing is stored. The first window runs until the day before matchday 2,
// the second from the day after matchday 3 until the day before matchday 5.
export const getWindow = (state) => {
    const shut = (opens = null) => ({ open: false, id: null, opens, closes: null, daysLeft: 0, lastDay: false });
    const played = state.leagueTables[state.farm.leagueLevel]?.find(t => t.name === state.farm.name)?.P ?? 7;
    if (state.seasonSummaryData || state.league.status !== 'active' || played >= 7) return shut();
    const today = dayOf(state.date);
    const matchToday = state.competition?.id === 'league' && state.competition.stage !== 'result';
    const next = matchToday ? today : dayOf(nextSaturday(state.date));
    const matchday = (n) => next + 7 * DAY * (n - played - 1);
    const windows = [{ id: 'opening', opens: -Infinity, closes: matchday(2) - DAY }, { id: 'midseason', opens: matchday(3) + DAY, closes: matchday(5) - DAY }];
    const now = windows.find(w => today >= w.opens && today <= w.closes);
    if (now) return { open: true, id: now.id, opens: null, closes: noon(now.closes), daysLeft: Math.round((now.closes - today) / DAY), lastDay: today === now.closes };
    const later = windows.find(w => w.opens > today);
    return shut(later ? noon(later.opens) : null);
};

// Buyers want to see a goat play for you before they bid, so a new signing can't be sold on in the same window
const windowKey = (state) => `${state.league.seasonNumber}-${getWindow(state).id}`;
export const isNewSigning = (state, goat) => !!goat.arrived && goat.arrived === windowKey(state);

// ---------- Money ----------
const NO_MOVEMENT = { shop: 0, kits: 0, prizes: 0, sponsors: 0, wages: 0, bought: 0, sold: 0, scouts: 0, buildings: 0 };
export const newFinance = (startSeason) => ({ startSeason, debtWeeks: 0, season: { ...NO_MOVEMENT } });
// Careers saved before wages existed carry on as they were until their next season
export const hasWages = (state) => state.league.seasonNumber >= (state.finance?.startSeason ?? Infinity);
// Notes where money came from or went, for the club accounts
export const book = (finance, entry, amount) => ({ ...finance, season: { ...finance.season, [entry]: (finance.season[entry] || 0) + Math.abs(Math.round(amount)) } });
export const wageBill = (state) => state.goats.reduce((t, g) => t + wageOf(g, getDifficulty(state)), 0);
export const seasonSales = (state, goats = state.goats, fans = state.following.fans) => {
    const { shop, kitStore } = state.farm.buildings; const scale = getDifficulty(state).money; const buyers = payingFans(fans, state.farm.leagueLevel);
    return { shop: Math.round(buyers * shopIncomePerFan(shop || 1) * scale), kits: Math.round(buyers * kitIncomePerFan(kitStore || 1, getHerdAverages(goats).WQL) * scale) };
};
export const weeklySales = (state) => { const s = seasonSales(state); return { shop: Math.round(s.shop / WEEKS_PER_SEASON), kits: Math.round(s.kits / WEEKS_PER_SEASON) }; };

const payday = (state) => {
    if (!hasWages(state)) return state;
    const { shop, kits } = weeklySales(state); const wages = wageBill(state); const balance = state.money + shop + kits - wages;
    const finance = { ...book(book(book(state.finance, 'shop', shop), 'kits', kits), 'wages', wages), debtWeeks: balance < 0 ? (state.finance.debtWeeks || 0) + 1 : 0 };
    const next = { ...state, money: balance, finance };
    if (balance >= 0) return next;
    if (finance.debtWeeks < DEBT_WEEKS) {
        const left = DEBT_WEEKS - finance.debtWeeks;
        return { ...next, news: [{ message: `💸 The club is ${money(-balance)} in debt. The board will sell a goat ${left === 1 ? 'next Monday' : `in ${left} weeks`} unless you clear it.`, type: 'bad' }, ...state.news] };
    }
    return boardSale(next);
};

// The board raises the money itself: the least valuable goat that covers the debt, or a building if the herd is too small
const boardSale = (state) => {
    const debt = -state.money; const finance = { ...state.finance, debtWeeks: 0 };
    if (state.goats.length > 4) {
        const price = (g) => nicePrice(g.value * 0.9); const byValue = [...state.goats].sort((a, b) => a.value - b.value);
        const goat = byValue.find(g => price(g) >= debt) || byValue[byValue.length - 1];
        return { ...state, finance, rivalOffer: { type: 'forced', debt: true, goat, price: price(goat), rivalName: pick(rivalClubs(state)) } };
    }
    const [id, level] = Object.entries(state.farm.buildings).sort((a, b) => b[1] - a[1])[0];
    const buildings = { ...state.farm.buildings, [id]: Math.max(1, level - 1) };
    return { ...state, money: 0, finance, farm: { ...state.farm, buildings }, news: [{ message: `🚜 The board cleared the debt by selling the good tractor${level > 1 ? ' and part of a building' : ''}. They would rather not talk about it.`, type: 'bad' }, ...state.news] };
};

// ---------- The market ----------
const clubsAt = (state, level) => (state.leagueTables[level] || []).map(t => t.name).filter(n => n !== state.farm.name);
const rivalClubs = (state) => { const names = clubsAt(state, state.farm.leagueLevel); return names.length ? names : rivalHerdNames; };
const knowMore = (goat, extra) => { goat.scoutKnowledge = Math.min(FULL_KNOWLEDGE, goat.scoutKnowledge + extra); goat.value = recalculateValue(goat); return goat; };
const eyeBonus = (state) => Math.max(0, (state.herder.stats?.scouting || 5) - 5) * 0.3;
const listing = (goat, kind, club, mood) => ({ ...goat, listing: { kind, club, mood, ...sellerTerms(mood, goat.value, kind === 'star' ? STAR_PREMIUM : 1), said: null, off: false } });

const saleGoat = (state) => {
    const level = state.farm.leagueLevel; const goat = knowMore(createGoatAt(leagueStat(level) + Math.random() * 11 - 7), eyeBonus(state));
    const roll = Math.random();
    return listing(goat, 'sale', pick(rivalClubs(state)), roll < 0.35 ? 'keen' : roll < 0.8 ? 'fair' : 'proud');
};
// Better than your league, from clubs above you. Some will not want to come.
const starGoat = (state) => {
    const level = state.farm.leagueLevel; const goat = knowMore(createGoatAt(Math.min(47.5, leagueStat(level) + 4 + Math.random() * 9)), eyeBonus(state));
    return listing(goat, 'star', pick(level === 1 ? europeanTeams : clubsAt(state, level - 1)), Math.random() < 0.5 ? 'fair' : 'proud');
};
// Free, and worth it. Only for a club that is short of goats.
const strayGoat = (state) => { const goat = createGoatAt(leagueStat(state.farm.leagueLevel) * 0.55); return { ...goat, listing: { kind: 'stray', club: null, mood: null, ask: 0, floor: 0, patience: 1, said: null, off: false } }; };
const SHORT_HERD = 4;
const withStrays = (state, market) => (state.goats.length >= SHORT_HERD ? market.filter(g => g.listing.kind !== 'stray') : market.some(g => g.listing.kind === 'stray') ? market : [...Array.from({ length: 3 }, () => strayGoat(state)), ...market]);

export const stockMarket = (state) => withStrays(state, [...Array.from({ length: 9 }, () => saleGoat(state)), ...Array.from({ length: 4 }, () => starGoat(state))]);

// Would this goat play for you? A goat far above your club won't, and one a little above wants extra wages.
export const getInterest = (state, goat) => {
    if (['stray', 'scout'].includes(goat.listing?.kind)) return { status: 'willing', wageFactor: 1 };
    const gap = getAbility(goat) - clubPull(state.farm.leagueLevel, state.trophyCabinet.length);
    return gap <= WILLING_GAP ? { status: 'willing', wageFactor: 1 } : gap <= PERSUADED_GAP ? { status: 'persuade', wageFactor: STAR_WAGES } : { status: 'refuses', wageFactor: 1 };
};
export const asked = (state, goat) => wageOf({ ...goat, wageFactor: getInterest(state, goat).wageFactor }, getDifficulty(state));
export const findListing = (state, id) => [...(state.marketGoats || []), ...(state.scouting?.finds || [])].find(g => g.id === id);

const changeListing = (state, id, change) => {
    const update = (list) => (list || []).flatMap(g => (g.id !== id ? [g] : change ? [{ ...g, listing: { ...g.listing, ...change } }] : []));
    return { ...state, marketGoats: update(state.marketGoats), scouting: { ...state.scouting, finds: update(state.scouting?.finds) } };
};

const sign = (state, listed, price) => {
    const { listing: terms, ...goat } = listed; const { wageFactor } = getInterest(state, listed);
    const signed = { ...goat, value: recalculateValue(goat), name: resolveGoatName(goat.name, state.goats), id: getUniqueId(), arrived: windowKey(state), ...(wageFactor > 1 ? { wageFactor } : {}) };
    const record = { ...state.record, managerAwards: { ...(state.record.managerAwards || {}) } }; const news = [...state.news];
    news.unshift({ message: terms.kind === 'stray' ? `🐐 ${signed.name} wandered in and has been given a bucket.` : `✍️ ${signed.name} joins from ${terms.club} for ${money(price)}.`, type: 'good' });
    if (!record.managerAwards['You Have Bought Yourself A Goat'] && price > 0) { record.managerAwards['You Have Bought Yourself A Goat'] = 1; news.unshift({ message: "🏆 'You Have Bought Yourself A Goat' Award unlocked! Welcome to the market.", type: 'good' }); }
    const fans = state.following.fans + (price > 10000 ? generateStat(50, 150) : 0);
    return { ...changeListing(state, listed.id, null), money: state.money - price, finance: book(state.finance, 'bought', price), goats: [...state.goats, signed], following: { ...state.following, fans }, record, news };
};

const SAID = {
    insult: ['I have been offered more for the bucket.', 'Is that a bid or a parking fee?', 'My accountant has had to sit down.', 'We will pretend you did not say that. Once.'],
    counter: ['Closer. We could live with {ask}.', 'You are warm. {ask} and we both sleep tonight.', 'The goat heard that. Make it {ask}.', '{ask}, and we throw in the hay.', 'I can come down to {ask}. My wife cannot.'],
    final: ['{ask}. That is the last number I know.', 'Final price, {ask}. The gate is closing.', '{ask}, or I am walking this goat home.'],
    off: ['We are done here. Mind the gate.', 'The goat stays. You may keep the biscuit.', 'Good day to you. And to your bucket.'],
    buyerCounter: ['{ask}. We are selling a shed to do this.', 'We can stretch to {ask}.', '{ask}, and we collect.'],
    buyerFinal: ['{ask}. There is no more down the sofa.', '{ask} is everything we have.'],
    buyerOff: ['Too rich for us. We will buy a sheep.', 'We are out. Lovely goat, though.']
};
const say = (kind, ask) => pick(SAID[kind]).replace('{ask}', money(ask));

// Bids for a goat. Returns { state, result }: 'signed', 'countered', 'off', or 'refused' when no bid can be made.
export const placeBid = (state, id, amount) => {
    const goat = findListing(state, id); const terms = goat?.listing;
    if (!terms || terms.off || amount > state.money || amount < 0 || getInterest(state, goat).status === 'refuses' || (terms.kind !== 'stray' && !getWindow(state).open)) return { state, result: 'refused' };
    const bid = Math.min(amount, terms.ask);
    const first = terms.first ?? terms.ask; // what they wanted before any haggling
    if (bid >= terms.ask || bid >= terms.floor) {
        let next = sign(state, goat, bid);
        if (bid < first) next = award(next, 'Wheely Negative', `You saved ${money(first - bid)} on ${goat.name}.`);
        if (terms.kind === 'scout') next = award(next, 'Plucked from Obscurity?', `Nobody else had heard of ${goat.name}.`);
        return { state: next, result: 'signed', price: bid };
    }
    const insulting = bid < terms.floor * 0.75; const patience = terms.patience - (insulting ? 2 : 1);
    if (patience <= 0) return { state: changeListing(state, id, { patience: 0, off: true, said: say('off') }), result: 'off' };
    const ask = insulting ? terms.ask : Math.max(nicePrice(terms.floor), nicePrice(terms.ask - (terms.ask - terms.floor) * 0.5));
    return { state: changeListing(state, id, { patience, ask, first, lastBid: bid, said: patience === 1 ? say('final', ask) : insulting ? say('insult') : say('counter', ask) }), result: 'countered' };
};

// ---------- Selling ----------
export const setForSale = (state, id, forSale) => ({ ...state, goats: state.goats.map(g => (g.id === id ? { ...g, forSale } : g)) });
const release = (state, goat, price) => ({ ...state, money: state.money + price, finance: book(state.finance, 'sold', price), goats: state.goats.filter(g => g.id !== goat.id) });
export const quickSell = (state, id) => { const goat = state.goats.find(g => g.id === id); return goat && getWindow(state).open ? release(state, goat, quickSalePrice(goat)) : state; };

const makeBid = (state, goat, kind) => ({ type: 'cash', goat, rivalName: pick(rivalClubs(state)), ...buyerTerms(kind, goat.value), said: null });
export const acceptOffer = (state) => {
    const offer = state.rivalOffer; const goat = offer && state.goats.find(g => g.id === offer.goat.id);
    if (!goat) return { ...state, rivalOffer: null };
    if (offer.type !== 'trade') {
        const sold = { ...release(state, goat, offer.price), rivalOffer: null };
        return offer.price > (offer.first ?? offer.price) ? award(sold, 'Wheely Dealy', `You talked ${offer.rivalName} up by ${money(offer.price - offer.first)}.`) : sold;
    }
    const goats = state.goats.filter(g => g.id !== goat.id);
    return { ...state, goats: [...goats, { ...offer.tradeGoat, name: resolveGoatName(offer.tradeGoat.name, goats), id: getUniqueId() }], rivalOffer: null };
};
// A goat that was not for sale is unsettled when you turn a bid down
export const declineOffer = (state) => ({ ...state, rivalOffer: null, goats: state.goats.map(g => (g.id === state.rivalOffer?.goat.id && !g.forSale ? { ...g, morale: Math.max(0, g.morale - 8) } : g)) });
// Asks a buyer for more. Returns { state, result }: 'sold', 'countered' or 'off'.
export const askForMore = (state, amount) => {
    const offer = { ...state.rivalOffer, first: state.rivalOffer.first ?? state.rivalOffer.price }; const max = offer.max ?? offer.price * 1.1; const patience = (offer.patience ?? 2) - (amount > max * 1.35 ? 2 : 1);
    if (amount <= max) return { state: acceptOffer({ ...state, rivalOffer: { ...offer, price: amount } }), result: 'sold', price: amount };
    if (patience <= 0) return { state: { ...state, rivalOffer: { ...offer, patience: 0, off: true, said: say('buyerOff') } }, result: 'off' };
    const price = Math.max(offer.price, Math.min(nicePrice(offer.price + (max - offer.price) * 0.5), Math.floor(max)));
    return { state: { ...state, rivalOffer: { ...offer, price, max, patience, said: say(patience === 1 ? 'buyerFinal' : 'buyerCounter', price) } }, result: 'countered' };
};

const offersToday = (state, { lastDay }) => {
    const known = state.goats.filter(g => !isNewSigning(state, g)); const forSale = known.filter(g => g.forSale); const roll = Math.random();
    if (forSale.length && Math.random() < (lastDay ? 0.7 : 0.4)) return makeBid(state, pick(forSale), 'listed');
    if (state.goats.length < 5 || !known.length) return null;
    if (roll < 0.045) return makeBid(state, pick(known), 'unlisted');
    if (roll < 0.08) { const goat = pick(known); return { type: 'trade', goat, tradeGoat: createGoatAt(getAbility(goat) + Math.random() * 5 - 2.5), rivalName: pick(rivalClubs(state)) }; }
    if (roll < 0.087) { const goat = [...known].sort((a, b) => b.value - a.value)[0]; return { type: 'forced', goat, price: nicePrice(goat.value * generateStat(175, 250) / 100), rivalName: pick(rivalClubs(state)) }; }
    return null;
};

// ---------- Scouting trips ----------
export const newScouting = () => ({ trip: null, finds: [] });
export const sendScout = (state, id) => {
    const trip = TRIPS.find(t => t.id === id); const cost = tripCost(trip, state.farm.leagueLevel);
    if (state.scouting.trip || state.money < cost) return state;
    return award({ ...state, money: state.money - cost, finance: book(state.finance, 'scouts', cost), scouting: { ...state.scouting, trip: { id, days: trip.days } } }, 'Scout and About', 'Somebody has left the farm on purpose.');
};
const YOUNGSTER = { farms: false, villages: true, overseas: false };
const scoutFind = (state, trip) => {
    const standard = leagueStat(state.farm.leagueLevel);
    const goat = createGoatAt(Math.min(47.5, trip.id === 'farms' ? standard - 3 + Math.random() * 6 : trip.id === 'villages' ? standard * 0.7 + Math.random() * 3 : standard + 2 + Math.random() * 5));
    if (YOUNGSTER[trip.id]) {
        const room = 7 + Math.random() * 11;
        [...MATCH_STATS, ...PRODUCTION_STATS].forEach(k => { goat.potential[k] = Math.min(50, Math.max(goat.attributes[k] + 2, Math.round(goat.attributes[k] + room + Math.random() * 6 - 3))); });
        Object.assign(goat, { age: generateStat(1, 2), youth: true, scoutKnowledge: 5, quality: tierName(getAbility(goat)) });
    }
    return listing(knowMore(goat, 1 + eyeBonus(state)), 'scout', trip.name, trip.id === 'overseas' ? 'fair' : 'unaware');
};
const scoutsToday = (state) => {
    const trip = state.scouting.trip; if (!trip) return state;
    if (trip.days > 1) return { ...state, scouting: { ...state.scouting, trip: { ...trip, days: trip.days - 1 } } };
    const place = TRIPS.find(t => t.id === trip.id); const found = Array.from({ length: place.finds + (Math.random() < 0.4 ? 1 : 0) }, () => scoutFind(state, place));
    return { ...state, scouting: { trip: null, finds: [...found, ...state.scouting.finds].slice(0, 8) }, news: [{ message: `🧭 Your scout is back from ${place.name.toLowerCase()} with ${plural(found.length, 'name')} and a cold: ${found.map(g => g.name).join(', ')}.`, type: 'good' }, ...state.news] };
};

// ---------- Day by day ----------
export const leagueName = (level) => leagueStructure.find(l => l.level === level).name;

export const runTransferDay = (before, after) => {
    let state = scoutsToday({ ...after, rivalOffer: null });
    const was = getWindow(before).open; const now = getWindow(state);
    const say = (message, type = 'good') => { state = { ...state, news: [{ message, type }, ...state.news] }; };
    if (now.open && !was) {
        state = { ...state, marketGoats: stockMarket(state) };
        say(`🔓 The transfer window is open until ${shortDate(now.closes)}.`);
    } else if (now.open) {
        const leaving = state.marketGoats.filter(g => g.listing.kind !== 'stray' && Math.random() < (g.listing.off ? 0.5 : 0.09));
        const missed = leaving.find(g => g.listing.lastBid && !g.listing.off) || leaving.find(g => g.listing.kind === 'star');
        if (missed) say(`🖋️ ${missed.name} has left ${missed.listing.club} for ${pick(rivalHerdNames.filter(n => n !== state.farm.name && n !== missed.listing.club))}.`, 'bad');
        let market = [...state.marketGoats.filter(g => !leaving.includes(g)), ...Array.from({ length: generateStat(0, 2) }, () => saleGoat(state)), ...(Math.random() < 0.2 ? [starGoat(state)] : [])];
        if (now.lastDay) {
            market = market.map(g => ({ ...g, listing: { ...g.listing, ask: g.listing.ask && nicePrice(g.listing.ask * DEADLINE_DISCOUNT), floor: g.listing.floor * DEADLINE_DISCOUNT } }));
            say('⏰ Deadline day. The window shuts tonight and sellers have started to sweat.');
        }
        state = { ...state, marketGoats: withStrays(state, market) };
    } else {
        if (was) say('🔒 The transfer window has shut. Several chairmen were found asleep on their phones.');
        state = { ...state, marketGoats: withStrays(state, was ? [] : state.marketGoats.filter(g => g.listing.kind === 'stray')), scouting: was ? { ...state.scouting, finds: [] } : state.scouting };
    }
    if (now.open) state = { ...state, rivalOffer: offersToday(state, now) };
    if (state.date.getUTCDay() === 1) state = payday(state);
    return { ...state, news: state.news.slice(0, 15) };
};

// A new season: fresh accounts and an open window
export const beginSeason = (state) => {
    const finance = { ...state.finance, startSeason: Math.min(state.finance.startSeason, state.league.seasonNumber), season: { ...NO_MOVEMENT } };
    const next = { ...state, finance };
    return { ...next, marketGoats: stockMarket(next) };
};

// Fills in what saves from before stage 4 don't have
export const upgradeTransfers = (state) => {
    const next = { ...state, scouting: state.scouting || newScouting(), finance: state.finance || newFinance(state.league.seasonNumber + 1) };
    if (!state.finance) next.news = [{ message: '📋 Transfers have changed. Goats now move in two windows a season, prices are up for haggling, and from next season they expect wages.', type: 'good' }, ...(state.news || [])];
    if (!Array.isArray(next.marketGoats) || next.marketGoats.some(g => !g.listing)) next.marketGoats = getWindow(next).open ? stockMarket(next) : withStrays(next, []);
    return next;
};
