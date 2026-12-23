// Small helpers for showing things on screen.
import { describePotential } from './rules';

export const money = (n) => `${Math.round(n || 0) < 0 ? '-' : ''}$${Math.abs(Math.round(n || 0)).toLocaleString('en-US')}`;
export const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const ordinal = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`; // table positions, 1-8

// Game dates are kept at noon UTC, so they are always shown in UTC.
const showDate = (d, options) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options }).replace(',', '');
export const shortDate = (d) => showDate(d, { weekday: 'short', day: 'numeric', month: 'short' });
export const longDate = (d) => showDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const weekday = (d) => showDate(d, { weekday: 'long' });

export const STAT_NAMES = {
    AGI: 'Agility', STA: 'Stamina', STR: 'Strength', SPD: 'Speed', FOR: 'Foraging', SEL: 'Selection', BRV: 'Bravery', DIS: 'Discipline', INT: 'Intelligence',
    DIG: 'Digestion', MYL: 'Milk yield', MQL: 'Milk quality', WQL: 'Wool quality', condition: 'Fitness'
};
export const describeGains = (gains) => Object.entries(gains || {}).map(([attr, n]) => `${attr} +${n}`).join(', ');

// News is written with a leading emoji; the news list shows the words only.
export const newsText = (message) => message.replace(/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200D|\uFE0F|\s)+/u, '');

// The kit colour as "r g b" for CSS. Purple is lightened a little so it can be read on the dark background.
const READABLE = { '#8B5CF6': '#A07CF8' };
export const kitRgb = (hex) => {
    const c = READABLE[hex?.toUpperCase()] || hex || '#34D399';
    return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(' ');
};

// Font size for a big name: shrinks so its widest word fits the space available.
// Letter widths are for the .title font, as a share of the font size, rounded up.
const letterWidth = (c) => (/[mwMW]/.test(c) ? 0.61 : /[NYZ]/.test(c) ? 0.5 : /[ijlI.']/.test(c) ? 0.24 : 0.45);
export const wordWidth = (word) => [...word].reduce((t, c) => t + letterWidth(c), 0);
export const nameSize = (name, largest, width = '100vw - 32px') => ({ fontSize: `min(${largest}px, calc((${width}) / ${Math.max(...name.split(/\s+/).map(wordWidth)).toFixed(2)}))` });

export const potentialText = (goat) => capitalise(describePotential(goat));

// Pastel colours for abilities and stats out of 50. Each step up is about the standard of the next league.
export const STAT_BANDS = [
    { from: 0, colour: '#f5a8a0' }, { from: 13, colour: '#f9c79b' }, { from: 21, colour: '#f6e39c' },
    { from: 30, colour: '#d3e8a0' }, { from: 40, colour: '#a5e0b0' }, { from: 50, colour: '#cdb4f6' }
];
export const statColour = (value) => STAT_BANDS.filter(b => Math.round(value) >= b.from).pop().colour;
