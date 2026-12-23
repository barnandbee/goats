import { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Button, Fitness, FullScreen, GoatOption, Segments, Sheet } from '../components/Shared';
import { Badge, Face, Icon, Pundit, ManagerFace } from '../components/Art';
import { clubColour } from '../art/badge';
import { EXHAUSTED_BELOW, getAbility, goatPower } from '../rules';
import { APPROACHES, TALKS, getBench, isBold, isLastRound, liveCondition, matchScore, reaction, roleOfSlot, scoutOpponent, slotsFor, talkEffect } from '../match';
import { EVENTS } from '../commentary';
import { tacticalRoles } from '../constants';
import { sortTable } from '../planner';
import { money, nameSize, ordinal, shortDate, STAT_NAMES } from '../format';

const BEAT = 1500; // milliseconds between lines of commentary
const statOf = (goat, stat, condition) => (stat === 'condition' ? condition ?? goat.condition : goat.attributes[stat]);
const statName = (stat) => (STAT_NAMES[stat] || stat).toLowerCase();

const verdict = (win, p, o) => {
    const gap = Math.abs(p - o);
    if (win === 'draw') return 'Honours even. Both herds left chewing it over.';
    if (win === 'player') return gap <= 10 ? 'By a whisker, and a fairly long one.' : gap <= 60 ? 'A good day\'s butting.' : 'They may need a new gate. And a new field.';
    return gap <= 10 ? 'So close you could smell the hay.' : gap <= 60 ? 'Beaten by the better herd today.' : 'Best not to mention this at the trough.';
};

// ---------- Before the match ----------

const Rounds = ({ stats, report }) => (
    <ol className="grid grid-cols-3 gap-2" data-rounds>
        {stats.map((k, i) => (
            <li key={k} className="bg-panel rounded-md p-2.5 min-w-0">
                <span className="flex justify-between text-[13px] text-mute">Round {i + 1}</span><Icon name={k} size={48} className="my-1.5" /><strong className="block leading-tight">{EVENTS[k]}</strong><span className="block text-sm text-mute">{STAT_NAMES[k] || k}</span>
                {report?.strong === k && <span className="block text-[13px] font-bold mt-1">Their best</span>}{report?.weak === k && <span className="block text-[13px] font-bold text-kit mt-1">Their worst</span>}
            </li>
        ))}
    </ol>
);

const OpponentReport = ({ state, details }) => {
    const scout = scoutOpponent(details, state.herder.stats?.scouting);
    const roster = details.opponentRoster || []; const best = [...roster].sort((a, b) => getAbility(b) - getAbility(a))[0];
    const table = state.competition.id === 'league' ? sortTable(state.leagueTables[state.farm.leagueLevel]) : null;
    const place = table ? table.findIndex(t => t.name === details.opponentName) : -1; const row = place >= 0 ? table[place] : null;
    return (
        <div data-opponent-report>
            {row && <p className="pb-2">{row.P ? <>They are <strong>{ordinal(place + 1)}</strong> in the league: {row.W} won, {row.D} drawn, {row.L} lost.</> : 'Their first league match of the season too.'}</p>}
            <ul>
                {roster.map((g, i) => (
                    <li key={i} className="grid grid-cols-[52px_minmax(0,1fr)] gap-3 items-center py-2.5 border-t border-line">
                        <Face goat={g} kit={clubColour(details.opponentName)} rated />
                        <span><strong>{g.name}</strong>{roster.length > 1 && g === best && <span className="text-mute"> is the one to watch</span>}
                            <span className="flex flex-wrap gap-x-3 text-sm text-mute">{g.assignedRole !== 'solo' && roster.length > 1 && <span>{tacticalRoles[g.assignedRole]?.name}</span>}{scout.stats && details.keyAttributes.map(k => <span key={k}>{k === 'condition' ? 'FIT' : k} <strong className="text-ink">{statOf(g, k)}</strong></span>)}</span></span>
                    </li>
                ))}
            </ul>
            {scout.next && <p className="text-sm text-mute border-t border-line pt-2">{scout.next}</p>}
        </div>
    );
};

const ApproachPicker = ({ value, onChange }) => <div data-approach><Segments label="Approach" options={Object.values(APPROACHES)} value={value} onChange={onChange} /><p className="text-sm text-mute pt-2">{APPROACHES[value].desc}</p></div>;

export const PreMatch = ({ state, goats, wide, onStart, onSkip, onForfeit, onClose }) => {
    const { competition, farm } = state; const { details } = competition; const stats = details.keyAttributes;
    const slots = slotsFor(farm.formation, details.requiredGoats);
    const [lineup, setLineup] = useState({});
    const [active, setActive] = useState(slots[0]);
    const [view, setView] = useState('lineup');
    const [step, setStep] = useState('pick');
    const [talk, setTalk] = useState(null);
    const [approach, setApproach] = useState('steady');
    const [forfeit, setForfeit] = useState(false);

    const slotOf = (goat) => slots.find(s => lineup[s]?.id === goat.id);
    const power = (g, slot) => goatPower(g, stats, roleOfSlot(slot).bonuses);
    const fit = goats.filter(g => g.condition >= EXHAUSTED_BELOW);
    // Best goats for the chosen place first, counting fitness, morale, traits and the role
    const ranked = [...goats].sort((a, b) => (b.condition >= EXHAUSTED_BELOW) - (a.condition >= EXHAUSTED_BELOW) || power(b, active) - power(a, active));
    const pick = (goat) => {
        const next = { ...lineup }; const already = slotOf(goat);
        if (already) delete next[already];
        if (already !== active) next[active] = goat;
        setLineup(next);
        setActive(slots.find(s => !next[s]) || active);
    };
    const pickBest = () => {
        const next = {};
        slots.flatMap(s => fit.map(g => ({ s, g, p: power(g, s) }))).sort((a, b) => b.p - a.p).forEach(({ s, g }) => { if (!next[s] && !Object.values(next).includes(g)) next[s] = g; });
        setLineup(next);
    };
    const chosen = slots.filter(s => lineup[s]).length;
    const short = chosen > 0 && chosen < slots.length ? ` with ${chosen}` : '';
    const report = scoutOpponent(details, state.herder.stats?.scouting);
    const heading = <div className="flex items-center gap-3.5"><Badge name={details.opponentName} size={72} /><div className="min-w-0"><p className="text-sm font-semibold">{details.title}</p><h2 className="title !leading-[.8] break-words pt-1" style={nameSize(details.opponentName, wide ? 60 : 46, wide ? '560px' : '100vw - 170px')}>{details.opponentName}</h2></div></div>;

    if (step === 'talk') {
        const team = slots.map(s => lineup[s]).filter(Boolean);
        return (
            <FullScreen name="match" label={`Team talk before ${details.opponentName}`} heading={heading} onClose={onClose}
                footer={<><Button onClick={() => setStep('pick')} data-back-to-lineup>Line-up</Button><Button kind="kit" className="flex-1" onClick={() => onStart(lineup, talk, approach)} data-start>Start match{short}</Button></>}>
                <div className="lg:grid lg:grid-cols-2 lg:gap-10 space-y-6 lg:space-y-0">
                    <div>
                        <div className="flex items-center gap-3 pb-3"><ManagerFace portrait={state.herder.portrait} size={64} /><h3 className="heading">What do you tell them?</h3></div>
                        <div className="space-y-2">{Object.values(TALKS).map(t => <button key={t.id} type="button" data-talk={t.id} aria-pressed={talk === t.id} onClick={() => setTalk(talk === t.id ? null : t.id)} className="choice w-full"><strong className="block">{t.name}</strong><span className="block text-sm text-mute">{t.desc}</span></button>)}</div>
                        {!talk && <p className="text-sm text-mute pt-2">Or say nothing, and let them wonder.</p>}
                    </div>
                    <div>
                        <h3 className="heading pb-2">In the shed</h3>
                        <ul>{team.map(g => <li key={g.id} className="py-2 border-t border-line flex items-center gap-3"><Face goat={g} /><span className="flex-1"><strong>{g.name}</strong><span className="block text-sm text-mute">{[isBold(g) ? 'Bold' : 'Not the boldest', ...(g.traits || []).map(t => t.name)].join(', ')}</span></span><span className="text-right"><strong>{g.morale}%</strong> morale</span></li>)}</ul>
                        <h3 className="heading pt-5 pb-2">Round 1: {EVENTS[stats[0]].toLowerCase()}</h3>
                        <ApproachPicker value={approach} onChange={setApproach} />
                    </div>
                </div>
            </FullScreen>
        );
    }

    return (
        <FullScreen name="match" label={`Match against ${details.opponentName}`} heading={heading} onClose={onClose}
            footer={forfeit
                ? <><Button className="flex-1" onClick={() => setForfeit(false)}>Keep playing</Button><Button kind="main" className="flex-1" onClick={onForfeit} data-forfeit="sure">Lose 0 to 150</Button></>
                : fit.length === 0 ? <Button kind="main" className="flex-1" onClick={() => setForfeit(true)} data-forfeit="ask">Forfeit</Button>
                    : <><Button disabled={!chosen} onClick={() => onSkip(lineup)} data-skip-match>Skip to result</Button><Button kind="kit" className="flex-1" disabled={!chosen} onClick={() => setStep('talk')} data-to-talk>Team talk</Button></>}>
            {forfeit && <p className="bg-panel rounded-md p-3 mb-4 font-semibold">Forfeiting is a heavy loss, and every goat takes it badly.</p>}
            <Rounds stats={stats} report={report} />
            {!wide && <Segments className="mt-4" label="Show" options={[{ id: 'lineup', name: 'Your line-up' }, { id: 'report', name: 'Opponents' }]} value={view} onChange={setView} />}
            <div className="lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10 pt-5">
                {(wide || view === 'report') && <div>{wide && <h3 className="heading pb-2">Opponents</h3>}<OpponentReport state={state} details={details} /></div>}
                {(wide || view === 'lineup') && (
                    <div>
                        <div className="flex justify-between items-center gap-3 pb-2"><h3 className="heading">Your line-up</h3>{fit.length > 0 && <button type="button" className="font-bold underline min-h-[44px]" onClick={pickBest} data-pick-best>Pick for me</button>}</div>
                        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }}>
                            {slots.map(s => <button key={s} type="button" data-slot={s} aria-pressed={active === s} onClick={() => setActive(s)} className="choice !p-2 min-h-[112px] flex flex-col justify-between gap-1.5"><span className="text-[13px] text-mute">{slots.length > 1 ? roleOfSlot(s).name : 'Your goat'}</span>{lineup[s] ? <Face goat={lineup[s]} /> : <Icon name={roleOfSlot(s).id === 'solo' ? 'herd' : roleOfSlot(s).id} size={48} className="opacity-40" />}<span className={`text-sm font-bold leading-tight break-words ${lineup[s] ? '' : 'text-mute'}`}>{lineup[s]?.name || 'Empty'}</span></button>)}
                        </div>
                        <p className="text-sm text-mute py-3">{active.endsWith('solo') ? 'One goat plays every round.' : `${roleOfSlot(active).name}: ${roleOfSlot(active).desc}.`} The rest are your bench.</p>
                        <div className="space-y-2" data-roster>
                            {ranked.map(g => {
                                const unfit = g.condition < EXHAUSTED_BELOW; const slot = slotOf(g);
                                return (
                                    <GoatOption key={g.id} goat={g} captainId={farm.captainId} on={!!slot} disabled={unfit} onPick={() => pick(g)}>
                                        <span className="flex flex-wrap gap-x-3 text-sm text-mute">{stats.map(k => <span key={k}>{k === 'condition' ? 'FIT' : k} <strong className={roleOfSlot(active).bonuses.includes(k) ? 'text-kit' : 'text-ink'}>{statOf(g, k)}</strong></span>)}<span>{unfit ? 'too tired' : <Fitness value={g.condition} />}</span><span>{g.morale}% morale</span></span>
                                        {slot && slots.length > 1 && <span className="block text-sm font-bold text-kit">{roleOfSlot(slot).name}</span>}
                                    </GoatOption>
                                );
                            })}
                            {goats.length === 0 && <p className="text-mute">You have no goats to play.</p>}
                        </div>
                        {fit.length > 0 && !forfeit && <Button kind="quiet" className="w-full mt-4" onClick={() => setForfeit(true)} data-forfeit="ask">Forfeit</Button>}
                    </div>
                )}
            </div>
        </FullScreen>
    );
};

// ---------- During the match ----------

const Scoreboard = ({ home, away, p, o, children }) => (
    <div className="bg-kit text-deep rounded-md p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 items-end">
            <div className="font-bold leading-tight flex items-center gap-2.5"><Badge name={home} own size={48} />{home}</div><div className="font-bold leading-tight text-right flex items-center justify-end gap-2.5">{away}<Badge name={away} size={48} /></div>
            <div className="figure text-[80px] lg:text-[96px]" data-score>{p}</div><div className="figure text-[80px] lg:text-[96px] text-right" data-score>{o}</div>
        </div>
        {children}
    </div>
);
// Who has the larger share of the points
const ShareBar = ({ p, o }) => <div className="h-2 rounded-sm bg-deep/25 mt-3 overflow-hidden" aria-hidden="true"><div className="h-full bg-deep transition-[width] duration-700" style={{ width: `${p + o ? (100 * p) / (p + o) : 50}%` }} /></div>;

const RoundStrip = ({ stats, rounds, current }) => (
    <ol className="grid gap-2 pt-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
        {stats.map((k, i) => <li key={k} className={`rounded-md px-2.5 py-2 text-sm ${i === current ? 'bg-line' : 'bg-panel'}`}><Icon name={k} className="mb-1" /><span className="block font-bold leading-tight">{EVENTS[k]}</span><span className="text-mute">{rounds[i] ? `${rounds[i][0]} to ${rounds[i][1]}` : STAT_NAMES[k] || k}</span></li>)}
    </ol>
);

// The two line-ups against each other, with points filling up as the round goes on
const Duels = ({ round, p, o, away }) => {
    const rows = Math.max(round.mine.length, round.theirs.length); const top = Math.max(1, ...round.mine.map(g => g.score), ...round.theirs.map(g => g.score));
    const side = (g, share, right) => g && (
        <div className={`flex items-center gap-2 ${right ? 'flex-row-reverse text-right' : ''}`}>
            <Face goat={g} kit={right ? clubColour(away) : undefined} />
            <div className="flex-1 min-w-0">
                <div className="text-[13px] sm:text-sm font-bold leading-tight">{g.name}</div>
                <div className={`flex items-center gap-2 mt-0.5 ${right ? 'flex-row-reverse' : ''}`}><span className="figure text-[26px]">{Math.round(g.score * share)}</span><div className={`h-2 flex-1 bg-line rounded-sm overflow-hidden flex ${right ? 'justify-end' : ''}`}><div className={`h-full transition-[width] duration-700 ${right ? 'bg-ink' : 'bg-kit'}`} style={{ width: `${(100 * g.score * share) / top}%` }} /></div></div>
            </div>
        </div>
    );
    return <div className="space-y-3 py-4" data-duels>{Array.from({ length: rows }, (_, i) => <div key={i} className="grid grid-cols-2 gap-3 items-center"><div>{side(round.mine[i], p, false)}</div><div>{side(round.theirs[i], o, true)}</div></div>)}</div>;
};

const Commentary = ({ lines }) => (
    <ol role="log" aria-label="Commentary" className="space-y-3" data-commentary>
        {[...lines].reverse().map((l, i) => <li key={lines.length - i} className={`flex gap-3 ${i === 0 ? 'rise text-xl lg:text-[28px] leading-snug font-medium lg:pb-3' : 'text-mute'}`}><Pundit name={l.who} size={i === 0 ? 48 : 32} /><span><strong className={`block text-[13px] ${l.who === 'Nan' ? 'text-kit' : i === 0 ? 'text-ink' : 'text-mute'}`}>{l.who}</strong>{l.text}</span></li>)}
    </ol>
);

const Break = ({ state, goats, approach, setApproach, onPlanSwap }) => {
    const { competition } = state; const { live, details } = competition; const stat = details.keyAttributes[live.rounds.length];
    const [open, setOpen] = useState(null); // the place being changed
    const bench = getBench(goats, live, EXHAUSTED_BELOW); const swap = live.swap;
    const byId = (id) => goats.find(g => g.id === id) || state.goats.find(g => g.id === id);
    const numbers = (g) => { const c = liveCondition(live, g); return <span className="text-sm text-mute flex flex-wrap gap-x-3"><span>{stat === 'condition' ? 'FIT' : stat} <strong className="text-ink">{statOf(g, stat, c)}</strong></span>{stat !== 'condition' && <Fitness value={c} />}<span>{g.morale}% morale</span></span>; };
    const role = (slot) => { const r = roleOfSlot(slot); return r.id === 'solo' ? '' : r.bonuses.includes(stat) ? `${r.name}, +20% ${stat}` : r.name; };
    const power = (g, slot) => goatPower({ ...g, condition: liveCondition(live, g) }, [stat], roleOfSlot(slot).bonuses);
    return (
        <div data-break>
            <div className="flex items-center gap-3 pt-5 pb-3"><Icon name={stat} size={48} /><div><h3 className="title text-[32px]">{EVENTS[stat]}</h3><p className="text-mute pt-1">Round {live.rounds.length + 1} tests {statName(stat)}.</p></div></div>
            <ApproachPicker value={approach} onChange={setApproach} />
            <h3 className="heading pt-5 pb-1">Your goats</h3>
            <p className="text-sm text-mute pb-2">{bench.length ? 'One swap before each round. A goat that comes off stays off.' : 'Nobody on the bench is fit to come on.'}</p>
            <ul>
                {Object.entries(live.lineup).map(([slot, id]) => {
                    const coming = swap?.slot === slot; const goat = byId(coming ? swap.on : id); const mood = reaction(talkEffect(goat, live.talk));
                    return (
                        <li key={slot} className="border-t border-line py-2.5">
                            <div className="flex items-center gap-3">
                                <Face goat={goat} /><span className="min-w-0 flex-1"><strong>{goat.name}</strong>{coming && <span className="text-kit font-bold"> on for {byId(id).name}</span>}{numbers(goat)}<span className="block text-sm text-mute">{[role(slot), live.talk && `${mood} by the team talk`].filter(Boolean).join('. ')}</span></span>
                                {coming ? <Button kind="quiet" onClick={() => onPlanSwap(null)} data-undo-swap>Undo</Button>
                                    : bench.length > 0 && !swap && <Button kind="quiet" aria-expanded={open === slot} onClick={() => setOpen(open === slot ? null : slot)} data-swap={slot}><span className="flex items-center gap-2"><ArrowLeftRight size={16} aria-hidden="true" />Swap</span></Button>}
                            </div>
                            {open === slot && !swap && <div className="space-y-2 pt-2.5" data-bench>{[...bench].sort((a, b) => power(b, slot) - power(a, slot)).map(g => <button key={g.id} type="button" className="choice w-full flex items-center gap-3" data-sub={g.name} onClick={() => { onPlanSwap(slot, g.id); setOpen(null); }}><Face goat={g} /><span><strong className="block">{g.name}</strong>{numbers(g)}</span></button>)}</div>}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export const LiveMatch = ({ state, goats, onRoundOver, onNextRound, onPlanSwap, onFinish }) => {
    const { competition, farm } = state; const { live, details } = competition; const stats = details.keyAttributes;
    const playing = live.phase === 'playing'; const count = live.rounds.length; const round = live.rounds[count - 1]; const last = isLastRound(state);
    const lines = count === 1 ? [...live.opening.map(l => ({ ...l, p: 0, o: 0 })), ...round.beats] : round.beats;
    const [shown, setShown] = useState(1); const [approach, setApproach] = useState('steady');
    const done = !playing || shown >= lines.length;

    useEffect(() => {
        if (!playing || shown >= lines.length) return undefined;
        const timer = setTimeout(() => setShown(shown + 1), BEAT);
        return () => clearTimeout(timer);
    }, [playing, shown, lines.length]);
    useEffect(() => {
        if (!playing || last || shown < lines.length) return undefined;
        const timer = setTimeout(onRoundOver, BEAT);
        return () => clearTimeout(timer);
    });

    const heard = lines.slice(0, done ? lines.length : shown); const now = heard[heard.length - 1];
    const earned = (goats, share) => goats.reduce((t, g) => t + Math.round(g.score * share), 0);
    const total = matchScore(live); const p = total.p - round.p + earned(round.mine, now.p); const o = total.o - round.o + earned(round.theirs, now.o);
    const finished = live.rounds.slice(0, done ? count : count - 1).map(r => [r.p, r.o]);

    return (
        <FullScreen name="live" label={`${farm.name} against ${details.opponentName}`} footer={
            playing && last && done ? <Button kind="kit" className="flex-1" onClick={onFinish} data-to-report>Match report</Button>
                : playing ? <><Button onClick={onFinish} data-skip-match>Skip to result</Button><Button kind="main" className="flex-1" onClick={() => (last ? setShown(lines.length) : onRoundOver())} data-skip-round>End this round</Button></>
                    : <><Button onClick={onFinish} data-skip-match>Skip to result</Button><Button kind="kit" className="flex-1" onClick={() => { onNextRound(approach); }} data-next-round>Start round {count + 1}</Button></>}>
            <div className="lg:grid lg:grid-cols-2 lg:gap-10 pt-4">
                <div>
                    <Scoreboard home={farm.name} away={details.opponentName} p={p} o={o}><ShareBar p={p} o={o} /></Scoreboard>
                    <RoundStrip stats={stats} rounds={finished} current={playing ? count - 1 : count} />
                    {playing ? <Duels round={round} p={now.p} o={now.o} away={details.opponentName} /> : <Break state={state} goats={goats} approach={approach} setApproach={setApproach} onPlanSwap={onPlanSwap} />}
                </div>
                <div className="border-t border-line pt-4 lg:border-0 lg:pt-0"><Commentary lines={heard} /></div>
            </div>
        </FullScreen>
    );
};

// ---------- Afterwards ----------

const Ratings = ({ title, goats, best, kit }) => (
    <div><h3 className="heading pb-1">{title}</h3><ul>{goats.map((g, i) => <li key={i} className="flex items-center gap-3 py-2 border-t border-line"><Face goat={g} kit={kit} size={32} /><span className={`flex-1 ${best === g.name ? 'font-bold' : ''}`}>{g.name}</span><strong className={`figure text-[26px] ${best === g.name ? 'text-kit' : ''}`}>{g.rating.toFixed(1)}</strong></li>)}</ul></div>
);
const Report = ({ report, home, away }) => (
    <div data-report>
        <div className="py-4 flex items-center gap-4"><Face goat={report.best} kit={report.best.ours ? undefined : clubColour(away)} size={96} /><div><div className="font-bold text-kit">Goat of the match</div><div className="title text-[32px] mt-1">{report.best.name}</div><div className="text-mute mt-1">{report.best.rating.toFixed(1)} for {report.best.ours ? home : away}</div></div></div>
        <table className="w-full mb-5"><tbody>{report.stats.map((k, i) => { const [p, o] = report.rounds[i]; return <tr key={k} className="border-t border-line"><th scope="row" className="text-left font-medium py-2"><Icon name={k} className="inline-block mr-2 align-middle" />{EVENTS[k]} <span className="text-mute text-sm">{statName(k)}</span></th><td className={`text-right w-14 ${p >= o ? 'font-extrabold' : 'text-mute'}`}>{p}</td><td className={`text-right w-14 ${o >= p ? 'font-extrabold' : 'text-mute'}`}>{o}</td></tr>; })}</tbody></table>
        <div className="grid sm:grid-cols-2 gap-6"><Ratings title={home} goats={report.mine} best={report.best.ours ? report.best.name : null} /><Ratings title={away} kit={clubColour(away)} goats={report.theirs} best={report.best.ours ? null : report.best.name} /></div>
    </div>
);

export const MatchResult = ({ state, onFinish }) => {
    const { competition, farm } = state; const { win, pScore, oScore, report } = competition.matchResult; const { details } = competition;
    return (
        <FullScreen name="result" narrow label="Result" heading={<div className="flex items-center gap-4"><Icon name={win === 'player' ? 'matches' : win === 'draw' ? 'award-balancing-act' : 'trophy-wooden-spoon'} size={72} /><div><h2 className="title text-[48px]">{win === 'player' ? 'Won' : win === 'draw' ? 'Drew' : 'Lost'}</h2><p className="text-mute pt-2">{verdict(win, pScore, oScore)}</p></div></div>}
            footer={<Button kind="main" className="flex-1" onClick={onFinish}>Carry on</Button>}>
            <Scoreboard home={farm.name} away={details.opponentName} p={pScore} o={oScore} />
            {win === 'player' && pScore === oScore && <p className="pt-3">Level on points. The judges preferred your goats' manners, so you go through.</p>}
            {report && <Report report={report} home={farm.name} away={details.opponentName} />}
            <p className="text-mute pt-4">{details.title}{win === 'player' && competition.prize > 0 && `. Prize money: ${money(state.herder.style.id === 'C' ? competition.prize * 1.05 : competition.prize)}`}</p>
        </FullScreen>
    );
};

// A past match, opened from the results list
export const PastMatch = ({ match, farmName, onClose }) => (
    <Sheet name="past-match" title={`${match.pScore} to ${match.oScore}`} intro={`${match.opponent}. ${match.competitionName}, ${shortDate(match.date)}.`} onClose={onClose}><Report report={match.report} home={farmName} away={match.opponent} /></Sheet>
);
