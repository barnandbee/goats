import { ManagerFace } from './Art';
import { PORTRAITS } from '../art/manager';
import { KITS } from '../constants';

// Used when starting a career and when changing the look later
export const KitPicker = ({ value, onPick }) => (
    <div className="grid grid-cols-8 gap-1.5">{KITS.map(([hex, label]) => <button key={hex} type="button" aria-label={label} aria-pressed={value === hex} data-kit={hex} onClick={() => onPick(hex)} className={`h-11 rounded-md border-[3px] ${value === hex ? 'border-ink' : 'border-transparent'}`} style={{ backgroundColor: hex }} />)}</div>
);
export const PortraitPicker = ({ value, kit, onPick }) => (
    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">{PORTRAITS.map(({ id, name }) => <button key={id} type="button" aria-pressed={value === id} data-portrait={id} onClick={() => onPick(id)} className="choice !p-2 flex flex-col items-center gap-1.5 text-[13px] font-semibold"><ManagerFace portrait={id} kit={kit} size={64} />{name}</button>)}</div>
);
