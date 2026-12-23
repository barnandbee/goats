// Turns the pixel art into images the page can show.
import { createContext } from 'react';
import { drawGoat, drawNan, drawClive, lookOf } from './goat';
import { drawBadge } from './badge';
import { drawManager } from './manager';

// The player's kit colour, for the collars of their goats
export const KitContext = createContext('#34D399');
export const NO_CLUB = '#717a84'; // collar of a goat that belongs to nobody

const files = import.meta.glob('../assets/icons/*.png', { eager: true, import: 'default' });
export const iconUrl = (name) => files[`../assets/icons/${name}.png`];
const slug = (name) => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
export const awardIcon = (name) => (iconUrl(`award-${slug(name)}`) ? `award-${slug(name)}` : 'matches');
export const trophyIcon = (name) => (iconUrl(`trophy-${slug(name)}`) ? `trophy-${slug(name)}` : 'matches');

const cache = new Map();
const imageOf = (key, draw) => {
    if (cache.has(key)) return cache.get(key);
    const { size, data } = draw(); const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    data.forEach((col, i) => { if (col) { ctx.fillStyle = col; ctx.fillRect(i % size, Math.floor(i / size), 1, 1); } });
    if (cache.size > 600) cache.clear();
    cache.set(key, canvas.toDataURL('image/png'));
    return cache.get(key);
};
export const faceUrl = (goat, kit) => { const look = goat.look || lookOf(goat); return imageOf(`${look}${kit}`, () => drawGoat(look, kit)); };
export const badgeUrl = (name, kit) => imageOf(`${name}|${kit || ''}`, () => drawBadge(name, kit));
export const managerUrl = (id, kit) => imageOf(`manager-${id}${kit}`, () => drawManager(id, kit));
export const pundits = { Nan: () => imageOf('Nan', drawNan), Clive: () => imageOf('Clive', drawClive) };
