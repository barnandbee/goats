import { Button, Section, Segments } from '../components/Shared';
import { Face, Icon, PageTitle } from '../components/Art';
import { INTENSITIES, getAbility } from '../rules';
import { trainingRegimes } from '../constants';
import { getFixtures, forecastCondition, isMatchPending } from '../planner';
import { daysBetween } from '../transfers';
import { describeGains, plural, weekday } from '../format';

const LEVELS = Object.values(INTENSITIES);
const FocusSelect = ({ label, value, onChange, placeholder }) => (
    <select aria-label={label} value={value} onChange={e => e.target.value && onChange(e.target.value)} className="field font-semibold" data-focus>
        {placeholder && <option value="">{placeholder}</option>}
        {Object.entries(trainingRegimes).map(([id, r]) => <option key={id} value={id}>{r.name}</option>)}
    </select>
);

export const TrainingScreen = ({ state, onSelectGoat, onUpdate, onUpdateAll, onUseTool }) => {
    const next = isMatchPending(state) ? null : getFixtures(state)[0];
    const days = next ? daysBetween(state.date, next.date) : 0;
    const medical = state.farm.buildings.medicalCentre || 1;
    const total = state.goats.reduce((t, g) => t + Object.values(g.lastWeekGains || {}).reduce((a, b) => a + b, 0), 0);
    const goats = [...state.goats].sort((a, b) => getAbility(b) - getAbility(a));
    const tools = state.farm.inventory?.farmingTools || 0;
    const coaches = state.assistantHerders || [];
    const sameLevel = goats.length > 0 && goats.every(g => g.trainingIntensity === goats[0].trainingIntensity) ? goats[0].trainingIntensity : null;
    return (
        <div className="px-4 lg:px-0">
            <PageTitle icon="training" className="pt-1">Training</PageTitle>
            <p className="text-mute pt-2 pb-4 max-w-[40rem]">{total > 0 ? <>Last week the herd gained <strong className="text-ink">{plural(total, 'point')}</strong>. </> : ''}Plans run until you change them. Intense work brings faster growth but tires goats and risks injury. Below 40% they rest until they recover.</p>
            <div className="bg-panel rounded-md p-3 mb-4 grid gap-2 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] lg:items-center" data-train-all>
                <span className="font-bold lg:pr-3">Whole herd</span>
                <FocusSelect label="Focus for the whole herd" value="" placeholder="Set focus" onChange={f => onUpdateAll({ trainingFocus: f })} />
                <Segments label="Intensity for the whole herd" className="!bg-ground" options={LEVELS} value={sameLevel} onChange={i => onUpdateAll({ trainingIntensity: i })} />
            </div>
            <div className="lg:grid lg:grid-cols-2 lg:gap-3">
                {goats.map(g => {
                    const gains = describeGains(g.lastWeekGains); const later = forecastCondition(g, days, medical);
                    return (
                        <section key={g.id} className="py-3 border-t border-line lg:border lg:rounded-md lg:px-4 space-y-2" data-train={g.name}>
                            <div className="flex items-center gap-3"><Face goat={g} rated /><div className="flex-1 min-w-0"><div className="flex justify-between items-baseline gap-3"><button type="button" onClick={() => onSelectGoat(g)} className="font-bold text-base text-left hover:text-kit">{g.name}</button><span className={`text-sm font-bold text-right ${gains ? 'text-kit' : 'text-mute'}`}>{gains || 'No gains'}</span></div>
                            <p className="text-sm text-mute">{g.recovering && <strong className="text-ink">Resting until recovered. </strong>}<strong className={g.condition < 50 ? 'text-ink' : 'font-normal'}>{g.condition}% fit</strong>{days > 0 && `, ${later}% by ${weekday(next.date)}`}</p></div></div>
                            <FocusSelect label={`Focus for ${g.name}`} value={g.trainingFocus} onChange={f => onUpdate(g.id, { trainingFocus: f })} />
                            <Segments label={`Intensity for ${g.name}`} options={LEVELS} value={g.trainingFocus === 'resting' ? null : g.trainingIntensity || 'normal'} disabled={g.trainingFocus === 'resting'} onChange={i => onUpdate(g.id, { trainingIntensity: i })} />
                            <p className="text-[13px] text-mute">{trainingRegimes[g.trainingFocus]?.description}</p>
                        </section>
                    );
                })}
            </div>
            <div className="lg:grid lg:grid-cols-2 lg:gap-10 space-y-7 lg:space-y-0 pt-6">
                <Section title="Tool shed" side={plural(tools, 'tool')}>
                    <p className="text-mute border-t border-line pt-2.5 flex items-center gap-3"><Icon name="tool" size={48} />Won at exhibitions. Each one adds a point to three of a goat's stats for good.</p>
                    {tools > 0 && <div className="flex flex-wrap gap-2 mt-3" data-tools>{goats.map(g => <Button key={g.id} kind="quiet" onClick={() => onUseTool(g.id)}>{g.name}</Button>)}</div>}
                </Section>
                <Section title="Coaches" side={coaches.length ? `Training ${Math.min(30, coaches.length * 3)}% faster` : null}>
                    {coaches.length === 0 && <p className="text-mute border-t border-line pt-2.5">Goats who retire, from age seven, stay on to coach.</p>}
                    {coaches.map(c => <div key={c.id} className="flex justify-between gap-3 py-2 border-t border-line"><span className="font-bold">{c.name}</span><span className="text-mute">retired {c.quality}</span></div>)}
                </Section>
            </div>
        </div>
    );
};
