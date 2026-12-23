import { useState } from 'react';
import { Button, Fact, Line, Section, Segments, Sheet } from '../components/Shared';
import { BUILDINGS, tacticalRoles, leagueStructure } from '../constants';
import { AWARDS } from '../awards';
import { buildingCost, getDifficulty } from '../rules';
import { money, nameSize, ordinal, plural } from '../format';

const TABS = [{ id: 'buildings', name: 'Buildings' }, { id: 'manager', name: 'Manager' }, { id: 'awards', name: 'Awards' }, { id: 'game', name: 'Game' }];

const Buildings = ({ state, onUpgrade }) => (
    <div className="lg:grid lg:grid-cols-2 lg:gap-x-10">
        {BUILDINGS.map(b => {
            const level = state.farm.buildings[b.id] || 1; const cost = buildingCost(b.baseCost, level); const full = level >= 10;
            return (
                <section key={b.id} data-building={b.id} className="py-3 border-t border-line grid grid-cols-[minmax(0,1fr)_auto] gap-3.5 items-center">
                    <div>
                        <div className="flex justify-between gap-2"><strong className="text-base">{b.name}</strong><span className="text-sm text-mute whitespace-nowrap">level {level}</span></div>
                        <div className="text-sm text-mute">{b.desc}</div>
                        <div className="flex gap-[3px] mt-2" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <span key={i} className={`flex-1 h-1.5 ${i < level ? 'bg-kit' : 'bg-line'}`} />)}</div>
                    </div>
                    <Button disabled={full || state.money < cost} onClick={() => onUpgrade(b.id, cost)} className="min-w-[104px] !px-2" aria-label={full ? `${b.name} is complete` : `Improve ${b.name} for ${money(cost)}`} data-upgrade>{full ? 'Complete' : money(cost)}</Button>
                </section>
            );
        })}
    </div>
);

const Rename = ({ what, value, onSave }) => {
    const [text, setText] = useState(null);
    if (text === null) return <Button onClick={() => setText(value)} data-rename={what}>Rename {what}</Button>;
    return (
        <form className="flex gap-2 w-full" onSubmit={e => { e.preventDefault(); if (text.trim()) onSave(text.trim()); setText(null); }}>
            <input aria-label={`New ${what} name`} value={text} onChange={e => setText(e.target.value)} className="field" data-rename-input={what} /><Button type="submit" kind="main">Save</Button>
        </form>
    );
};

const SeasonReview = ({ season, onClose }) => (
    <Sheet name="season-archive" title={`Season ${season.season || '?'}`} onClose={onClose}>
        <Line label="Finished" value={season.finalPosition ? ordinal(season.finalPosition) : '?'} />
        {season.promoRelStatus && season.promoRelStatus !== 'Retained' && <Line label="Outcome" value={season.promoRelStatus} />}
        <Line label="Won, drew, lost" value={`${season.wins || 0}, ${season.draws || 0}, ${season.losses || 0}`} />
        <Line label="Points scored" value={(season.PF || 0).toLocaleString('en-US')} /><Line label="Points conceded" value={(season.PA || 0).toLocaleString('en-US')} />
        <Line label="Score ratio" value={`${Number(season.awmp || 0).toFixed(1)}%`} />
        <Line label="Most valuable goat" value={season.MVP || 'None'} />
        <Line label="Shop and kit income" value={money(season.income ?? (season.shopIncome || 0) + (season.replicaKitIncome || 0))} />
        {season.taxAmount !== undefined && <Line label="Tax" value={money(season.taxAmount)} />}
    </Sheet>
);

const Manager = ({ state, onRenameTeam, onRenameManager, onOpenDice }) => {
    const [archive, setArchive] = useState(null);
    const { herder, record, farm, league } = state; const { stats } = herder;
    const best = Object.entries(record.goatAppearances || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None yet';
    const cost = Math.max(100000, Math.floor(state.money * 0.1)); const canRoll = !league.hasRolledDiceThisSeason && state.money >= cost && state.goats.length > 0;
    const skills = [['Tactical nous', stats.tacticalNous, 'Raises your team\'s match score'], ['Motivation', stats.motivation, 'Better scores and morale'], ['Scouting eye', stats.scouting, 'Pins down potential faster']];
    return (
        <div className="lg:grid lg:grid-cols-2 lg:gap-10 space-y-7 lg:space-y-0">
            <div className="space-y-7">
                <Section title={herder.name} side={`${herder.style.name}, ${getDifficulty(state).name} career`}>
                    <div className="border-t border-line pt-3">
                        <div className="flex justify-between text-sm mb-1.5"><strong>Level {stats.level}</strong><span className="text-mute">{stats.xp} of {stats.nextLevelXp} to level {stats.level + 1}</span></div>
                        <div className="h-2 bg-line rounded-sm overflow-hidden mb-3"><div className="h-full bg-kit" style={{ width: `${Math.min(100, (stats.xp / stats.nextLevelXp) * 100)}%` }} /></div>
                    </div>
                    {skills.map(([name, value, detail]) => <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 border-t border-line"><div><strong>{name}</strong><div className="text-sm text-mute">{detail}</div></div><span className="figure text-3xl">{value}</span></div>)}
                    {farm.formation && <Line label="Formation this season" value={farm.formation.map(r => tacticalRoles[r].name).join(', ')} />}
                    <div className="flex flex-wrap gap-2 pt-2 empty:hidden">
                        {record.totalMatches >= 100 && <Rename what="club" value={farm.name} onSave={onRenameTeam} />}
                        {record.wins >= 100 && <Rename what="manager" value={herder.name} onSave={onRenameManager} />}
                    </div>
                </Section>
                <Section title="Dice of Destiny">
                    <p className="text-mute border-t border-line pt-2.5">Mysterious benefactors will improve every stat of one goat if you roll a double. A double six takes all your money.</p>
                    <Button className="mt-3 w-full" disabled={!canRoll} onClick={onOpenDice} data-dice>{league.hasRolledDiceThisSeason ? 'Already rolled this season' : state.money < cost ? `You need ${money(cost)}` : `Roll the dice for ${money(cost)}`}</Button>
                </Section>
            </div>
            <div className="space-y-7">
                <Section title="Career record">
                    <div className="border-t border-line pt-3 grid grid-cols-3 gap-x-4 gap-y-4">
                        <Fact label="Matches" value={record.totalMatches} /><Fact label="W, D, L" value={`${record.wins}, ${record.draws}, ${record.losses}`} /><Fact label="Win rate" value={`${record.totalMatches ? Math.round(record.wins / record.totalMatches * 100) : 0}%`} />
                        <Fact label="Biggest win" value={record.biggestWinMargin || 0} /><Fact label="Biggest loss" value={record.biggestLossMargin || 0} /><Fact label="Goats used" value={Object.keys(record.goatAppearances || {}).length} />
                        <Fact label="Best win run" value={record.longestWinStreak || 0} /><Fact label="Worst losing run" value={record.longestLossStreak || 0} /><Fact label="Most used" value={best} />
                    </div>
                </Section>
                <Section title="Past seasons">
                    {(state.managerHistory || []).length === 0 && <p className="text-mute border-t border-line pt-2.5">Your first season is still being written.</p>}
                    {(state.managerHistory || []).map((s, i) => <button key={i} type="button" onClick={() => setArchive(s)} className="w-full flex justify-between gap-3 items-center min-h-[46px] border-t border-line hover:text-kit"><strong>Season {s.season}</strong><span className="text-mute">{s.finalPosition ? ordinal(s.finalPosition) : '?'}{s.promoRelStatus && s.promoRelStatus !== 'Retained' ? `, ${s.promoRelStatus.toLowerCase()}` : ''}</span></button>)}
                </Section>
            </div>
            {archive && <SeasonReview season={archive} onClose={() => setArchive(null)} />}
        </div>
    );
};

const Awards = ({ state }) => {
    const unlocked = Object.entries(state.record.managerAwards || {}); const total = Object.keys(AWARDS).length;
    return (
        <div className="lg:grid lg:grid-cols-2 lg:gap-10 space-y-7 lg:space-y-0">
            <Section title="Trophies" side={state.trophyCabinet.length || null}>
                {state.trophyCabinet.length === 0 && <p className="text-mute border-t border-line pt-2.5">The cabinet is empty, apart from a moth.</p>}
                {[...state.trophyCabinet].reverse().map((t, i) => <div key={i} className="flex justify-between gap-3 py-2 border-t border-line"><strong>{t.name}</strong><span className="text-mute">Season {t.season}</span></div>)}
            </Section>
            <Section title="Awards" side={`${unlocked.length} of ${total} found`}>
                <p className="text-mute border-t border-line py-2.5">Every award is a secret until you earn it.</p>
                {unlocked.map(([name, count]) => (
                    <div key={name} data-award={name} className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 py-2 border-t border-line">
                        <span className="text-2xl" aria-hidden="true">{AWARDS[name]?.icon || '🏆'}</span><div><strong>{name}</strong><div className="text-sm text-mute">{AWARDS[name]?.desc}</div></div>{count > 1 && <strong>{count} times</strong>}
                    </div>
                ))}
            </Section>
        </div>
    );
};

const Game = ({ onSave, onLoad, onNew }) => (
    <div className="lg:grid lg:grid-cols-2 lg:gap-10 space-y-7 lg:space-y-0">
        <Section title="Saves">
            <p className="text-mute border-t border-line py-2.5">The game saves itself as you play. Save here to keep a point you can go back to.</p>
            <div className="grid grid-cols-3 gap-2"><Button kind="main" onClick={onSave} data-game="save">Save</Button><Button onClick={onLoad} data-game="load">Load</Button><Button onClick={onNew} data-game="new">New game</Button></div>
        </Section>
        <Section title="About GHM2027">
            <p className="text-mute border-t border-line pt-2.5">A professional caprine management simulation. Climb five leagues, raise youngsters from the academy, and win the Goat World Cup.</p>
            <p className="mt-3">&copy; Barnaby Mollett, 2026</p>
            <p className="text-mute">Support: <a className="text-ink underline" href="mailto:barnaby@futurereferenced.com">barnaby@futurereferenced.com</a></p>
        </Section>
    </div>
);

export const ClubScreen = ({ state, tab, setTab, onUpgrade, onSave, onLoad, onNew, ...manager }) => {
    const league = leagueStructure.find(l => l.level === state.farm.leagueLevel);
    return (
        <div>
            <section className="bg-kit text-deep px-4 py-[18px] lg:rounded-lg lg:p-7">
                <h1 className="title !leading-[.95] break-words" style={nameSize(state.farm.name, 40)}>{state.farm.name}</h1>
                <p className="mt-2.5 font-semibold">{league.name}. {state.following.fans.toLocaleString('en-US')} fans. {plural(state.trophyCabinet.length, 'trophy').replace('trophys', 'trophies')}.{state.activeSponsor && ` Sponsored by ${state.activeSponsor}.`}</p>
            </section>
            <div className="px-4 lg:px-0 pt-4">
                <Segments label="Club sections" className="mb-5 lg:max-w-xl" options={TABS} value={tab} onChange={setTab} />
                {tab === 'buildings' && <Buildings state={state} onUpgrade={onUpgrade} />}
                {tab === 'manager' && <Manager state={state} {...manager} />}
                {tab === 'awards' && <Awards state={state} />}
                {tab === 'game' && <Game onSave={onSave} onLoad={onLoad} onNew={onNew} />}
            </div>
        </div>
    );
};
