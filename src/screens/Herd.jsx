import { useState } from 'react';
import { Button, Fact, Fitness, GoatTags, GrowthBar, Segments } from '../components/Shared';
import { Badge, Face, Icon, PageTitle } from '../components/Art';
import { clubColour } from '../art/badge';
import { asked, getInterest, getWindow, isNewSigning } from '../transfers';
import { NO_CLUB } from '../art/render';
import { getAbility, getDifficulty, getPotentialRange, nicePrice, quickSalePrice, tripCost, wageOf, FULL_KNOWLEDGE, INTENSITIES, MATCH_STATS, PRODUCTION_STATS, SELLERS, TRAIT_EFFECTS, TRIPS } from '../rules';
import { trainingRegimes } from '../constants';
import { money, describeGains, plural, nameSize, shortDate, statColour, STAT_BANDS, STAT_NAMES, potentialText } from '../format';

const SORTS = [
    { id: 'ability', name: 'Ability', by: getAbility }, { id: 'potential', name: 'Potential', by: g => { const r = getPotentialRange(g); return r.low + r.high; } },
    { id: 'condition', name: 'Fitness', by: g => g.condition }, { id: 'value', name: 'Value', by: g => g.value }, { id: 'wage', name: 'Wages', by: g => wageOf(g) }, { id: 'age', name: 'Youngest', by: g => -g.age }
];

const GoatCard = ({ goat, kit, captainId, price, onSelect, children }) => (
    <div className="border-t border-line lg:border lg:rounded-md" data-goat={goat.name}>
        <button type="button" onClick={() => onSelect(goat)} className="w-full text-left grid grid-cols-[64px_minmax(0,1fr)] gap-3.5 py-3 lg:px-4 hover:bg-panel transition-colors">
            <Face goat={goat} kit={kit} size={64} rated />
            <span className="flex flex-col gap-1.5">
                <span className="flex justify-between gap-2"><span className="font-bold text-base flex flex-wrap items-center gap-x-1.5 gap-y-1">{goat.name} <GoatTags goat={goat} captainId={captainId} /></span><span className="text-mute whitespace-nowrap">age {goat.age}</span></span>
                <GrowthBar goat={goat} />
                <span className="flex justify-between gap-2 text-[13px] text-mute"><span>{potentialText(goat)}</span><Fitness value={goat.condition} /><span>{price}</span></span>
            </span>
        </button>
        {children}
    </div>
);

// Someone else's goat: who owns it, how they feel about selling, and a way to bid
const Listing = ({ goat, state, onSelect, onBid }) => {
    const { kind, club, mood, ask, off } = goat.listing; const { status } = getInterest(state, goat); const short = state.money < nicePrice(ask * 0.5);
    const blocked = off ? 'Talks are off' : status === 'refuses' ? "Won't join yet" : short ? 'Too expensive' : null;
    return (
        <GoatCard goat={goat} kit={kind === 'stray' || kind === 'scout' ? NO_CLUB : clubColour(club)} price={`${money(asked(state, goat))} a week`} onSelect={onSelect}>
            <div className="pb-3 lg:px-4 flex items-center justify-between gap-3">
                {kind === 'stray' ? <span className="text-sm text-mute">Nobody's goat. Free to a good home.</span>
                    : <span className="flex items-center gap-2.5 min-w-0">{kind === 'scout' ? <Icon name="trip" /> : <Badge name={club} />}<span className="text-sm leading-tight min-w-0"><span className="block font-bold">{club}</span><span className="block text-mute">{status === 'refuses' ? 'This goat wants a bigger club' : status === 'persuade' ? 'Wants extra wages to join you' : SELLERS[mood].hint}</span></span></span>}
                <Button kind={blocked ? 'quiet' : 'kit'} disabled={!!blocked} onClick={() => onBid(goat)} className="shrink-0 !px-3.5 min-w-[118px]" data-buy>{blocked || (kind === 'stray' ? 'Take in' : money(ask))}</Button>
            </div>
        </GoatCard>
    );
};

const Scouts = ({ state, onSend }) => {
    const { trip } = state.scouting; const away = trip && TRIPS.find(t => t.id === trip.id);
    if (away) return <div className="border-t border-line py-3.5 flex items-center gap-3.5" data-trip={away.id}><Icon name="trip" size={48} /><div><strong className="block text-base">Your scout is in: {away.name.toLowerCase()}</strong><span className="text-mute">Back in {plural(trip.days, 'day')}. No postcards so far.</span></div></div>;
    return (
        <div className="lg:grid lg:grid-cols-3 lg:gap-3" data-trips>
            {TRIPS.map(t => { const cost = tripCost(t, state.farm.leagueLevel); return (
                <div key={t.id} className="border-t border-line py-3 lg:border lg:rounded-md lg:p-4 flex items-center gap-3">
                    <div className="flex-1 min-w-0"><strong className="block text-base">{t.name}</strong><span className="block text-sm text-mute">{t.desc}. {plural(t.days, 'day')}.</span></div>
                    <Button kind={state.money >= cost ? 'plain' : 'quiet'} disabled={state.money < cost} onClick={() => onSend(t.id)} className="shrink-0 !px-3.5 min-w-[92px]" data-send={t.id}>{money(cost)}</Button>
                </div>
            ); })}
        </div>
    );
};

const Market = ({ state, order, sorter, onSelectGoat, onBid, onSendScout, onNextDay, canPlayDay }) => {
    const [source, setSource] = useState('sale'); const market = getWindow(state); const finds = state.scouting.finds;
    const kinds = { sale: ['sale', 'stray'], star: ['star'] };
    const goats = [...(source === 'scout' ? finds : state.marketGoats.filter(g => kinds[source].includes(g.listing.kind)))].sort((a, b) => order(b) - order(a));
    const note = { sale: 'Goats around the standard of your league. Prices are where the talking starts.', star: 'Better than your league, from clubs above you. They charge extra, and not every goat will come.', scout: 'Goats your scout finds are known only to you, and wait until a window shuts.' }[source];
    return (
        <>
            <Segments label="Where goats come from" className="mb-3 lg:max-w-md" value={source} onChange={setSource} options={[{ id: 'sale', name: 'For sale' }, { id: 'star', name: 'Bigger clubs' }, { id: 'scout', name: finds.length ? `Scouts (${finds.length})` : 'Scouts' }]} />
            <div className="flex justify-between items-center gap-3 border-t border-line py-2.5" data-window={market.open ? 'open' : 'shut'}>
                <span className="flex items-center gap-3"><Icon name={market.open && !market.lastDay ? 'deal' : market.open ? 'deadline' : 'locked'} size={48} /><span><strong className="block">{market.lastDay ? 'Deadline day' : market.open ? `Open until ${shortDate(market.closes)}` : 'The transfer window is shut'}</strong><span className="text-sm text-mute">{market.open ? `You have ${money(state.money)}` : market.opens ? `It opens on ${shortDate(market.opens)}` : 'It opens when next season starts'}</span></span></span>
                {market.open && <Button kind="quiet" onClick={onNextDay} disabled={!canPlayDay} data-next-day>Wait a day</Button>}
            </div>
            {source === 'scout' && <Scouts state={state} onSend={onSendScout} />}
            {(market.open || source === 'scout' || goats.length > 0) && <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 py-3 border-t border-line"><p className="text-sm text-mute max-w-[32rem]">{note}</p>{goats.length > 1 && sorter}</div>}
            {goats.length === 0 && !market.open && source !== 'scout' && <p className="border-t border-line py-6 text-mute">Nobody is selling today. Scouts can still travel, so there is somebody to bid for when it opens.</p>}
            {goats.length === 0 && (market.open || source === 'scout') && <p className="border-t border-line py-6 text-mute">{source === 'scout' ? 'Nothing in the notebook but a drawing of a gate.' : 'No goats here today.'}</p>}
            <div className="lg:grid lg:grid-cols-2 lg:gap-3" data-goat-list>{goats.map(g => (market.open || g.listing.kind === 'stray' ? <Listing key={g.id} goat={g} state={state} onSelect={onSelectGoat} onBid={onBid} /> : <GoatCard key={g.id} goat={g} kit={NO_CLUB} price={`${money(asked(state, g))} a week`} onSelect={onSelectGoat} />))}</div>
        </>
    );
};

export const HerdScreen = ({ state, tab, setTab, onSelectGoat, onBid, onSendScout, onNextDay, canPlayDay }) => {
    const [sort, setSort] = useState('ability'); const order = SORTS.find(s => s.id === sort).by; const pay = (g) => wageOf(g, getDifficulty(state));
    const sorter = <label className="flex items-center gap-2 text-sm text-mute">Sort by <select value={sort} onChange={e => setSort(e.target.value)} className="field !w-auto font-bold">{SORTS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>;
    const goats = [...state.goats].sort((a, b) => order(b) - order(a));
    return (
        <div className="px-4 lg:px-0">
            <div className="lg:flex lg:justify-between lg:items-end lg:gap-8 pb-3">
                <PageTitle icon="herd" className="pt-1 pb-4 lg:pb-0">Herd</PageTitle>
                <Segments label="Herd or market" className="lg:w-80" value={tab} onChange={setTab} options={[{ id: 'mine', name: 'My herd' }, { id: 'market', name: 'Market' }]} />
            </div>
            {tab === 'market' ? <Market state={state} order={order} sorter={sorter} onSelectGoat={onSelectGoat} onBid={onBid} onSendScout={onSendScout} onNextDay={onNextDay} canPlayDay={canPlayDay} /> : (
                <>
                    <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 pb-3"><p className="text-sm text-mute max-w-[32rem]">White is ability today. <strong className="text-kit">Colour</strong> is where scouts think potential lies.</p>{sorter}</div>
                    {goats.length === 0 && <p className="border-t border-line py-6 text-mute">Your herd is empty. The field is very quiet.</p>}
                    <div className="lg:grid lg:grid-cols-2 lg:gap-3" data-goat-list>{goats.map(g => <GoatCard key={g.id} goat={g} captainId={state.farm.captainId} price={sort === 'wage' ? `${money(pay(g))} a week` : money(g.value)} onSelect={onSelectGoat} />)}</div>
                </>
            )}
        </div>
    );
};

// Nine match stats around a circle, each wedge running from 0 to 50
const StatWheel = ({ goat }) => {
    const cx = 195, cy = 143, inner = 24, outer = 104; const ability = getAbility(goat);
    const point = (r, deg) => { const a = deg * Math.PI / 180; return `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`; };
    const reach = (v) => inner + (outer - inner) * Math.min(50, v) / 50;
    const wedge = (v, i) => { const r = reach(v); const a = i * 40 + 2; const b = i * 40 + 38; return `M${point(inner, a)}L${point(r, a)}A${r} ${r} 0 0 1 ${point(r, b)}L${point(inner, b)}A${inner} ${inner} 0 0 0 ${point(inner, a)}z`; };
    return (
        <svg viewBox="0 0 390 280" className="w-full max-w-[460px] mx-auto block" role="img" aria-label={`Match stats out of 50: ${MATCH_STATS.map(k => `${STAT_NAMES[k]} ${goat.attributes[k]}`).join(', ')}`} data-stat-wheel>
            {MATCH_STATS.map((k, i) => <g key={k}><path d={wedge(50, i)} fill="#1f221f" /><path d={wedge(goat.attributes[k], i)} fill={statColour(goat.attributes[k])} /></g>)}
            <circle cx={cx} cy={cy} r={reach(ability)} fill="none" stroke="#101210" strokeWidth="4" /><circle cx={cx} cy={cy} r={reach(ability)} fill="none" stroke="#fff" strokeWidth="1.5" strokeDasharray="4 3" />
            {MATCH_STATS.map((k, i) => {
                const a = (i * 40 + 20) * Math.PI / 180; const x = cx + (outer + 13) * Math.sin(a); const y = cy - (outer + 13) * Math.cos(a);
                return <text key={k} x={x} y={y + (y < cy - 60 ? 0 : y > cy + 60 ? 12 : 5)} textAnchor={Math.abs(Math.sin(a)) < 0.36 ? 'middle' : Math.sin(a) > 0 ? 'start' : 'end'} fontSize="13" fill="#abb1a6">{STAT_NAMES[k]} <tspan fill={statColour(goat.attributes[k])} fontWeight="800">{goat.attributes[k]}</tspan></text>;
            })}
        </svg>
    );
};

// What the colours mean
const StatKey = () => (
    <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[13px] text-mute pb-3" aria-label="What the colours mean" data-stat-key>
        {STAT_BANDS.map((b, i) => <li key={b.from} className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ backgroundColor: b.colour }} />{i === 0 ? `Under ${STAT_BANDS[1].from}` : b.from > 50 ? 'Over 50' : `${b.from}+`}</li>)}
    </ul>
);

export const GoatPage = ({ goat, state, owned, backTo, onBack, onTrain }) => {
    const gains = describeGains(goat.lastWeekGains);
    const row = 'py-3 border-t border-line';
    const matches = state.record.goatAppearances?.[goat.name] || 0;
    return (
        <article className="px-4 lg:px-0" data-goat-page={goat.name}>
            <div className="flex justify-between items-center"><button type="button" onClick={onBack} className="min-h-[44px] font-bold hover:text-kit" data-back>Back to {backTo}</button>{owned ? goat.youth && !goat.arrived && <span className="text-sm text-mute">Academy goat</span> : goat.listing?.club && <span className="text-sm text-mute flex items-center gap-2">{goat.listing.kind === 'scout' ? <Icon name="trip" /> : <Badge name={goat.listing.club} />}{goat.listing.club}</span>}</div>
            <div className="flex justify-between items-end gap-3 pt-1 pb-2">
                <Face goat={goat} kit={owned ? undefined : NO_CLUB} size={96} />
                <div className="flex-1 min-w-0"><h1 className="title !leading-[.8] break-words" style={nameSize(goat.name, 52, '100vw - 210px')}>{goat.name}</h1><div className="flex gap-1.5 mt-2 empty:hidden"><GoatTags goat={goat} captainId={owned ? state.farm.captainId : null} /></div></div>
                <div className="text-right"><span className="figure text-[64px]" style={{ color: statColour(getAbility(goat)) }} aria-label={`Ability ${Math.round(getAbility(goat))} out of 50`}>{Math.round(getAbility(goat))}</span></div>
            </div>
            <div className="lg:grid lg:grid-cols-2 lg:gap-10">
                <div><StatWheel goat={goat} /><p className="text-[13px] text-mute text-center pb-2">Out of 50. The dashed line is this goat's average.</p><StatKey /></div>
                <div>
                    <div className={`${row} space-y-2`}>
                        <div className="flex justify-between items-baseline gap-3"><h2 className="heading">{potentialText(goat)}</h2><span className="text-sm text-mute text-right">{(goat.scoutKnowledge ?? FULL_KNOWLEDGE) >= FULL_KNOWLEDGE ? 'potential, fully scouted' : 'potential, still being scouted'}</span></div>
                        <GrowthBar goat={goat} tall />
                    </div>
                    <div className={`${row} flex flex-wrap justify-between gap-3`}><Fact label="Age" value={goat.age} /><Fact label="Fitness" value={`${goat.condition}%`} /><Fact label="Morale" value={`${goat.morale}%`} /><Fact label="Value" value={money(goat.value)} /><Fact label="Weekly wage" value={money(owned ? wageOf(goat, getDifficulty(state)) : asked(state, goat))} /></div>
                    {goat.form?.length > 0 && <div className={`${row} flex justify-between gap-3`} data-form><span className="text-mute">Match ratings, latest first</span><strong>{goat.form.map(n => n.toFixed(1)).join(', ')}</strong></div>}
                    {goat.traits.map(t => <div key={t.name} className={row}><div className="font-bold">{t.name}</div><div className="text-sm text-mute">{t.desc} {TRAIT_EFFECTS[t.name] && <span className="text-ink">{TRAIT_EFFECTS[t.name].text}.</span>}</div></div>)}
                    {owned && (
                        <div className={row}>
                            <div className="font-bold">{gains ? `Last week: ${gains}` : 'No gains last week'}</div>
                            <div className="text-sm text-mute">{trainingRegimes[goat.trainingFocus]?.name}{goat.trainingFocus !== 'resting' && `, ${(INTENSITIES[goat.trainingIntensity] || INTENSITIES.normal).name.toLowerCase()}`}. {plural(matches, 'match').replace('matchs', 'matches')} played. <button type="button" onClick={onTrain} className="underline font-bold text-ink">Change training</button></div>
                        </div>
                    )}
                    <div className={`${row} grid grid-cols-2 gap-x-6 gap-y-2`}>{PRODUCTION_STATS.map(k => <div key={k} className="flex justify-between gap-2 text-sm"><span className="text-mute">{STAT_NAMES[k]}</span><strong style={{ color: statColour(goat.attributes[k]) }}>{goat.attributes[k]}</strong></div>)}</div>
                </div>
            </div>
        </article>
    );
};

// Selling straight away needs a second tap, so a goat can't be sold by accident
export const GoatActions = ({ goat, owned, state, onTrain, onSell, onForSale, onBid }) => {
    const [sure, setSure] = useState(false); const market = getWindow(state);
    if (!owned) {
        const { status } = getInterest(state, goat); const { kind, off, ask } = goat.listing || {}; const open = market.open || kind === 'stray';
        const blocked = !goat.listing || !open ? 'The transfer window is shut' : off ? 'Talks are off' : status === 'refuses' ? "Won't join a club your size yet" : state.money < nicePrice(ask * 0.5) ? 'Too expensive' : null;
        return <Button kind={blocked ? 'quiet' : 'kit'} className="w-full" disabled={!!blocked} onClick={() => onBid(goat)} data-buy>{blocked || (kind === 'stray' ? 'Take in' : `Make a bid (they want ${money(ask)})`)}</Button>;
    }
    return (
        <div className="grid grid-cols-2 gap-2.5 w-full">
            {!market.open || isNewSigning(state, goat) ? <Button kind="kit" onClick={onTrain}>Change training</Button> : <Button kind={goat.forSale ? 'quiet' : 'kit'} className="!px-2" onClick={() => onForSale(goat, !goat.forSale)} data-for-sale={goat.forSale ? 'yes' : 'no'}>{goat.forSale ? 'Take off the market' : 'Invite bids'}</Button>}
            {market.open ? <Button kind={sure ? 'main' : 'plain'} className="!px-2" onClick={() => (sure ? onSell(goat) : setSure(true))} onBlur={() => setSure(false)} data-sell>{sure ? 'Tap again to sell' : `Sell now for ${money(quickSalePrice(goat))}`}</Button>
                : <Button kind="quiet" className="!px-2 text-sm" disabled>{market.opens ? `Selling opens ${shortDate(market.opens)}` : 'Selling opens next season'}</Button>}
        </div>
    );
};
