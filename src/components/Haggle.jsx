import { useState } from 'react';
import { Button, GrowthBar, Line, Sheet } from './Shared';
import { Badge, Face } from './Art';
import { NO_CLUB } from '../art/render';
import { SELLERS, getDifficulty, nicePrice, niceStep, quickSalePrice, wageOf } from '../rules';
import { asked, getInterest, wageBill } from '../transfers';
import { money, potentialText } from '../format';

export const OfferGoat = ({ goat, label, kit }) => (
    <div className="py-3 border-t border-line space-y-1.5"><div className="flex items-center gap-4 pb-1"><Face goat={goat} kit={kit} size={64} rated /><span><span className="text-sm text-mute block">{label}</span><strong className="text-base">{goat.name}</strong></span></div><GrowthBar goat={goat} /><div className="flex justify-between text-sm text-mute"><span>{potentialText(goat)}</span><span>age {goat.age}</span><span>worth about {money(goat.value)}</span></div></div>
);

// What the other club has just said
const Speech = ({ club, children }) => (
    <div className="flex items-center gap-3 py-3 border-t border-line" role="status" data-said><Badge name={club} size={48} /><p className="bg-panel rounded-md px-3.5 py-2.5 text-base font-medium">{children}</p></div>
);
const Patience = ({ left }) => (
    <div className="flex justify-between items-center gap-3 py-2.5 border-t border-line"><span className="text-mute">Patience</span><span className="flex items-center gap-1.5" role="img" aria-label={`${left} of 3 left`}>{[1, 2, 3].map(n => <span key={n} className={`w-7 h-3 rounded-sm ${n <= left ? 'bg-kit' : 'bg-line'}`} />)}</span></div>
);
const PriceDial = ({ label, value, min, max, onChange }) => {
    const step = niceStep(max); const set = (n) => onChange(Math.max(min, Math.min(max, n)));
    const nudge = 'w-12 h-12 shrink-0 rounded-md bg-panel hover:bg-line text-2xl font-bold disabled:opacity-40';
    return (
        <div className="py-3 border-t border-line" data-dial>
            <div className="flex justify-between items-baseline"><span className="font-bold">{label}</span><output className="figure text-[44px]" data-amount={value}>{money(value)}</output></div>
            <div className="flex items-center gap-3 pt-1.5">
                <button type="button" className={nudge} disabled={value <= min} onClick={() => set(value - step)} aria-label="Less">-</button>
                <input type="range" className="flex-1 min-w-0 h-11" style={{ accentColor: 'rgb(var(--kit))' }} min={min} max={max} step={step} value={value} onChange={e => set(Number(e.target.value))} aria-label={label} aria-valuetext={money(value)} />
                <button type="button" className={nudge} disabled={value >= max} onClick={() => set(value + step)} aria-label="More">+</button>
            </div>
        </div>
    );
};

// Bidding for someone else's goat
export const BidModal = ({ goat, state, onBid, onClose }) => {
    const { ask, club, mood, patience, said, off, lastBid } = goat.listing;
    const most = Math.min(ask, state.money); const least = Math.min(most, nicePrice(ask * 0.5));
    const [bid, setBid] = useState(() => Math.max(least, Math.min(most, nicePrice(lastBid ? (lastBid + ask) / 2 : ask * 0.85))));
    const wage = asked(state, goat); const bill = wageBill(state);
    if (off) return <Sheet name="bid" icon="deal" title="Talks are off" onClose={onClose} footer={<Button className="w-full" onClick={onClose}>Close</Button>}><Speech club={club}>{said}</Speech><p className="text-mute border-t border-line pt-3">{goat.name} is staying put for this window.</p></Sheet>;
    return (
        <Sheet name="bid" icon="deal" title="Make a bid" intro={`${club} want ${money(ask)}. ${SELLERS[mood].hint}.`} onClose={onClose}
            footer={<><Button className="flex-1" disabled={state.money < ask} onClick={() => onBid(ask)} data-pay-asking>Pay {money(ask)}</Button><Button kind="kit" className="flex-1" disabled={bid > state.money || bid <= 0} onClick={() => onBid(bid)} data-bid>Bid {money(bid)}</Button></>}>
            {said && <Speech club={club}>{said}</Speech>}
            <OfferGoat goat={goat} kit={NO_CLUB} label={goat.listing.kind === 'scout' ? 'Found by your scout' : club} />
            <Patience left={patience} />
            <PriceDial label="Your bid" value={bid} min={least} max={most} onChange={setBid} />
            <Line label={getInterest(state, goat).status === 'persuade' ? 'Wages, including extra to join a smaller club' : 'Wages'} value={`${money(wage)} a week`} />
            <Line label="Your wage bill" value={`${money(bill)} to ${money(bill + wage)}`} />
        </Sheet>
    );
};

// A club wants one of yours
export const RivalOfferModal = ({ offer, state, onAccept, onDecline, onAskMore }) => {
    const { goat, price, rivalName, type } = offer; const highest = nicePrice(Math.max(goat.value, price) * 1.8);
    const [asking, setAsking] = useState(false);
    const [target, setTarget] = useState(() => nicePrice(Math.max(price * 1.1, goat.value)));
    if (type === 'forced') return (
        <Sheet name="offer" icon="letter" title="The board has sold a goat" intro={offer.debt ? `The club is in debt, so the board has let ${rivalName} have ${goat.name} for ${money(price)}. Nobody asked you.` : `${rivalName} offered ${money(price)} for ${goat.name}. The board said yes before you had finished your tea.`} footer={<Button kind="main" className="w-full" onClick={onAccept} data-offer="accept">Take the money</Button>}><OfferGoat goat={goat} label="Leaving" /></Sheet>
    );
    if (type === 'trade') return (
        <Sheet name="offer" icon="letter" title="Swap offer" intro={`${rivalName} want to swap goats.`} footer={<><Button className="flex-1" onClick={onDecline} data-offer="decline">Turn down</Button><Button kind="kit" className="flex-1" onClick={onAccept} data-offer="accept">Swap</Button></>}>
            <OfferGoat goat={goat} label="You give" /><OfferGoat goat={offer.tradeGoat} label="You get" kit={NO_CLUB} />
            {!goat.forSale && <p className="text-sm text-mute pt-3 border-t border-line">Turning them down costs {goat.name} some morale.</p>}
        </Sheet>
    );
    if (offer.off) return <Sheet name="offer" icon="letter" title="Talks are off" footer={<Button className="w-full" onClick={onDecline} data-offer="decline">Close</Button>}><Speech club={rivalName}>{offer.said}</Speech><p className="text-mute border-t border-line pt-3">{goat.name} stays with you.</p></Sheet>;
    return (
        <Sheet name="offer" icon="letter" title={`${money(price)} bid`} intro={`${rivalName} want to buy ${goat.name}. Selling straight away would pay ${money(quickSalePrice(goat))}.`}
            footer={asking ? <><Button className="flex-1" onClick={() => setAsking(false)}>Back</Button><Button kind="kit" className="flex-1" onClick={() => onAskMore(target)} data-ask-send>Ask for {money(target)}</Button></>
                : <><Button className="flex-1" onClick={onDecline} data-offer="decline">Turn down</Button><Button kind="kit" className="flex-1" onClick={onAccept} data-offer="accept">Sell</Button></>}>
            {offer.said && <Speech club={rivalName}>{offer.said}</Speech>}
            <OfferGoat goat={goat} label="You sell" />
            <Line label="Wages you would save" value={`${money(wageOf(goat, getDifficulty(state)))} a week`} />
            <Patience left={offer.patience ?? 2} />
            {asking ? <PriceDial label="Your price" value={target} min={nicePrice(price)} max={highest} onChange={setTarget} />
                : <Button kind="quiet" className="w-full" onClick={() => setAsking(true)} data-ask-more>Ask for more</Button>}
            {!goat.forSale && <p className="text-sm text-mute pt-3">Turning them down costs {goat.name} some morale.</p>}
        </Sheet>
    );
};
