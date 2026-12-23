import { useState } from 'react';
import { Button, Fact, Fitness, GoatTags, GrowthBar, Segments } from '../components/Shared';
import { Face, PageTitle } from '../components/Art';
import { NO_CLUB } from '../art/render';
import { getAbility, getPotentialRange, quickSalePrice, FULL_KNOWLEDGE, INTENSITIES, MATCH_STATS, PRODUCTION_STATS, TRAIT_EFFECTS } from '../rules';
import { trainingRegimes } from '../constants';
import { money, describeGains, plural, nameSize, STAT_NAMES, potentialText } from '../format';

const SORTS = [
    { id: 'ability', name: 'Ability', by: getAbility }, { id: 'potential', name: 'Potential', by: g => { const r = getPotentialRange(g); return r.low + r.high; } },
    { id: 'condition', name: 'Fitness', by: g => g.condition }, { id: 'value', name: 'Value', by: g => g.value }, { id: 'age', name: 'Youngest', by: g => -g.age }
];

const GoatCard = ({ goat, kit, captainId, onSelect, children }) => (
    <div className="border-t border-line lg:border lg:rounded-md" data-goat={goat.name}>
        <button type="button" onClick={() => onSelect(goat)} className="w-full text-left grid grid-cols-[64px_minmax(0,1fr)] gap-3.5 py-3 lg:px-4 hover:bg-panel transition-colors">
            <Face goat={goat} kit={kit} size={64} rated />
            <span className="flex flex-col gap-1.5">
                <span className="flex justify-between gap-2"><span className="font-bold text-base flex flex-wrap items-center gap-x-1.5 gap-y-1">{goat.name} <GoatTags goat={goat} captainId={captainId} /></span><span className="text-mute whitespace-nowrap">age {goat.age}</span></span>
                <GrowthBar goat={goat} />
                <span className="flex justify-between gap-2 text-[13px] text-mute"><span>{potentialText(goat)}</span><Fitness value={goat.condition} /><span>{money(goat.value)}</span></span>
            </span>
        </button>
        {children}
    </div>
);

export const HerdScreen = ({ state, tab, setTab, rivalGoats, onSelectGoat, onBuy, onNextDay, canPlayDay }) => {
    const [sort, setSort] = useState('ability');
    const [source, setSource] = useState('free');
    const order = SORTS.find(s => s.id === sort).by;
    const market = tab === 'market';
    const goats = [...(market ? (source === 'free' ? state.marketGoats || [] : rivalGoats) : state.goats)].sort((a, b) => order(b) - order(a));
    return (
        <div className="px-4 lg:px-0">
            <div className="lg:flex lg:justify-between lg:items-end lg:gap-8 pb-3">
                <PageTitle icon="herd" className="pt-1 pb-4 lg:pb-0">Herd</PageTitle>
                <Segments label="Herd or market" className="lg:w-80" value={tab} onChange={setTab} options={[{ id: 'mine', name: 'My herd' }, { id: 'market', name: 'Market' }]} />
            </div>
            {market && <Segments label="Where goats come from" className="mb-3 lg:max-w-md" value={source} onChange={setSource} options={[{ id: 'free', name: 'Free agents' }, { id: 'rival', name: 'Rival clubs' }]} />}
            <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 pb-3">
                <p className="text-sm text-mute max-w-[32rem]">{market
                    ? (source === 'free' ? 'Around the standard of your league. New goats every day.' : 'Better than your league, at two and a half times the price.')
                    : <>White is ability today. <strong className="text-kit">Colour</strong> is where scouts think potential lies.</>}</p>
                <label className="flex items-center gap-2 text-sm text-mute">Sort by <select value={sort} onChange={e => setSort(e.target.value)} className="field !w-auto font-bold">{SORTS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            </div>
            {market && <div className="flex justify-between items-center gap-3 border-t border-line py-2.5"><span>You have <strong>{money(state.money)}</strong></span>{source === 'free' && <Button kind="quiet" onClick={onNextDay} disabled={!canPlayDay} data-next-day>Wait a day</Button>}</div>}
            {goats.length === 0 && <p className="border-t border-line py-6 text-mute">{market ? 'No goats for sale today.' : 'Your herd is empty. The field is very quiet.'}</p>}
            <div className="lg:grid lg:grid-cols-2 lg:gap-3" data-goat-list>
                {goats.map(g => (
                    <GoatCard key={g.id} goat={g} kit={market ? NO_CLUB : undefined} captainId={market ? null : state.farm.captainId} onSelect={onSelectGoat}>
                        {market && <div className="pb-3 lg:px-4"><Button kind={state.money >= g.value ? 'kit' : 'quiet'} disabled={state.money < g.value} onClick={() => onBuy(g)} className="w-full" data-buy>{state.money >= g.value ? `Buy for ${money(g.value)}` : `${money(g.value - state.money)} short`}</Button></div>}
                    </GoatCard>
                ))}
            </div>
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
            {MATCH_STATS.map((k, i) => <g key={k}><path d={wedge(50, i)} fill="#1f221f" /><path d={wedge(goat.attributes[k], i)} fill="#f2f3ed" /></g>)}
            <circle cx={cx} cy={cy} r={reach(ability)} fill="none" stroke="rgb(var(--kit))" strokeWidth="2" strokeDasharray="3 3" />
            {MATCH_STATS.map((k, i) => {
                const a = (i * 40 + 20) * Math.PI / 180; const x = cx + (outer + 13) * Math.sin(a); const y = cy - (outer + 13) * Math.cos(a);
                return <text key={k} x={x} y={y + (y < cy - 60 ? 0 : y > cy + 60 ? 12 : 5)} textAnchor={Math.abs(Math.sin(a)) < 0.36 ? 'middle' : Math.sin(a) > 0 ? 'start' : 'end'} fontSize="13" fill="#abb1a6">{STAT_NAMES[k]} <tspan fill="#f2f3ed" fontWeight="800">{goat.attributes[k]}</tspan></text>;
            })}
        </svg>
    );
};

export const GoatPage = ({ goat, state, owned, backTo, onBack, onTrain }) => {
    const gains = describeGains(goat.lastWeekGains);
    const row = 'py-3 border-t border-line';
    const matches = state.record.goatAppearances?.[goat.name] || 0;
    return (
        <article className="px-4 lg:px-0" data-goat-page={goat.name}>
            <div className="flex justify-between items-center"><button type="button" onClick={onBack} className="min-h-[44px] font-bold hover:text-kit" data-back>Back to {backTo}</button>{goat.youth && <span className="text-sm text-mute">Academy goat</span>}</div>
            <div className="flex justify-between items-end gap-3 pt-1 pb-2">
                <Face goat={goat} kit={owned ? undefined : NO_CLUB} size={96} />
                <div className="flex-1 min-w-0"><h1 className="title !leading-[.8] break-words" style={nameSize(goat.name, 52, '100vw - 210px')}>{goat.name}</h1><div className="flex gap-1.5 mt-2 empty:hidden"><GoatTags goat={goat} captainId={owned ? state.farm.captainId : null} /></div></div>
                <div className="text-right"><span className="figure text-[64px]" aria-label={`Ability ${Math.round(getAbility(goat))} out of 50`}>{Math.round(getAbility(goat))}</span></div>
            </div>
            <div className="lg:grid lg:grid-cols-2 lg:gap-10">
                <div><StatWheel goat={goat} /><p className="text-[13px] text-mute text-center pb-3">Out of 50. The dashed line is this goat's average.</p></div>
                <div>
                    <div className={`${row} space-y-2`}>
                        <div className="flex justify-between items-baseline gap-3"><h2 className="heading">{potentialText(goat)}</h2><span className="text-sm text-mute text-right">{(goat.scoutKnowledge ?? FULL_KNOWLEDGE) >= FULL_KNOWLEDGE ? 'potential, fully scouted' : 'potential, still being scouted'}</span></div>
                        <GrowthBar goat={goat} tall />
                    </div>
                    <div className={`${row} flex flex-wrap justify-between gap-3`}><Fact label="Age" value={goat.age} /><Fact label="Fitness" value={`${goat.condition}%`} /><Fact label="Morale" value={`${goat.morale}%`} /><Fact label="Value" value={money(goat.value)} /></div>
                    {goat.form?.length > 0 && <div className={`${row} flex justify-between gap-3`} data-form><span className="text-mute">Match ratings, latest first</span><strong>{goat.form.map(n => n.toFixed(1)).join(', ')}</strong></div>}
                    {goat.traits.map(t => <div key={t.name} className={row}><div className="font-bold">{t.name}</div><div className="text-sm text-mute">{t.desc} {TRAIT_EFFECTS[t.name] && <span className="text-ink">{TRAIT_EFFECTS[t.name].text}.</span>}</div></div>)}
                    {owned && (
                        <div className={row}>
                            <div className="font-bold">{gains ? `Last week: ${gains}` : 'No gains last week'}</div>
                            <div className="text-sm text-mute">{trainingRegimes[goat.trainingFocus]?.name}{goat.trainingFocus !== 'resting' && `, ${(INTENSITIES[goat.trainingIntensity] || INTENSITIES.normal).name.toLowerCase()}`}. {plural(matches, 'match').replace('matchs', 'matches')} played. <button type="button" onClick={onTrain} className="underline font-bold text-ink">Change training</button></div>
                        </div>
                    )}
                    <div className={`${row} grid grid-cols-2 gap-x-6 gap-y-2`}>{PRODUCTION_STATS.map(k => <div key={k} className="flex justify-between gap-2 text-sm"><span className="text-mute">{STAT_NAMES[k]}</span><strong>{goat.attributes[k]}</strong></div>)}</div>
                </div>
            </div>
        </article>
    );
};

// Sell needs a second tap, so a goat can't be sold by accident
export const GoatActions = ({ goat, owned, funds, onTrain, onSell, onBuy }) => {
    const [sure, setSure] = useState(false);
    if (!owned) return <Button kind="kit" className="w-full" disabled={funds < goat.value} onClick={() => onBuy(goat)} data-buy>{funds >= goat.value ? `Buy for ${money(goat.value)}` : `${money(goat.value - funds)} short`}</Button>;
    return (
        <div className="grid grid-cols-2 gap-2.5 w-full">
            <Button kind="kit" onClick={onTrain}>Change training</Button>
            <Button kind={sure ? 'main' : 'plain'} onClick={() => (sure ? onSell(goat) : setSure(true))} onBlur={() => setSure(false)} data-sell>{sure ? 'Tap again to sell' : `Sell for ${money(quickSalePrice(goat))}`}</Button>
        </div>
    );
};
