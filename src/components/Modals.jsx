import { useState } from 'react';
import { Button, Fitness, GoatOption, GrowthBar, Line, Segments, Sheet } from './Shared';
import { Face } from './Art';
import { tacticalRoles, worldCupTeams } from '../constants';
import { getAbility } from '../rules';
import { money, ordinal, potentialText } from '../format';

const byAbility = (goats) => [...goats].sort((a, b) => getAbility(b) - getAbility(a));

export const FormationModal = ({ current, onConfirm }) => {
    const [slots, setSlots] = useState(current?.length === 3 ? current : [null, null, null]);
    const roles = ['vanguard', 'anchor', 'scout'].map(id => tacticalRoles[id]);
    return (
        <Sheet name="formation" icon="scout" title="Formation" intro="Three roles for the whole season. You can't change them until next year." footer={<Button kind="kit" className="w-full" disabled={slots.some(s => !s)} onClick={() => onConfirm(slots)}>Set formation</Button>}>
            <div className="space-y-3">{slots.map((slot, i) => <div key={i}><div className="flex justify-between gap-3 text-sm pb-1.5"><strong>Place {i + 1}</strong><span className="text-mute">{slot ? tacticalRoles[slot].desc : 'Choose a role'}</span></div><Segments label={`Role for place ${i + 1}`} options={roles} value={slot} onChange={r => setSlots(slots.map((s, j) => (j === i ? r : s)))} /></div>)}</div>
            <p className="text-sm text-mute mt-4">Each match tests three stats. A goat in a role that covers one of them scores 20% more on it.</p>
        </Sheet>
    );
};

export const CaptainModal = ({ goats, captainId, onConfirm }) => {
    const [selected, setSelected] = useState(goats.some(g => g.id === captainId) ? captainId : null);
    return (
        <Sheet name="captain" icon="captain" title="Captain" intro="Your captain gains 2 points in one stat for good, and the team plays 3% better alongside them." footer={<Button kind="kit" className="w-full" disabled={!selected} onClick={() => onConfirm(selected)}>Name captain</Button>}>
            <div className="space-y-2">{byAbility(goats).map(g => <GoatOption key={g.id} goat={g} on={selected === g.id} onPick={() => setSelected(g.id)}><span className="block text-sm text-mute">Age {g.age}, {g.traits.map(t => t.name).join(', ')}</span></GoatOption>)}</div>
        </Sheet>
    );
};

const OfferGoat = ({ goat, label }) => (
    <div className="py-3 border-t border-line space-y-1.5"><div className="flex items-center gap-4 pb-1"><Face goat={goat} size={64} rated /><span><span className="text-sm text-mute block">{label}</span><strong className="text-base">{goat.name}</strong></span></div><GrowthBar goat={goat} /><div className="flex justify-between text-sm text-mute"><span>{potentialText(goat)}</span><span>age {goat.age}</span><span>{money(goat.value)}</span></div></div>
);
export const RivalOfferModal = ({ offer, onAccept, onDecline }) => {
    if (offer.type === 'forced') return (
        <Sheet name="offer" icon="letter" title="The board has sold a goat" intro={`${offer.rivalName} offered ${money(offer.price)} for ${offer.goat.name}. The board said yes before you had finished your tea.`} footer={<Button kind="main" className="w-full" onClick={onAccept} data-offer="accept">Take the money</Button>}><OfferGoat goat={offer.goat} label="Leaving" /></Sheet>
    );
    const trade = offer.type === 'trade';
    return (
        <Sheet name="offer" icon="letter" title={trade ? 'Swap offer' : `${money(offer.price)} bid`} intro={trade ? `${offer.rivalName} want to swap goats.` : `${offer.rivalName} want to buy ${offer.goat.name}. Selling straight away would pay ${money(offer.goat.value * 0.6)}.`}
            footer={<><Button className="flex-1" onClick={onDecline} data-offer="decline">Turn down</Button><Button kind="kit" className="flex-1" onClick={onAccept} data-offer="accept">{trade ? 'Swap' : 'Sell'}</Button></>}>
            <OfferGoat goat={offer.goat} label="You give" />{trade && <OfferGoat goat={offer.tradeGoat} label="You get" />}
            <p className="text-sm text-mute pt-3 border-t border-line">Turning them down costs {offer.goat.name} some morale.</p>
        </Sheet>
    );
};

export const SponsorshipModal = ({ offer, onAccept, onDecline }) => (
    <Sheet name="sponsor" icon="sponsor" title={`${money(offer.amount)} sponsorship`} intro={`${offer.sponsorName} would like their name on your goats for the season.`} footer={<><Button className="flex-1" onClick={onDecline} data-offer="decline">Turn down</Button><Button kind="kit" className="flex-1" onClick={onAccept} data-offer="accept">Sign</Button></>}>
        <p className="text-mute">You are paid now. Herds with better milk and wool attract bigger offers.</p>
    </Sheet>
);

export const SeasonSummaryModal = ({ data, onContinue }) => {
    const moved = data.promoRelStatus && data.promoRelStatus !== 'Retained' ? data.promoRelStatus : null;
    return (
        <Sheet name="season" icon={moved === 'Promoted' || data.finalPosition === 1 ? 'matches' : moved ? 'trophy-wooden-spoon' : 'club'} title={moved ? `${moved}!` : `Season ${data.season} complete`} intro={moved ? `Season ${data.season} is over, and so is your time in this league.` : 'The board has read your report. Most of it.'} footer={<Button kind="kit" className="w-full" onClick={onContinue}>Start next season</Button>}>
            <div className="bg-kit text-deep rounded-md p-4 flex justify-between items-end gap-4 mb-3"><div><div className="font-semibold">You finished</div><div className="title text-[60px] mt-1">{ordinal(data.finalPosition)}</div></div><div className="text-right font-bold">{data.wins} won<br />{data.draws} drawn<br />{data.losses} lost</div></div>
            <Line label="Shop income" value={money(data.shopIncome)} /><Line label="Replica kits" value={money(data.replicaKitIncome)} /><Line label="Money before tax" value={money(data.preTaxMoney)} /><Line label={`Tax at ${data.taxPct}%`} value={money(data.taxAmount)} />
            {data.MVP && <Line label="Most valuable goat" value={data.MVP} />}
            <p className="text-mute border-t border-line pt-3">{data.taxNote}</p>
        </Sheet>
    );
};

const Die = ({ value }) => <span className={`w-24 h-24 rounded-xl bg-ink text-deep grid place-items-center figure text-[80px] ${value ? '' : 'animate-spin'}`}>{value || '?'}</span>;
export const DiceModal = ({ goats, funds, onClose, onComplete }) => {
    const cost = Math.max(100000, Math.floor(funds * 0.10));
    const [goatId, setGoatId] = useState(null);
    const [rolling, setRolling] = useState(false);
    const [result, setResult] = useState(null);
    const roll = () => {
        setRolling(true);
        setTimeout(() => {
            const d1 = Math.floor(Math.random() * 6) + 1; const d2 = Math.floor(Math.random() * 6) + 1;
            setResult({ d1, d2 });
            setTimeout(() => onComplete(d1, d2, goatId, cost), 3500); // time to take in the result
        }, 1500);
    };
    const outcome = !result ? 'Rolling...' : result.d1 !== result.d2 ? 'No match. The fee is gone.' : result.d1 === 6 ? 'Double six. All your money is gone.' : `Double ${result.d1}! Every stat goes up.`;
    if (rolling) return <Sheet name="dice" title="Dice of Destiny"><div className="flex justify-center gap-5 py-6"><Die value={result?.d1} /><Die value={result?.d2} /></div><p className="text-center text-lg font-bold pb-4" role="status">{outcome}</p></Sheet>;
    return (
        <Sheet name="dice" icon="dice" title="Dice of Destiny" intro={`One roll costs ${money(cost)}.`} onClose={onClose} footer={<Button kind="kit" className="w-full" disabled={!goatId || funds < cost} onClick={roll}>Roll dice</Button>}>
            <Line label="Double 1 to 4" value="1 point on every stat" /><Line label="Double 5" value="2 points on every stat" /><Line label="Double 6" value="You lose all your money" /><Line label="Anything else" value="You lose the fee" />
            <label className="block pt-3 border-t border-line"><span className="font-bold block pb-2">Which goat?</span>
                <select className="field font-bold" value={goatId ?? ''} onChange={e => setGoatId(goats.find(g => String(g.id) === e.target.value)?.id ?? null)}><option value="" disabled>Choose a goat</option>{goats.map(g => <option key={g.id} value={g.id}>{g.name} ({Math.round(getAbility(g))})</option>)}</select>
            </label>
        </Sheet>
    );
};

export const WorldCupModal = ({ goats, playerCountry, onConfirm }) => {
    const [country, setCountry] = useState(playerCountry || '');
    const [squad, setSquad] = useState([]);
    const size = Math.min(4, goats.length); // a small herd takes everyone it has
    const toggle = (id) => setSquad(squad.includes(id) ? squad.filter(x => x !== id) : squad.length < size ? [...squad, id] : squad);
    return (
        <Sheet name="worldcup" icon="trophy-world-cup-winner" title="Goat World Cup" intro="Every four years the finest herds on earth meet. Pick your country and your travelling goats." footer={<Button kind="kit" className="w-full" disabled={!country || squad.length !== size} onClick={() => onConfirm(country, squad)}>Confirm squad ({squad.length} of {size})</Button>}>
            {playerCountry ? <p className="pb-3">You manage <strong>{playerCountry}</strong>.</p> : (
                <label className="block pb-4"><span className="font-bold block pb-2">Country</span><select className="field font-bold" value={country} onChange={e => setCountry(e.target.value)}><option value="" disabled>Choose a country</option>{worldCupTeams.map(t => <option key={t} value={t}>{t}</option>)}</select><span className="text-sm text-mute block pt-1.5">This is your country for every World Cup to come.</span></label>
            )}
            <div className="space-y-2">{byAbility(goats).map(g => <GoatOption key={g.id} goat={g} on={squad.includes(g.id)} disabled={!squad.includes(g.id) && squad.length >= size} onPick={() => toggle(g.id)}><span className="text-sm text-mute"><Fitness value={g.condition} /></span></GoatOption>)}</div>
        </Sheet>
    );
};
