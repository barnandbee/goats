import { useState } from 'react';
import { Button } from '../components/Shared';
import { Badge } from '../components/Art';
import { startingHerds, managerStyles } from '../constants';
import { DIFFICULTIES } from '../rules';
import { getSaveSummary, SAVE_KEY, AUTOSAVE_KEY } from '../save';
import { kitRgb, longDate, money } from '../format';

const KITS = [['#34D399', 'Mint'], ['#3B82F6', 'Blue'], ['#EF4444', 'Red'], ['#F59E0B', 'Amber'], ['#8B5CF6', 'Purple'], ['#EC4899', 'Pink'], ['#F97316', 'Orange'], ['#14B8A6', 'Teal']];

const Group = ({ title, note, name, children }) => <fieldset data-choose={name}><legend className="heading pb-2">{title} {note && <span className="text-sm text-mute font-medium">{note}</span>}</legend>{children}</fieldset>;
const Choice = ({ on, onPick, children }) => <button type="button" aria-pressed={on} onClick={onPick} className="choice">{children}</button>;

export const StartScreen = ({ onStartGame, onLoadGame }) => {
    const [autosave] = useState(() => getSaveSummary(AUTOSAVE_KEY));
    const [manualSave] = useState(() => getSaveSummary(SAVE_KEY));
    const [name, setName] = useState('');
    const [style, setStyle] = useState(null);
    const [herd, setHerd] = useState(null);
    const [kitColor, setKitColor] = useState('#34D399');
    const [difficulty, setDifficulty] = useState('steady');
    const saves = [{ save: autosave, label: 'Where you left off', button: 'Continue', key: AUTOSAVE_KEY }, { save: manualSave, label: 'Your own save', button: 'Load', key: SAVE_KEY }].filter(r => r.save);
    const missing = [!name.trim() && 'your name', !style && 'a style', !herd && 'a club'].filter(Boolean);

    return (
        <div className="min-h-dvh" style={{ '--kit': kitRgb(kitColor) }}>
            <header className="bg-cover bg-center" style={{ backgroundImage: `linear-gradient(rgba(20,22,20,.35), #141614), url('${import.meta.env.BASE_URL}goat_landing.png')` }}>
                <div className="max-w-5xl mx-auto px-4 pt-36 pb-5 lg:pt-52"><h1 className="title text-[min(130px,28vw)]">GHM2027</h1><p className="mt-2 font-semibold">Professional caprine management</p></div>
            </header>
            <div className="max-w-5xl mx-auto px-4 pb-10 space-y-7">
                {saves.map((row, i) => (
                    <div key={row.key} data-save-slot={row.key} className={`rounded-md p-4 flex justify-between items-center gap-4 !mt-3 ${i === 0 ? 'bg-kit text-deep' : 'bg-panel'}`}>
                        <Badge name={row.save.farmName} size={48} /><div className="flex-1"><p className="text-sm font-semibold">{row.label}</p><p className="text-lg font-extrabold leading-tight">{row.save.farmName}</p><p className="text-sm">Season {row.save.season}, {longDate(row.save.date)}</p></div>
                        <Button kind="main" onClick={() => onLoadGame(row.key)}>{row.button}</Button>
                    </div>
                ))}
                <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); onStartGame({ name: name.trim(), style: managerStyles.find(s => s.id === style), herd: startingHerds.find(h => h.id === herd), kitColor, difficulty }); }}>
                    <h2 className="title text-[40px] pt-2">New career</h2>
                    <div className="grid gap-7 lg:grid-cols-2">
                        <label className="block"><span className="heading block pb-2">Your name</span><input type="text" value={name} onChange={e => setName(e.target.value)} className="field" autoComplete="off" required data-name /></label>
                        <Group title="Kit colour" name="kit"><div className="grid grid-cols-8 gap-1.5">{KITS.map(([hex, label]) => <button key={hex} type="button" aria-label={label} aria-pressed={kitColor === hex} onClick={() => setKitColor(hex)} className={`h-11 rounded-md border-[3px] ${kitColor === hex ? 'border-ink' : 'border-transparent'}`} style={{ backgroundColor: hex }} />)}</div></Group>
                    </div>
                    <Group title="Management style" name="style"><div className="grid gap-2 sm:grid-cols-3">{managerStyles.map(s => <Choice key={s.id} on={style === s.id} onPick={() => setStyle(s.id)}><strong className="block text-base">{s.name}</strong><span className="text-sm text-mute">{s.desc} {s.bonus}</span></Choice>)}</div></Group>
                    <Group title="Difficulty" note="fixed for the whole career" name="difficulty"><div className="grid gap-2 sm:grid-cols-3">{Object.values(DIFFICULTIES).map(d => <Choice key={d.id} on={difficulty === d.id} onPick={() => setDifficulty(d.id)}><strong className="block text-base">{d.name}</strong><span className="text-sm text-mute">{d.desc}</span></Choice>)}</div></Group>
                    <Group title="Club" name="club"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{[...startingHerds].reverse().map(h => (
                        <Choice key={h.id} on={herd === h.id} onPick={() => setHerd(h.id)}>
                            <span data-club={h.id} className="block"><span className="flex justify-between lg:block gap-3"><strong className="flex items-center gap-2.5 text-base leading-tight lg:min-h-[60px]"><Badge name={h.name} size={48} />{h.name}</strong><span className="text-sm text-mute whitespace-nowrap">League {h.leagueLevel}</span></span><span className="block text-sm text-mute">{h.challenge} {h.perk}</span><span className="block text-sm font-bold mt-1">{money(h.startMoney * DIFFICULTIES[difficulty].money)}</span></span>
                        </Choice>))}</div></Group>
                    <div><Button type="submit" kind="kit" className="w-full text-lg min-h-[54px]" disabled={missing.length > 0}>Begin career</Button>{missing.length > 0 && <p className="text-sm text-mute text-center mt-2">Choose {missing.join(missing.length === 2 ? ' and ' : ', ')} to begin.</p>}</div>
                </form>
            </div>
        </div>
    );
};
