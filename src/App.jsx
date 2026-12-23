import { useState, useEffect, useRef } from 'react';

import { beginMatch, playRound, endRound, planSwap } from './match';
import { startCompetition, generateOpponentRoster } from './engine';
import { createNewGame, startNextSeason, appointCaptain, changeKit, changePortrait } from './career';
import { checkGlobalAchievements, recalculateValue, applyTeamRename, isTeamNameTaken } from './utils';
import { LEAGUE_QUALITY, quickSalePrice } from './rules';
import { acceptOffer, askForMore, book, declineOffer, findListing, placeBid, quickSell, sendScout, setForSale } from './transfers';
import { continueGame, playDay, nextStop, isMatchPending } from './planner';
import { daysBetween } from './transfers';
import { worldCupTeams } from './constants';
import { kitRgb, money, plural, shortDate, weekday } from './format';
import { writeSave, readSave, SAVE_KEY, AUTOSAVE_KEY } from './save';

import { useIsWide } from './useIsWide';
import { KitContext } from './art/render';
import { Badge, Icon } from './components/Art';
import { Notification } from './components/Shared';
import { BidModal, RivalOfferModal } from './components/Haggle';
import { FormationModal, SeasonSummaryModal, SponsorshipModal, CaptainModal, DiceModal, WorldCupModal } from './components/Modals';
import { StartScreen } from './screens/Start';
import { Home } from './screens/Home';
import { HerdScreen, GoatPage, GoatActions } from './screens/Herd';
import { TrainingScreen } from './screens/Training';
import { MatchesScreen } from './screens/Matches';
import { ClubScreen } from './screens/Club';
import { PreMatch, LiveMatch, MatchResult } from './screens/MatchDay';

const NAV = [{ id: 'home', name: 'Home' }, { id: 'herd', name: 'Herd' }, { id: 'training', name: 'Training' }, { id: 'matches', name: 'Matches' }, { id: 'club', name: 'Club' }];

const NavButtons = ({ current, onOpen, wide }) => NAV.map(({ id, name }) => (
    <button key={id} type="button" data-nav={id} aria-current={current === id ? 'page' : undefined} onClick={() => onOpen(id)} className={`${wide ? 'min-h-[44px] px-3 flex items-center gap-2' : 'flex flex-col items-center justify-center gap-1 h-[60px] text-[13px]'} transition-colors ${current === id ? 'text-kit font-bold' : `${wide ? 'text-ink' : 'text-mute'} font-medium hover:text-ink`}`}>
        <Icon name={id} className={current === id ? '' : 'opacity-70'} />{name}
    </button>
));

// Continue plays days until something needs the player. While a match is waiting it opens the match.
const ContinueButton = ({ state, onContinue, wide }) => {
    const pending = isMatchPending(state); const next = nextStop(state); const days = next ? daysBetween(state.date, next.date) : 0;
    const detail = pending ? `vs ${state.competition.details.opponentName}` : !next ? '' : next.label ? next.label : days === 1 ? 'to tomorrow' : wide ? `to ${weekday(next.date)}` : `to ${weekday(next.date)}, ${plural(days, 'day')}`;
    return (
        <button type="button" onClick={onContinue} data-continue={pending ? 'match' : 'days'} className={`bg-ink hover:bg-white text-deep rounded-md flex items-center justify-between gap-3 min-h-[54px] px-[18px] ${wide ? 'min-h-[48px]' : 'w-full'}`}>
            <span className={`font-extrabold whitespace-nowrap ${wide ? '' : 'text-[19px]'}`} style={{ fontStretch: '116%' }}>{pending ? 'Play match' : 'Continue'}</span><span className="text-sm font-medium truncate">{detail}</span>
        </button>
    );
};

export default function App() {
    const [gameState, setGameState] = useState(null);
    const [screen, setScreen] = useState('home');
    const [herdTab, setHerdTab] = useState('mine');
    const [clubTab, setClubTab] = useState('buildings');
    const [viewing, setViewing] = useState(null); // the goat whose page is open
    const [stopNote, setStopNote] = useState(null); // why Continue stopped
    const [bidding, setBidding] = useState(null); // id of the goat being haggled over
    const [showDice, setShowDice] = useState(false);
    const [notification, setNotification] = useState({ message: null, type: null });
    const wide = useIsWide();

    useEffect(() => {
        const link = document.querySelector("link[rel~='icon']") || document.createElement('link'); link.type = 'image/svg+xml'; link.rel = 'icon'; link.href = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🐐</text></svg>'; document.head.appendChild(link);
    }, []);

    const noteTimer = useRef(null);
    const showNotification = (message, type = 'success') => { setNotification({ message, type }); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNotification({ message: null, type: null }), 4000); };

    // Autosave: write the game shortly after every change, and straight away when the tab is hidden or closed.
    const latestState = useRef(null);
    const autosaveFailed = useRef(false);
    useEffect(() => {
        latestState.current = gameState;
        if (!gameState) return;
        const timer = setTimeout(() => {
            const result = writeSave(gameState, AUTOSAVE_KEY);
            if (!result.ok && !autosaveFailed.current) { autosaveFailed.current = true; showNotification('Autosave failed: your browser blocked or ran out of storage', 'error'); }
        }, 500);
        return () => clearTimeout(timer);
    }, [gameState]);
    useEffect(() => {
        const flush = () => { if (latestState.current) writeSave(latestState.current, AUTOSAVE_KEY); };
        const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
        window.addEventListener('pagehide', flush);
        document.addEventListener('visibilitychange', onVisibility);
        return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', onVisibility); };
    }, []);
    
    // Moving around. Opening a goat keeps the place in the list behind it.
    const listScroll = useRef(0);
    const open = (id, tab) => {
        setViewing(null); setScreen(id);
        if (id === 'herd') setHerdTab(tab || 'mine');
        if (id === 'club') setClubTab(tab || 'buildings');
        window.scrollTo(0, 0);
    };
    const openGoat = (goat) => { listScroll.current = window.scrollY; setViewing(goat); requestAnimationFrame(() => window.scrollTo(0, 0)); };
    const closeGoat = () => { setViewing(null); requestAnimationFrame(() => window.scrollTo(0, listScroll.current)); };
    const resetView = () => { setViewing(null); setScreen('home'); setStopNote(null); setBidding(null); window.scrollTo(0, 0); };

    const handleContinue = () => {
        if (isMatchPending(gameState)) { setGameState(p => ({ ...p, competition: { ...p.competition, isActive: true } })); return; }
        const { state, reason } = continueGame(gameState);
        resetView(); setStopNote(reason?.text || null); setGameState(state);
    };
    const handleNextDay = () => { setStopNote(null); setGameState(playDay(gameState)); };

    const handleStartGame = (profile) => {
        resetView();
        setGameState(checkGlobalAchievements(createNewGame(profile)));
    };

    const handleSaveGame = () => {
        const result = writeSave(gameState);
        if (result.ok) showNotification('Saved!');
        else showNotification('Save failed: your browser blocked or ran out of storage', 'error');
    };
    const handleLoadGame = (key = SAVE_KEY) => {
        const { state, missing } = readSave(key);
        if (missing) { showNotification('No saved game found', 'error'); return; }
        if (!state) { showNotification('Load Error: the saved game could not be read', 'error'); return; }
        if (gameState && !window.confirm('Load your manual save? You will go back to the point where you last pressed Save.')) return;
        resetView();
        setGameState(checkGlobalAchievements(state)); showNotification('Loaded!');
    };
    const handleNewGame = () => {
        if (!window.confirm('Start a new game? Your current career is autosaved and can be continued from the start screen until the new game begins. Your manual save is kept.')) return;
        resetView();
        setGameState(null);
    };

    const handleDiceComplete = (d1, d2, goatId, cost) => {
        setGameState(p => {
            let newMoney = p.money - cost;
            let newsMsg = ''; let newGoats = [...p.goats]; let isDisaster = false;

            if (d1 === d2) {
                if (d1 === 6) {
                    newMoney = Math.min(0, newMoney); isDisaster = true; newsMsg = `🎲 DISASTER! Rolled Double 6. All funds lost!`;
                } else {
                    const buffAmount = d1 === 5 ? 2 : 1; const gIndex = newGoats.findIndex(g => g.id === goatId);
                    if (gIndex > -1) {
                        let goat = {...newGoats[gIndex], potential: {...newGoats[gIndex].potential}}; let attrsObj = {...goat.attributes};
                        Object.keys(attrsObj).forEach(attr => { attrsObj[attr] += buffAmount; goat.potential[attr] = Math.max(goat.potential[attr], attrsObj[attr]); });
                        goat.attributes = attrsObj; goat.value = recalculateValue(goat); newGoats[gIndex] = goat;
                        newsMsg = `🎲 SUCCESS! Double ${d1}. ${goat.name} gained +${buffAmount} to ALL attributes!`;
                    }
                }
            } else { newsMsg = `🎲 Rolled a ${d1} and a ${d2}. No effect. You lost the $${cost.toLocaleString()} fee.`; }

            return checkGlobalAchievements({ ...p, money: newMoney, goats: newGoats, league: { ...p.league, hasRolledDiceThisSeason: true }, news: [{ message: newsMsg, type: isDisaster ? 'bad' : d1===d2 ? 'good' : 'bad' }, ...p.news] });
        });
        setShowDice(false);
    };

    const handleUseTool = (goatId) => {
        setGameState(p => {
            if (!p.farm.inventory || p.farm.inventory.farmingTools <= 0) return p;
            const newGoats = [...p.goats]; const gIndex = newGoats.findIndex(g => g.id === goatId);
            if (gIndex === -1) return p;
            
            const goat = { ...newGoats[gIndex], attributes: { ...newGoats[gIndex].attributes }, potential: { ...newGoats[gIndex].potential } };
            const attrs = ['AGI', 'STA', 'STR', 'SPD', 'FOR', 'SEL', 'DIG', 'BRV', 'DIS', 'INT', 'MYL', 'MQL', 'WQL'];
            const buffAttrs = attrs.sort(() => 0.5 - Math.random()).slice(0, 3);
            buffAttrs.forEach(attr => { goat.attributes[attr] += 1; goat.potential[attr] = Math.max(goat.potential[attr], goat.attributes[attr]); });
            goat.value = recalculateValue(goat); newGoats[gIndex] = goat;

            return checkGlobalAchievements({ ...p, goats: newGoats, farm: { ...p.farm, inventory: { ...p.farm.inventory, farmingTools: p.farm.inventory.farmingTools - 1 } }, news: [{ message: `🛠️ Farming Tool Applied! ${goat.name} gained +1 to ${buffAttrs.join(', ')}.`, type: 'good' }, ...p.news] });
        });
    };

    const handleWorldCupConfirm = (country, selectedIds) => {
        setGameState(p => {
            let wc = { ...p.worldCup, playerCountry: country, playerSquadIds: selectedIds, isActive: true, stage: 'group', currentRound: 'Matchday 1' };
            let availableTeams = worldCupTeams.filter(t => t !== country).sort(() => 0.5 - Math.random());
            let groups = { A: [], B: [], C: [], D: [], E: [], F: [], G: [], H: [] };
            
            groups.A.push({ name: country, P:0, W:0, D:0, L:0, PF:0, PA:0, Pts:0 });
            for(let i=0; i<3; i++) groups.A.push({ name: availableTeams.pop(), P:0, W:0, D:0, L:0, PF:0, PA:0, Pts:0 });
            ['B','C','D','E','F','G','H'].forEach(g => { for(let i=0; i<4; i++) groups[g].push({ name: availableTeams.pop(), P:0, W:0, D:0, L:0, PF:0, PA:0, Pts:0 }); });
            
            wc.groups = groups;
            const mDate = new Date(p.date); mDate.setUTCDate(mDate.getUTCDate() + 5);
            wc.nextMatchDate = mDate; wc.nextOpponent = groups.A[1].name;

            return { ...p, needsWorldCupSetup: false, worldCup: wc, news: [{message: `🌍 The Goat World Cup begins! You are managing ${country}!`, type: 'good'}, ...p.news] };
        });
    };

    const update = (change) => setGameState(p => checkGlobalAchievements(change(p)));
    const handleSell = (goat) => { update(p => quickSell(p, goat.id)); closeGoat(); showNotification(`${goat.name} sold for ${money(quickSalePrice(goat))}`); };
    const handleBid = (id, amount) => {
        const goat = findListing(gameState, id); const { state, result, price } = placeBid(gameState, id, amount);
        setGameState(checkGlobalAchievements(state));
        if (result !== 'signed') return;
        setBidding(null); if (viewing) closeGoat();
        showNotification(price ? `Deal! ${goat.name} joins for ${money(price)}` : `${goat.name} joins the herd`);
    };
    // Strays are free, so there is nothing to haggle over
    const openBid = (goat) => (goat.listing.kind === 'stray' ? handleBid(goat.id, 0) : setBidding(goat.id));
    const handleAskMore = (amount) => {
        const { state, result, price } = askForMore(gameState, amount); const { name } = gameState.rivalOffer.goat;
        setGameState(checkGlobalAchievements(state));
        if (result === 'sold') showNotification(`Deal! ${name} sold for ${money(price)}`);
    };
    const handleUpgrade = (id, cost) => setGameState(p => checkGlobalAchievements({ ...p, money: p.money - cost, finance: book(p.finance, 'buildings', cost), farm: { ...p.farm, buildings: { ...p.farm.buildings, [id]: (p.farm.buildings[id] || 1) + 1 } } }));
    const handleTraining = (id, changes) => setGameState(p => ({ ...p, goats: p.goats.map(g => (id === null || g.id === id ? { ...g, ...changes } : g)) }));
    const handleExhibition = (c) => setGameState(p => {
        const quality = LEAGUE_QUALITY[p.farm.leagueLevel]; const { requiredGoats = 3, keyAttributes = ['AGI', 'STA', 'FOR'] } = c.details || {};
        return { ...p, competition: { id: 'exhibition', isActive: true, stage: 'select', prize: 0, details: { title: c.name, opponentName: `${c.name} All-Stars`, opponentQuality: quality, opponentRoster: generateOpponentRoster(quality, requiredGoats, p.goats), requiredGoats, keyAttributes } } };
    });
    const handleRenameTeam = (name) => {
        if (isTeamNameTaken(gameState, name)) { showNotification(`${name} is already the name of another team`, 'error'); return; }
        setGameState(p => applyTeamRename(p, name));
    };

    const toast = <Notification message={notification.message} type={notification.type} onDismiss={() => setNotification({ message: null })} />;
    if (!gameState) return <><StartScreen onStartGame={handleStartGame} onLoadGame={handleLoadGame} />{toast}</>;

    // Show the goat as it is now, wherever it is
    const owned = viewing && gameState.goats.find(g => g.id === viewing.id);
    const goat = owned || (viewing && findListing(gameState, viewing.id)) || viewing;
    const target = bidding && findListing(gameState, bidding);
    const actions = goat && <GoatActions key={goat.id} goat={goat} owned={!!owned} state={gameState} onTrain={() => open('training')} onSell={handleSell} onForSale={(g, on) => update(p => setForSale(p, g.id, on))} onBid={openBid} />;

    const { competition } = gameState;
    const setupDone = !gameState.needsWorldCupSetup && !gameState.needsFormationSelection && !gameState.needsCaptainSelection;
    const matchGoats = competition?.id === 'worldCup' ? gameState.goats.filter(g => gameState.worldCup.playerSquadIds.includes(g.id)) : gameState.goats;
    // One dialog at a time, most urgent first
    const settle = (lineup, forfeit = false) => setGameState(p => (p.competition?.stage === 'result' ? p : checkGlobalAchievements(startCompetition(p, lineup, forfeit))));
    const dialog = competition?.isActive && competition.stage === 'result' ? <MatchResult state={gameState} onFinish={() => setGameState(p => ({ ...p, competition: null }))} />
        : competition?.isActive && competition.stage === 'live' ? <LiveMatch key={competition.live.rounds.length} state={gameState} goats={matchGoats} onFinish={() => settle(null)}
            onRoundOver={() => setGameState(p => (p.competition?.live?.phase === 'playing' ? endRound(p) : p))}
            onNextRound={(approach) => setGameState(p => (p.competition?.live?.phase === 'break' ? playRound(p, approach) : p))}
            onPlanSwap={(slot, id) => setGameState(p => planSwap(p, slot, id))} />
        : competition?.isActive ? <PreMatch state={gameState} goats={matchGoats} wide={wide} onForfeit={() => settle({}, true)} onSkip={(lineup) => settle(lineup)}
            onStart={(lineup, talk, approach) => setGameState(p => (p.competition?.stage === 'select' ? playRound(beginMatch(p, lineup, talk), approach) : p))}
            onClose={() => setGameState(p => ({ ...p, competition: p.competition.id === 'exhibition' ? null : { ...p.competition, isActive: false } }))} />
        : gameState.needsWorldCupSetup ? <WorldCupModal goats={gameState.goats} playerCountry={gameState.worldCup?.playerCountry} onConfirm={handleWorldCupConfirm} />
        : !competition && gameState.needsFormationSelection ? <FormationModal current={gameState.farm.formation} onConfirm={(formation) => setGameState(p => ({ ...p, farm: { ...p.farm, formation }, needsFormationSelection: false }))} />
        : !competition && gameState.needsCaptainSelection && gameState.goats.length > 0 ? <CaptainModal goats={gameState.goats} captainId={gameState.farm.captainId} onConfirm={(id) => setGameState(p => appointCaptain(p, id))} />
        : gameState.rivalOffer ? <RivalOfferModal key={`${gameState.rivalOffer.goat.id}-${gameState.rivalOffer.patience}`} offer={gameState.rivalOffer} state={gameState} onAccept={() => update(acceptOffer)} onDecline={() => update(declineOffer)} onAskMore={handleAskMore} />
        : !competition && setupDone && gameState.seasonSummaryData ? <SeasonSummaryModal data={gameState.seasonSummaryData} onContinue={() => { resetView(); setGameState(p => checkGlobalAchievements(startNextSeason(p))); }} />
        : gameState.sponsorshipOffer ? <SponsorshipModal offer={gameState.sponsorshipOffer} onDecline={() => setGameState(p => ({ ...p, sponsorshipOffer: null }))}
            onAccept={() => setGameState(p => checkGlobalAchievements({ ...p, money: p.money + p.sponsorshipOffer.amount, finance: book(p.finance, 'sponsors', p.sponsorshipOffer.amount), activeSponsor: p.sponsorshipOffer.sponsorName, sponsorshipOffer: null, news: [{ message: `Signed sponsorship with ${p.sponsorshipOffer.sponsorName}!`, type: 'good' }, ...p.news] }))} />
        : target ? <BidModal key={`${target.id}-${target.listing.patience}`} goat={target} state={gameState} onBid={(amount) => handleBid(target.id, amount)} onClose={() => setBidding(null)} />
        : showDice ? <DiceModal goats={gameState.goats} funds={gameState.money} onClose={() => setShowDice(false)} onComplete={handleDiceComplete} /> : null;

    const page = screen === 'herd' ? <HerdScreen state={gameState} tab={herdTab} setTab={setHerdTab} onSelectGoat={openGoat} onBid={openBid} onSendScout={(id) => update(p => sendScout(p, id))} onNextDay={handleNextDay} canPlayDay={!isMatchPending(gameState)} />
        : screen === 'training' ? <TrainingScreen state={gameState} onSelectGoat={openGoat} onUpdate={handleTraining} onUpdateAll={(changes) => handleTraining(null, changes)} onUseTool={handleUseTool} />
        : screen === 'matches' ? <MatchesScreen state={gameState} onEnterExhibition={handleExhibition} />
        : screen === 'club' ? <ClubScreen state={gameState} tab={clubTab} setTab={setClubTab} onUpgrade={handleUpgrade} onSave={handleSaveGame} onLoad={() => handleLoadGame(SAVE_KEY)} onNew={handleNewGame} onRenameTeam={handleRenameTeam} onRenameManager={(name) => setGameState(p => ({ ...p, herder: { ...p.herder, name } }))} onChangePortrait={(id) => setGameState(p => changePortrait(p, id))} onChangeKit={(hex) => update(p => changeKit(p, hex))} onOpenDice={() => setShowDice(true)} />
        : <Home state={gameState} wide={wide} stopNote={stopNote} onOpen={open} onSelectGoat={openGoat} onEnterExhibition={handleExhibition} />;
    const backTo = { home: 'home', herd: herdTab === 'market' ? 'market' : 'herd', training: 'training' }[screen] || 'herd';

    return (
        <KitContext value={gameState.farm.kitColor || '#34D399'}><div className="min-h-dvh bg-ground text-ink" style={{ '--kit': kitRgb(gameState.farm.kitColor) }}>
            {wide ? (
                <header className="sticky top-0 z-30 bg-deep border-b border-line"><div className="max-w-[1440px] mx-auto px-8 py-3 flex items-center gap-6">
                    <strong className="title text-[26px] truncate flex items-center gap-2.5"><Badge name={gameState.farm.name} own size={36} />{gameState.farm.name}</strong><nav aria-label="Main" className="flex"><NavButtons current={screen} onOpen={open} wide /></nav>
                    <div className="ml-auto flex items-center gap-5 whitespace-nowrap"><span className="text-mute">{shortDate(gameState.date)}, season {gameState.league.seasonNumber}</span><strong>{money(gameState.money)}</strong><ContinueButton state={gameState} onContinue={handleContinue} wide /></div>
                </div></header>
            ) : (
                <header className="px-4 pt-[max(14px,env(safe-area-inset-top))] pb-3 flex justify-between gap-3 text-sm"><strong className="truncate flex items-center gap-2"><Badge name={gameState.farm.name} own />{gameState.farm.name}</strong><span className="text-mute whitespace-nowrap">{screen === 'home' ? `${shortDate(gameState.date)}, season ${gameState.league.seasonNumber}` : `${shortDate(gameState.date)}, ${money(gameState.money)}`}</span></header>
            )}
            <main className={wide ? 'max-w-[1440px] mx-auto px-8 py-7' : 'pb-[176px]'}>
                {goat && <><GoatPage goat={goat} state={gameState} owned={!!owned} backTo={backTo} onBack={closeGoat} onTrain={() => open('training')} />{wide && <div className="max-w-md ml-auto pt-6">{actions}</div>}</>}
                <div hidden={!!goat}>{page}</div>
            </main>
            {!wide && (
                <div className="fixed inset-x-0 bottom-0 z-30 bg-deep border-t border-line pb-[max(6px,env(safe-area-inset-bottom))]">
                    <div className="px-4 pt-2.5 pb-1">{actions || <ContinueButton state={gameState} onContinue={handleContinue} />}</div>
                    <nav aria-label="Main" className="grid grid-cols-5 px-2"><NavButtons current={screen} onOpen={open} /></nav>
                </div>
            )}
            {toast}{dialog}
        </div></KitContext>
    );
}
