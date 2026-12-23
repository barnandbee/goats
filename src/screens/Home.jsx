import { GrowthBar, Section, Fitness } from '../components/Shared';
import { Badge, Face, Icon } from '../components/Art';
import { LeagueTable, Results } from './Matches';
import { getAbility } from '../rules';
import { getFixtures, getNeeds, sortTable, bestThree, averageAbility, isMatchPending } from '../planner';
import { daysBetween } from '../transfers';
import { leagueStructure, trainingRegimes } from '../constants';
import { money, plural, weekday, newsText, describeGains, nameSize, potentialText } from '../format';

const Bar = ({ label, value, solid }) => (
    <div className="grid grid-cols-[116px_minmax(0,1fr)_40px] items-center gap-2.5 text-sm font-semibold">
        <span>{label}</span>
        <div className="h-3 bg-deep/15"><div className={`h-full border-2 border-deep ${solid ? 'bg-deep' : ''}`} style={{ width: `${Math.min(100, value * 2)}%` }} /></div>
        <span className="text-right font-extrabold">{value.toFixed(1)}</span>
    </div>
);

const FormGuide = ({ history }) => {
    const last = history.slice(0, 5).reverse();
    if (!last.length) return <span className="text-sm font-semibold">No matches played yet</span>;
    const words = { W: 'won', D: 'drew', L: 'lost' };
    return (
        <div className="flex gap-1.5" role="img" aria-label={`Last results: ${last.map(m => words[m.result]).join(', ')}`}>
            {last.map(m => <span key={m.id} className={`w-6 h-6 grid place-items-center rounded-[3px] text-[13px] font-extrabold ${m.result === 'W' ? 'bg-deep text-kit' : 'border-[1.5px] border-deep'}`}>{m.result}</span>)}
        </div>
    );
};

// What is at stake in the next match, in a sentence or two
const describeStakes = (state, match) => {
    if (match.id === 'worldCup') return `You are managing ${state.worldCup.playerCountry}.`;
    if (match.id === 'exhibition') return 'New fans and a farming tool for the winner.';
    if (match.id !== 'league') return 'Lose and you are out.';
    const table = sortTable(state.leagueTables[state.farm.leagueLevel]);
    const me = table.find(t => t.name === state.farm.name); const rival = table.find(t => t.name === match.opponent);
    if (!me || !rival) return '';
    if (me.P === 0) return 'First league match of the season.';
    const gap = rival.Pts - me.Pts;
    const standing = gap > 0 ? `They lead you by ${plural(gap, 'point')}.` : gap < 0 ? `You lead them by ${plural(-gap, 'point')}.` : 'You are level on points.';
    const best = Math.max(...table.filter(t => t !== me).map(t => t.Pts));
    if (table[0] !== me && me.Pts + 3 > best) return `${standing} Win and you could go top.`;
    return standing;
};

const NextMatch = ({ state, wide, onOpenMatches }) => {
    const pending = isMatchPending(state) ? state.competition : null;
    const fixture = getFixtures(state)[0];
    const match = pending
        ? { id: pending.id, competition: pending.details.title, round: null, opponent: pending.details.opponentName, strength: pending.details.opponentRoster ? averageAbility(pending.details.opponentRoster) : null }
        : fixture;
    if (!match) return <section className="bg-kit text-deep px-4 py-6 lg:rounded-lg lg:p-7"><h1 className="title text-[52px]">Season over</h1><p className="mt-2 font-semibold">The board is counting the hay.</p></section>;
    const days = pending ? 0 : daysBetween(state.date, match.date);
    const squad = match.id === 'worldCup' ? state.goats.filter(g => state.worldCup.playerSquadIds.includes(g.id)) : state.goats;
    return (
        <section className="bg-kit text-deep px-4 py-[18px] lg:rounded-lg lg:p-7 flex flex-col gap-3.5" data-next-match>
            <div className="flex justify-between gap-3 text-sm font-semibold">
                <span>{pending ? 'Today' : days === 1 ? 'Tomorrow' : `${weekday(match.date)}, ${plural(days, 'day')}`}</span>
                <span className="text-right">{match.round ? `${match.competition}, ${match.round.toLowerCase()}` : match.competition}</span>
            </div>
            <div className="flex items-center gap-3.5"><Badge name={match.opponent} size={72} /><h1 className="title !leading-[.8] break-words min-w-0" style={nameSize(match.opponent, 54, wide ? '210px' : '100vw - 122px')}>{match.opponent}</h1></div>
            <p className="text-base font-semibold">{describeStakes(state, match)}</p>
            <div className="flex flex-col gap-1.5">
                {squad.length > 0 && <Bar label="Your best three" value={averageAbility(bestThree(squad))} solid />}
                {match.strength !== null ? <Bar label="Their average" value={match.strength} /> : <p className="text-sm font-semibold">Their line-up is revealed on match day.</p>}
            </div>
            <div className="flex justify-between items-center gap-3"><FormGuide history={state.matchHistory || []} /><button type="button" onClick={onOpenMatches} className="font-bold underline min-h-[44px]">See the table</button></div>
        </section>
    );
};

const HerdTable = ({ goats, captainId, onSelectGoat }) => (
    <table className="w-full text-left">
        <thead><tr className="text-[13px] text-mute border-b border-line">{['Goat', 'Age', 'Ability', 'Potential', 'Fitness', 'Value'].map(h => <th key={h} scope="col" className={`font-medium pb-2 pr-3 last:pr-0 ${h === 'Potential' ? 'w-[30%]' : ''} last:text-right`}>{h}</th>)}</tr></thead>
        <tbody>
            {[...goats].sort((a, b) => getAbility(b) - getAbility(a)).map(g => (
                <tr key={g.id} className="border-b border-line last:border-0">
                    <th scope="row" className="py-1 pr-3"><button type="button" onClick={() => onSelectGoat(g)} className="font-bold text-left min-h-[44px] hover:text-kit flex items-center gap-2.5"><Face goat={g} size={32} />{g.name}{captainId === g.id && ' (C)'}</button></th>
                    <td className="pr-3">{g.age}</td><td className="pr-3 text-xl font-extrabold">{Math.round(getAbility(g))}</td>
                    <td className="pr-3"><GrowthBar goat={g} /><div className="text-[13px] text-mute mt-1">{potentialText(g)}</div></td>
                    <td className="pr-3 whitespace-nowrap"><Fitness value={g.condition} /></td><td className="text-right">{money(g.value)}</td>
                </tr>
            ))}
        </tbody>
    </table>
);

export const Home = ({ state, wide, stopNote, onOpen, onSelectGoat, onEnterExhibition }) => {
    const needs = getNeeds(state);
    const news = state.news.slice(0, 6);
    const trained = state.goats.filter(g => Object.keys(g.lastWeekGains || {}).length > 0);

    const needsYou = (
        <Section title="Needs you" side={needs.length ? null : 'Nothing right now'}>
            {stopNote && <p className="py-2.5 border-t border-line font-bold" data-stop-note>{stopNote}</p>}
            {needs.map(n => (
                <button key={n.id} type="button" data-need={n.id} onClick={() => (n.competition ? onEnterExhibition(n.competition) : onOpen(n.screen, n.tab))} className="w-full text-left grid grid-cols-[32px_minmax(0,1fr)_auto] gap-3 items-center py-2.5 border-t border-line group">
                    <Icon name={n.icon} size={32} />
                    <span><span className="block font-bold">{n.title}</span><span className="block text-sm text-mute">{n.detail}</span></span>
                    <span className="text-sm font-bold text-kit group-hover:underline">{n.action}</span>
                </button>
            ))}
        </Section>
    );
    const club = (
        <div className="border-y border-line py-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-mute">
            <button type="button" onClick={() => onOpen('club', 'buildings')} className="flex items-center gap-1.5 min-h-[44px] -my-2.5 hover:underline" data-open-money><Icon name="money" /><span className="sr-only">Money </span><strong className="text-ink">{money(state.money)}</strong></button><span className="flex items-center gap-1.5"><Icon name="fans" /><strong className="text-ink">{state.following.fans.toLocaleString('en-US')}</strong> fans</span><span className="flex items-center gap-1.5"><Icon name="herd" /><strong className="text-ink">{state.goats.length}</strong> goats</span>
        </div>
    );
    const newsList = (
        <Section title="News"><ul data-news>{news.map((n, i) => <li key={i} className={`py-2 border-t border-line ${i === 0 ? '' : 'text-mute'}`}>{newsText(n.message)}</li>)}</ul></Section>
    );

    if (!wide) return <div><NextMatch state={state} wide={wide} onOpenMatches={() => onOpen('matches')} /><div className="px-4 pt-4 space-y-5">{needsYou}{club}{newsList}</div></div>;

    const league = leagueStructure.find(l => l.level === state.farm.leagueLevel);
    return (
        <div className="grid gap-8 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)_minmax(0,320px)] grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
            <div className="space-y-7"><NextMatch state={state} wide={wide} onOpenMatches={() => onOpen('matches')} />{needsYou}{club}</div>
            <div className="space-y-7">
                <Section title="Herd"><HerdTable goats={state.goats} captainId={state.farm.captainId} onSelectGoat={onSelectGoat} /></Section>
                <Section title="Last week in training">
                    {trained.length === 0 ? <p className="text-mute border-t border-line pt-2.5">Coaches report every Monday.</p> : (
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-x-6 gap-y-4">
                            {trained.map(g => <div key={g.id} className="border-t border-line pt-2.5"><div className="font-bold">{g.name}</div><div className="text-sm text-mute">{trainingRegimes[g.trainingFocus]?.name}</div><div className="font-bold text-kit mt-1">{describeGains(g.lastWeekGains)}</div></div>)}
                        </div>
                    )}
                </Section>
            </div>
            <div className="space-y-7 col-span-2 xl:col-span-1">
                <Section title={league.name}><LeagueTable table={state.leagueTables[state.farm.leagueLevel]} farmName={state.farm.name} /></Section>
                {state.matchHistory?.length > 0 && <Section title="Results"><Results history={state.matchHistory.slice(0, 4)} farmName={state.farm.name} /></Section>}
                {newsList}
            </div>
        </div>
    );
};
