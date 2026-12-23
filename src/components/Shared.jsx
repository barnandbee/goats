import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { Face, Icon } from './Art';
import { getAbility, getPotentialRange, isWonderKid } from '../rules';

const BUTTONS = {
    main: 'bg-ink text-deep font-extrabold hover:bg-white',
    kit: 'bg-kit text-deep font-extrabold hover:brightness-110',
    plain: 'border-[1.5px] border-mute text-ink font-bold hover:border-ink',
    quiet: 'bg-panel text-ink font-bold hover:bg-line'
};
export const Button = ({ kind = 'plain', className = '', children, ...props }) => (
    <button type="button" className={`min-h-[46px] rounded-md px-4 transition disabled:opacity-40 disabled:cursor-not-allowed ${BUTTONS[kind]} ${className}`} {...props}>{children}</button>
);

// A row of options where one is chosen
export const Segments = ({ label, options, value, onChange, disabled, className = '' }) => (
    <div role="group" aria-label={label} className={`grid gap-1 bg-panel rounded-md p-1 ${className}`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(o => (
            <button key={o.id} type="button" disabled={disabled} aria-pressed={value === o.id} data-option={o.id} onClick={() => onChange(o.id)} className={`min-h-[44px] rounded text-sm font-bold transition-colors disabled:opacity-40 ${value === o.id ? 'bg-ink text-deep' : 'text-ink hover:bg-line'}`}>{o.name}</button>
        ))}
    </div>
);

export const Tag = ({ children }) => <span className="inline-block bg-kit text-deep text-[13px] leading-5 font-extrabold px-1.5 rounded-sm whitespace-nowrap">{children}</span>;
export const GoatTags = ({ goat, captainId }) => <>{captainId === goat.id && <Tag>Captain</Tag>}{isWonderKid(goat) && <Tag>Wonder kid</Tag>}{goat.forSale && <Tag>For sale</Tag>}</>;

// Ability today (white) and where scouts think potential lies (kit colour), from 0 to 50
export const GrowthBar = ({ goat, tall = false }) => {
    const { low, high } = getPotentialRange(goat); const ability = getAbility(goat);
    const pct = (n) => `${Math.min(100, n * 2)}%`;
    return (
        <div role="img" aria-label={`Ability ${Math.round(ability)} of 50, potential ${Math.round(low)} to ${Math.round(high)}`} className={`relative bg-line rounded-sm overflow-hidden ${tall ? 'h-3.5' : 'h-2'}`}>
            <div className="absolute inset-y-0 bg-kit" style={{ left: pct(low), width: `max(3px, calc(${pct(high)} - ${pct(low)}))` }} />
            <div className="absolute inset-y-0 left-0 bg-ink" style={{ width: pct(ability) }} />
        </div>
    );
};

export const Fitness = ({ value }) => <span className="whitespace-nowrap"><strong className={value < 50 ? 'bg-ink text-deep px-1.5 rounded-sm' : 'font-bold'}>{value}%</strong> fit</span>;

// A goat you can pick from a list
export const GoatOption = ({ goat, on, captainId, disabled, onPick, children }) => (
    <button type="button" data-goat-option={goat.name} aria-pressed={on} disabled={disabled} onClick={onPick} className="choice w-full grid grid-cols-[52px_minmax(0,1fr)] gap-3 items-center disabled:opacity-40 disabled:cursor-not-allowed">
        <Face goat={goat} rated />
        <span className="block"><span className="font-bold flex flex-wrap gap-x-1.5 items-center">{goat.name} <GoatTags goat={goat} captainId={captainId} /></span>{children}</span>
    </button>
);

export const Section = ({ title, side, children, className = '' }) => (
    <section className={className}>
        <div className="flex justify-between items-baseline gap-3 pb-2"><h2 className="heading">{title}</h2>{side && <span className="text-sm text-mute text-right">{side}</span>}</div>
        {children}
    </section>
);

export const Fact = ({ label, value, className = '' }) => <div className={className}><div className="text-[13px] text-mute">{label}</div><div className="text-[17px] font-bold break-words">{value}</div></div>;

export const Line = ({ label, value }) => <div className="flex justify-between gap-4 py-2 border-t border-line"><span className="text-mute">{label}</span><strong className="text-right">{value}</strong></div>;

// Focus, Escape and scrolling for anything that covers the screen
const useDialog = (onClose) => {
    const panel = useRef(null); const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    useEffect(() => {
        const before = document.activeElement;
        panel.current?.focus({ preventScroll: true });
        const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
        const onKey = (e) => { if (e.key === 'Escape') close.current?.(); };
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; before?.focus?.({ preventScroll: true }); };
    }, []);
    return panel;
};
const CloseButton = ({ onClose }) => <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 w-11 h-11 -mt-2 -mr-2 grid place-items-center text-mute hover:text-ink"><X size={22} /></button>;
const FOOTER = 'bg-deep border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6';

// A dialog: fills the bottom of the screen on a phone, centred on a computer
export const Sheet = ({ name, icon, title, intro, footer, onClose, children }) => {
    const id = useId(); const panel = useDialog(onClose);
    return (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-6" data-modal={name}>
            <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className="rise outline-none bg-ground w-full flex flex-col max-h-[96dvh] sm:max-h-[90dvh] rounded-t-xl sm:rounded-xl sm:border sm:border-line overflow-hidden sm:max-w-lg">
                <div className="flex items-start justify-between gap-3 px-4 pt-5 pb-3 sm:px-6">
                    <div className="flex gap-3.5">{icon && <Icon name={icon} size={48} />}<div className="self-center"><h2 id={id} className="title text-[36px]">{title}</h2>{intro && <p className="text-mute mt-2">{intro}</p>}</div></div>
                    {onClose && <CloseButton onClose={onClose} />}
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 sm:px-6">{children}</div>
                {footer && <div className={`${FOOTER} flex gap-3`}>{footer}</div>}
            </div>
        </div>
    );
};

// Match day takes over the whole screen
export const FullScreen = ({ name, label, heading, footer, onClose, narrow = false, children }) => {
    const panel = useDialog(onClose); const width = `w-full mx-auto ${narrow ? 'max-w-2xl' : 'max-w-[1100px]'}`;
    return (
        <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 bg-ground outline-none flex flex-col" data-modal={name}>
            <div className="flex-1 min-h-0 overflow-y-auto"><div className={`${width} px-4 sm:px-6 pb-6`}>
                {heading && <div className="flex items-start justify-between gap-3 pt-[max(20px,env(safe-area-inset-top))] pb-4"><div className="min-w-0">{heading}</div>{onClose && <CloseButton onClose={onClose} />}</div>}
                {children}
            </div></div>
            <div className={FOOTER}><div className={`${width} flex gap-3`}>{footer}</div></div>
        </div>
    );
};

export const Notification = ({ message, type, onDismiss }) => {
    if (!message) return null;
    return (
        <div role="status" className="rise fixed z-[60] inset-x-4 bottom-40 lg:left-auto lg:right-6 lg:bottom-6 lg:w-80 bg-ink text-deep rounded-md pl-4 flex justify-between items-center gap-3 font-semibold">
            <span className="py-3">{type === 'error' && <span className="font-extrabold">Problem: </span>}{message}</span>
            <button type="button" onClick={onDismiss} aria-label="Dismiss" className="w-11 h-11 grid place-items-center shrink-0"><X size={18} /></button>
        </div>
    );
};
