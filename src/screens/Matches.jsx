import { useState } from 'react';
import { Button, Section } from '../components/Shared';
import { Badge, Icon, PageTitle } from '../components/Art';
import { PastMatch } from './MatchDay';
import { calcAWMP } from '../utils';
import { leagueStructure } from '../constants';
import { getFixtures, sortTable, isMatchPending } from '../planner';
import { daysBetween } from '../transfers';
import { shortDate, plural, STAT_NAMES } from '../format';

const cell = 'py-2 border-b border-line text-right';
export const LeagueTable = ({ table, farmName, margins = false }) => (
    <table className="w-full text-[15px]" data-league-table>
        <thead><tr className="text-[13px] text-mute">
            <th scope="col" className="font-medium text-left pb-2 border-b border-line w-9">Pos</th><th scope="col" className="font-medium text-left pb-2 border-b border-line">Team</th>
            {['W', 'D', 'L'].map(h => <th key={h} scope="col" className="font-medium text-right pb-2 border-b border-line w-8">{h}</th>)}
            {margins && <th scope="col" className="font-medium text-right pb-2 border-b border-line w-20 hidden sm:table-cell">Score ratio</th>}
            <th scope="col" className="font-medium text-right pb-2 border-b border-line w-12 pr-1.5">Pts</th>
        </tr></thead>
        <tbody>
            {sortTable(table).map((t, i) => {
                const mine = t.name === farmName ? 'bg-kit text-deep font-extrabold' : '';
                return (
                    <tr key={t.id ?? t.name} className="[&:last-child>*]:border-0">
                        <td className={`${cell} !text-left pl-1.5 ${mine}`}>{i + 1}</td><th scope="row" className={`${cell} !text-left ${mine || 'font-medium'}`}><span className="flex items-center gap-2"><Badge name={t.name} own={t.name === farmName} />{t.name}</span></th>
                        <td className={`${cell} ${mine}`}>{t.W}</td><td className={`${cell} ${mine}`}>{t.D}</td><td className={`${cell} ${mine}`}>{t.L}</td>
                        {margins && <td className={`${cell} hidden sm:table-cell ${mine || 'text-mute'}`}>{calcAWMP(t).toFixed(0)}%</td>}
                        <td className={`${cell} font-extrabold pr-1.5 ${mine}`}>{t.Pts}</td>
                    </tr>
                );
            })}
        </tbody>
    </table>
);

const RESULT = { W: 'Won', D: 'Drew', L: 'Lost' };
// Recent matches open a full report
export const Results = ({ history, farmName }) => {
    const [open, setOpen] = useState(null);
    return (
        <>
            <ul>
                {history.map(m => {
                    const row = 'w-full text-left grid grid-cols-[40px_24px_minmax(0,1fr)_auto] gap-2 py-2';
                    const content = <><strong className={m.result === 'W' ? 'text-kit' : 'text-mute'}>{RESULT[m.result]}</strong><Badge name={m.opponent} /><span>{m.opponent} <span className="text-mute text-sm block">{m.competitionName}, {shortDate(m.date)}</span></span><strong className={`whitespace-nowrap ${m.report ? 'underline underline-offset-4' : ''}`}>{m.pScore} to {m.oScore}</strong></>;
                    return <li key={m.id} className="border-t border-line">{m.report ? <button type="button" className={`${row} hover:bg-panel`} onClick={() => setOpen(m)} data-past-match>{content}</button> : <div className={row}>{content}</div>}</li>;
                })}
            </ul>
            {open && <PastMatch match={open} farmName={farmName} onClose={() => setOpen(null)} />}
        </>
    );
};

const CUP_ICONS = { 'Goat Association Cup': 'trophy-goat-association-cup', 'Champions Bleat': 'trophy-european-champion', 'Goat World Cup': 'trophy-world-cup-winner' };
const cupStatus = (state) => {
    const rows = [];
    const { nationalCup: cup, championsBleat: bleat, worldCup, league } = state;
    const won = (name) => state.trophyCabinet.some(t => t.season === league.seasonNumber && t.name === name);
    rows.push(['Goat Association Cup', cup.isActive ? cup.currentRound : won('Goat Association Cup') ? 'Won' : cup.nextOpponent ? 'Knocked out' : 'Leagues 1 to 4 only']);
    rows.push(['Champions Bleat', bleat.isActive ? bleat.currentRound : won('European Champion') ? 'Won' : 'Win League 1 to qualify']);
    rows.push(['Goat World Cup', worldCup.isActive ? worldCup.currentRound : 'Every four seasons']);
    return rows;
};

export const MatchesScreen = ({ state, onEnterExhibition }) => {
    const [allResults, setAllResults] = useState(false);
    const fixtures = getFixtures(state);
    const league = leagueStructure.find(l => l.level === state.farm.leagueLevel);
    const history = state.matchHistory || [];
    const pending = isMatchPending(state);
    const group = state.worldCup?.isActive && state.worldCup.stage === 'group' ? state.worldCup.groups?.A : null;
    const upcoming = (state.scheduledCompetitions || []).map(c => ({ ...c, days: daysBetween(state.date, c.date) })).filter(c => c.days >= 0).sort((a, b) => a.days - b.days);

    return (
        <div className="px-4 lg:px-0">
            <PageTitle icon="matches" className="pt-1 pb-4">Matches</PageTitle>
            <div className="lg:grid lg:grid-cols-2 lg:gap-10 space-y-7 lg:space-y-0">
                <div className="space-y-7">
                    {fixtures.length > 0 && (
                        <div className="grid grid-cols-2 gap-2" data-fixtures>
                            {fixtures.map((f, i) => (
                                <div key={f.id} className={`rounded-md px-3 py-2.5 ${i === 0 ? 'bg-kit text-deep' : 'bg-panel'} ${fixtures.length % 2 && i === 0 ? 'col-span-2' : ''}`}>
                                    <div className={`text-sm ${i === 0 ? 'font-semibold' : 'text-mute'}`}>{shortDate(f.date)}, {f.id === 'league' ? 'League' : `${f.competition} ${f.round?.toLowerCase()}`}</div>
                                    <div className="text-lg leading-tight font-extrabold mt-1.5 flex items-center gap-2"><Badge name={f.opponent} />{f.opponent}</div>
                                </div>
                            ))}
                        </div>
                    )}
                    <Section title={league.name} side={`Season ${state.league.seasonNumber}`}>
                        <LeagueTable table={state.leagueTables[state.farm.leagueLevel]} farmName={state.farm.name} margins />
                        <p className="text-[13px] text-mute mt-2">{[state.farm.leagueLevel > 1 && 'First place goes up.', state.farm.leagueLevel < 5 && 'Last place goes down.', 'Level teams are split by points scored against points conceded.'].filter(Boolean).join(' ')}</p>
                    </Section>
                    {group && <Section title="World Cup group A"><LeagueTable table={group} farmName={state.worldCup.playerCountry} /></Section>}
                </div>
                <div className="space-y-7">
                    {history.length > 0 && (
                        <Section title="Results">
                            <Results history={allResults ? history : history.slice(0, 5)} farmName={state.farm.name} />
                            {history.length > 5 && <Button kind="quiet" className="w-full mt-2" onClick={() => setAllResults(!allResults)}>{allResults ? 'Show fewer' : `Show all ${history.length}`}</Button>}
                        </Section>
                    )}
                    <Section title="Cups">{cupStatus(state).map(([name, status]) => <div key={name} className="flex justify-between gap-3 py-2 border-t border-line"><span className="font-bold flex items-center gap-2"><Icon name={CUP_ICONS[name]} />{name}</span><span className="text-mute text-right">{status}</span></div>)}</Section>
                    <Section title="Exhibitions">
                        {upcoming.length === 0 && <p className="text-mute border-t border-line pt-2">None left this season.</p>}
                        {upcoming.map(c => (
                            <div key={c.id} className="py-3 border-t border-line grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
                                <div><div className="font-bold">{c.name}</div><div className="text-sm text-mute">{shortDate(c.date)}, {c.days === 0 ? 'today' : `in ${plural(c.days, 'day')}`}. {plural(c.details.requiredGoats, 'goat')}, tested on {c.details.keyAttributes.map(k => (STAT_NAMES[k] || k).toLowerCase()).join(', ')}.</div></div>
                                {c.days === 0 && <Button kind="kit" disabled={pending} onClick={() => onEnterExhibition(c)} data-enter-exhibition>Enter</Button>}
                            </div>
                        ))}
                        <p className="text-[13px] text-mute">Win one for new fans and a farming tool.</p>
                    </Section>
                </div>
            </div>
        </div>
    );
};
