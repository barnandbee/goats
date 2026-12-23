import { useState } from 'react';
import { Button, Fact, Line, Section, Segments, Sheet } from '../components/Shared';
import { Badge, Icon, ManagerFace } from '../components/Art';
import { KitPicker, PortraitPicker } from '../components/Pickers';
import { RESTYLE_SEASONS, canPickPortrait, canRestyle } from '../career';
import { awardIcon, trophyIcon } from '../art/render';
import { BUILDINGS, tacticalRoles, leagueStructure } from '../constants';
import { AWARDS } from '../awards';
import { DEBT_WEEKS, buildingCost, getDifficulty } from '../rules';
import { hasWages, wageBill, weeklySales } from '../transfers';
import { money, nameSize, ordinal, plural } from '../format';

const TABS = [{ id: 'buildings', name: 'Money' }, { id: 'manager', name: 'Manager' }, { id: 'awards', name: 'Awards' }, { id: 'game', name: 'Game' }];

// Where the money comes from and goes, this season
const Accounts = ({ state }) => {
    const sales = weeklySales(state); const wages = wageBill(state); const paying = hasWages(state); const left = sales.shop + sales.kits - wages;
    const { season: a, debtWeeks } = state.finance; const weeks = left < 0 && state.money > 0 ? Math.floor(state.money / -left) : null;
    const rows = [['Prizes', a.prizes], ['Sponsors', a.sponsors], ['Shop', a.shop], ['Kits', a.kits], ['Goats sold', a.sold], ['Wages', -a.wages], ['Goats bought', -a.bought], ['Scouting trips', -a.scouts], ['Buildings', -a.buildings]].filter(([, n]) => n);
    const outlook = !paying ? 'Your goats start expecting wages next season.' : state.money < 0 ? `The club is in debt. ${debtWeeks ? `The board sells a goat in ${plural(Math.max(1, DEBT_WEEKS - debtWeeks), 'week')} unless you clear it.` : 'Clear it by Monday and nobody needs to know.'}`
        : left >= 0 ? 'The shop and kits cover the wages. Anything you win is yours to spend.' : weeks > 20 ? 'Prizes make up the rest of the wages, and there is plenty in the bank.' : `Prizes have to make up the rest of the wages. Without a win, the money lasts about ${plural(weeks, 'week')}.`;
    return (
        <Section title="Money" side="paid every Monday" className="pb-7">
            <div className="border-t border-line py-3 flex flex-wrap justify-between gap-x-5 gap-y-3" data-accounts>
                <Fact label="In the bank" value={money(state.money)} /><Fact label="Shop and kits a week" value={money(sales.shop + sales.kits)} /><Fact label="Wages a week" value={money(wages)} />
            </div>
            <p className="border-t border-line py-2.5 flex items-center gap-3"><Icon name="wages" size={48} />{outlook}</p>
            {rows.length > 0 && <div className="lg:grid lg:grid-cols-3 lg:gap-x-10" aria-label="This season so far">{rows.map(([label, n]) => <Line key={label} label={label} value={money(n)} />)}</div>}
        </Section>
    );
};

const Buildings = ({ state, onUpgrade }) => (
    <div className="lg:grid lg:grid-cols-2 lg:gap-x-10">
        {BUILDINGS.map(b => {
            const level = state.farm.buildings[b.id] || 1; const cost = buildingCost(b.baseCost, level); const full = level >= 10;
            return (
                <section key={b.id} data-building={b.id} className="py-3 border-t border-line grid grid-cols-[48px_minmax(0,1fr)_auto] gap-3.5 items-center">
                    <Icon name={b.id} size={48} />
                    <div>
                        <div className="flex justify-between gap-2"><strong className="text-base">{b.name}</strong><span className="text-sm text-mute whitespace-nowrap">level {level}</span></div>
                        <div className="text-sm text-mute">{b.desc}</div>
                        <div className="flex gap-[3px] mt-2" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <span key={i} className={`flex-1 h-1.5 ${i < level ? 'bg-kit' : 'bg-line'}`} />)}</div>
                    </div>
                    <Button disabled={full || state.money < cost} onClick={() => onUpgrade(b.id, cost)} className="min-w-[92px] !px-2" aria-label={full ? `${b.name} is complete` : `Improve ${b.name} for ${money(cost)}`} data-upgrade>{full ? 'Complete' : money(cost)}</Button>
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

// Things about the club you can change, and when the rest unlock
const Style = ({ state, onRenameTeam, onRenameManager, onChangePortrait, onChangeKit }) => {
    const [picking, setPicking] = useState(null); const { herder, record, farm } = state;
    const seasons = `After ${RESTYLE_SEASONS} seasons`; const toggle = (what) => setPicking(picking === what ? null : what);
    const change = (what) => <Button onClick={() => toggle(what)} aria-expanded={picking === what} data-restyle={what}>{picking === what ? 'Done' : 'Change'}</Button>;
    const rows = [
        { id: 'portrait', name: 'Your picture', open: canPickPortrait(state), when: seasons, button: change('portrait'), panel: <PortraitPicker value={herder.portrait} kit={farm.kitColor} onPick={(id) => { onChangePortrait(id); if (!canRestyle(state)) setPicking(null); }} /> },
        { id: 'kit', name: 'Kit colour', open: canRestyle(state), when: seasons, button: change('kit'), panel: <KitPicker value={farm.kitColor} onPick={onChangeKit} /> },
        { id: 'club', name: 'Club name', open: record.totalMatches >= 100, when: 'After 100 matches', button: <Rename what="club" value={farm.name} onSave={onRenameTeam} /> },
        { id: 'manager', name: 'Your name', open: record.wins >= 100, when: 'After 100 wins', button: <Rename what="manager" value={herder.name} onSave={onRenameManager} /> }
    ];
    return (
        <Section title="Make it yours">
            {rows.map(r => <div key={r.id} className="border-t border-line py-2 space-y-3" data-style={r.id}><div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-1 min-h-[46px]"><strong>{r.name}</strong>{r.open ? r.button : <span className="text-mute flex items-center gap-2">{r.when}<Icon name="locked" className="opacity-60" /></span>}</div>{r.open && picking === r.id && r.panel}</div>)}
        </Section>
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

const Manager = ({ state, onOpenDice, ...style }) => {
    const [archive, setArchive] = useState(null);
    const { herder, record, farm, league } = state; const { stats } = herder;
    const best = Object.entries(record.goatAppearances || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None yet';
    const cost = Math.max(100000, Math.floor(state.money * 0.1)); const canRoll = !league.hasRolledDiceThisSeason && state.money >= cost && state.goats.length > 0;
    const skills = [['nous', 'Tactical nous', stats.tacticalNous, 'Raises your team\'s match score'], ['motivation', 'Motivation', stats.motivation, 'Better scores and morale'], ['scouting', 'Scouting eye', stats.scouting, 'Judges potential and opponents']];
    return (
        <div className="lg:grid lg:grid-cols-2 lg:gap-10 space-y-7 lg:space-y-0">
            <div className="space-y-7">
                <Section title={herder.name} side={`${herder.style.name}, ${getDifficulty(state).name} career`}>
                    <div className="border-t border-line py-3 flex items-center gap-4"><ManagerFace portrait={herder.portrait} size={96} /><div className="flex-1">
                        <div className="flex flex-wrap justify-between gap-x-3 text-sm mb-1.5"><strong>Level {stats.level}</strong><span className="text-mute">{stats.xp} of {stats.nextLevelXp} to level {stats.level + 1}</span></div>
                        <div className="h-2 bg-line rounded-sm overflow-hidden"><div className="h-full bg-kit" style={{ width: `${Math.min(100, (stats.xp / stats.nextLevelXp) * 100)}%` }} /></div>
                    </div></div>
                    {skills.map(([icon, name, value, detail]) => <div key={name} className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 py-2 border-t border-line"><Icon name={icon} size={48} /><div><strong>{name}</strong><div className="text-sm text-mute">{detail}</div></div><span className="figure text-[40px]">{value}</span></div>)}
                    {farm.formation && <Line label="Formation this season" value={farm.formation.map(r => tacticalRoles[r].name).join(', ')} />}
                </Section>
                <Style state={state} {...style} />
                <Section title="Dice of Destiny">
                    <p className="text-mute border-t border-line pt-2.5 flex items-center gap-3"><Icon name="dice" size={48} />Mysterious benefactors will improve every stat of one goat if you roll a double. A double six takes all your money.</p>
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

const Tile = ({ icon, name, children, count, ...rest }) => (
    <li className="bg-panel rounded-md p-3 flex flex-col items-center text-center gap-2 relative" {...rest}>
        <Icon name={icon} size={72} /><strong className="leading-tight">{name}</strong><span className="text-[13px] text-mute leading-snug">{children}</span>
        {count > 1 && <span className="figure absolute top-1.5 right-2 text-[26px] text-kit" aria-label={`${count} times`}>x{count}</span>}
    </li>
);
const tiles = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2';
const Awards = ({ state }) => {
    const unlocked = Object.entries(state.record.managerAwards || {}); const total = Object.keys(AWARDS).length; const hidden = Math.max(0, total - unlocked.length);
    const trophies = new Map(); state.trophyCabinet.forEach(t => trophies.set(t.name, [...(trophies.get(t.name) || []), t.season]));
    return (
        <div className="space-y-8">
            <Section title="Trophies" side={state.trophyCabinet.length || null}>
                {trophies.size === 0 && <p className="text-mute border-t border-line pt-2.5">The cabinet is empty, apart from a moth.</p>}
                <ul className={tiles} data-trophies>{[...trophies].reverse().map(([name, seasons]) => <Tile key={name} icon={trophyIcon(name)} name={name} count={seasons.length}>{seasons.length > 1 ? 'Seasons' : 'Season'} {seasons.slice(-6).join(', ')}</Tile>)}</ul>
            </Section>
            <Section title="Awards" side={`${unlocked.length} of ${total} found`}>
                <ul className={tiles}>{unlocked.map(([name, count]) => <Tile key={name} data-award={name} icon={awardIcon(name)} name={name} count={count}>{AWARDS[name]?.desc}</Tile>)}</ul>
                {hidden > 0 && <><p className="text-mute py-3">Every award is a secret until you earn it. {hidden} to go.</p><div className="flex flex-wrap gap-2" aria-hidden="true">{Array.from({ length: hidden }, (_, i) => <span key={i} className="bg-panel rounded-md p-2.5"><Icon name="locked" size={24} className="opacity-60" /></span>)}</div></>}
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
            <section className="bg-kit text-deep px-4 py-[18px] lg:rounded-lg lg:p-7 flex items-center gap-4">
                <Badge name={state.farm.name} own size={72} />
                <div className="min-w-0"><h1 className="title !leading-[.8] break-words" style={nameSize(state.farm.name, 50, '100vw - 120px')}>{state.farm.name}</h1>
                <p className="mt-2 font-semibold">{league.name}. {state.following.fans.toLocaleString('en-US')} fans. {plural(state.trophyCabinet.length, 'trophy').replace('trophys', 'trophies')}.{state.activeSponsor && ` Sponsored by ${state.activeSponsor}.`}</p></div>
            </section>
            <div className="px-4 lg:px-0 pt-4">
                <Segments label="Club sections" className="mb-5 lg:max-w-xl" options={TABS} value={tab} onChange={setTab} />
                {tab === 'buildings' && <><Accounts state={state} /><Buildings state={state} onUpgrade={onUpgrade} /></>}
                {tab === 'manager' && <Manager state={state} {...manager} />}
                {tab === 'awards' && <Awards state={state} />}
                {tab === 'game' && <Game onSave={onSave} onLoad={onLoad} onNew={onNew} />}
            </div>
        </div>
    );
};
