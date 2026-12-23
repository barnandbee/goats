import { useContext } from 'react';
import { KitContext, badgeUrl, faceUrl, iconUrl, pundits } from '../art/render';
import { getAbility } from '../rules';

// Pixel art is decoration next to a name, so it is hidden from screen readers.
const Pixel = ({ src, size, className = '' }) => <img src={src} style={{ width: size, height: size }} alt="" className={`pixel shrink-0 ${className}`} />;

export const Icon = ({ name, size = 24, className }) => <Pixel src={iconUrl(name)} size={size} className={className} />;
// A club's badge. The player's own club wears its kit colour.
export const Badge = ({ name, own = false, size = 24, className }) => { const kit = useContext(KitContext); return <Pixel src={badgeUrl(name, own ? kit : null)} size={size} className={className} />; };
export const Pundit = ({ name, size = 32 }) => <Pixel src={pundits[name]()} size={size} className="rounded" />;

// A goat's portrait. kit: collar colour, if it isn't one of yours. rated: show its ability in the corner.
export const Face = ({ goat, kit, size = 48, rated = false, className = '' }) => {
    const own = useContext(KitContext);
    return (
        <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }} data-face>
            <Pixel src={faceUrl(goat, kit || own)} size={size} className="rounded-md" />
            {rated && <span className={`figure absolute -bottom-1 -right-1 bg-ink text-deep rounded px-1 pt-px ${size >= 60 ? 'text-[32px]' : 'text-[24px]'} !leading-none`} title="Ability out of 50">{Math.round(getAbility(goat))}</span>}
        </span>
    );
};

export const PageTitle = ({ icon, children, className = '' }) => <h1 className={`title text-[46px] flex items-center gap-3 ${className}`}><Icon name={icon} size={48} />{children}</h1>;
