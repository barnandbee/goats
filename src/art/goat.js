// Goat portraits, 32 by 32 pixels. lookOf(goat) gives a short code that is all drawGoat needs.
import { C, pixels, hash, darker, lighter } from './pixels.js';

// coat, muzzle and markings
const COATS = [
    ['#f3ead2', '#f7cfc0', '#b98a5e'], ['#c98d55', '#f0dcb4', '#7a4a2e'], ['#8d5b3c', '#e2c596', '#f3ead2'], ['#4a4148', '#b9adb0', '#f3ead2'], ['#a9adb3', '#e8e4dc', '#5d616c'],
    ['#d9b074', '#fbecc8', '#8d5b3c'], ['#d4703a', '#fbdcae', '#fbf3df'], ['#6d4a3a', '#d9b98d', '#33272a'], ['#e9dcc0', '#d9b99a', '#4a4148'], ['#7f8694', '#d5d9de', '#f3ead2']
];
const WHITE = 0; const GINGER = 6; const BLACK = 3; const SILVER = 4;
const EYES = ['#f8c835', '#f8c835', '#9fd36a', '#8cc8ee', '#f2a33c'];
const SKIES = ['#5d8fb8', '#6f9a78', '#a77f94', '#b08a56', '#6c78a8'];
const HORN = '#d8c39a';

const KEYS = ['coat', 'marking', 'horns', 'ears', 'beard', 'eyes', 'eyeColour', 'fringe', 'mouth', 'extra', 'stage', 'sky'];
export const lookOf = (goat) => {
    const seed = hash(goat.potentialBias ?? goat.name); const roll = (n, sides) => hash(`${seed}/${n}`) % sides;
    const name = goat.name || ''; const has = (t) => (goat.traits || []).some(x => x.name === t);
    const stage = goat.youth && goat.age <= 2 ? 1 : goat.age >= 8 ? 2 : 0; // kid, old goat, or neither
    const look = {
        coat: /White|Snow|Frost/.test(name) ? WHITE : /Rusty/.test(name) ? GINGER : /Black/.test(name) ? BLACK : /Silver/.test(name) ? SILVER : roll('coat', COATS.length),
        marking: roll('mark', 7), horns: roll('horn', 6), ears: roll('ear', 3), beard: roll('beard', 4),
        eyes: has('Aggressive') || has('Stubborn') ? 1 : has('Skittish') ? 2 : has('Calm Demeanor') ? 3 : 0,
        eyeColour: roll('eye', EYES.length), fringe: roll('fringe', 4), mouth: has('Picky Eater') ? 2 : roll('mouth', 4),
        extra: /the Kid/.test(name) ? 2 : /Flora|Daisy|Buttercup|Fern|Clover/.test(name) ? 1 : has('Pathfinder') ? 3 : has('Herd Leader') ? 4 : 0,
        stage, sky: roll('sky', SKIES.length)
    };
    return KEYS.map(k => look[k].toString(36)).join('');
};

// The manager's jacket, shirt and club tie
export const drawSuit = (p, kit) => p.poly([[9, 23], [23, 23], [30, 32], [2, 32]], '#46506a').poly([[11, 23], [21, 23], [16, 32]], C.white).rect(14, 26, 4, 2, kit).rect(15, 28, 2, 4, kit);

export const drawGoat = (code, kit = '#34D399', suit = false) => {
    const look = Object.fromEntries(KEYS.map((k, i) => [k, parseInt(code[i], 36) || 0]));
    const [coat, pale, mark] = COATS[look.coat % COATS.length]; const p = pixels(32);
    const both = (draw) => { draw(x => x); draw(x => 31 - x); }; // the face is symmetrical
    const kid = look.stage === 1; const old = look.stage === 2; const dy = kid ? 3 : 0;
    const blob = (points, col) => both(f => p.poly(points.map(([x, y]) => [f(x) + (f(0) ? 1 : 0), y]), col));

    // Neck, collar in the club's colours, bell
    if (suit) drawSuit(p, kit);
    else {
        p.poly([[10, 23], [22, 23], [27, 32], [5, 32]], darker(coat, 0.12));
        p.rect(9, 27, 14, 2, kit); p.rect(14, 28, 4, 3, C.gold); p.dots(C.ink, [15, 30], [16, 30]);
    }

    // Ears
    const ear = [[[9, 12], [3, 10], [1, 12], [3, 15], [9, 16]], [[9, 12], [4, 14], [2, 20], [5, 22], [9, 16]], [[10, 13], [4, 6], [2, 8], [4, 14], [9, 16]]][look.ears].map(([x, y]) => [x, y + dy]);
    blob(ear, coat);
    const inner = [[[4, 12], [7, 13]], [[5, 17], [7, 14]], [[4, 9], [7, 13]]][look.ears];
    both(f => p.line(f(inner[0][0]), inner[0][1] + dy, f(inner[1][0]), inner[1][1] + dy, C.pink, 1).line(f(inner[0][0]), inner[0][1] + 1 + dy, f(inner[1][0]), inner[1][1] + 1 + dy, C.pink, 1));

    // Horns
    const horn = old ? darker(HORN, 0.15) : HORN; const ridge = darker(HORN, 0.35);
    if (kid) both(f => p.rect(Math.min(f(12), f(13)), 9, 2, 3, horn));
    else both(f => {
        const box = (x, y, w, h, col) => p.rect(Math.min(f(x), f(x + w - 1)), y, w, h, col);
        if (look.horns === 1) { box(11, 5, 3, 5, horn); box(11, 7, 3, 1, ridge); }
        if (look.horns === 2) { box(11, 5, 3, 5, horn); box(10, 2, 3, 4, horn); box(9, 0, 2, 3, horn); box(11, 7, 3, 1, ridge); box(10, 4, 3, 1, ridge); }
        if (look.horns === 3) { box(9, 4, 5, 4, horn); box(5, 3, 5, 4, horn); box(3, 5, 3, 5, horn); box(4, 9, 3, 2, horn); box(8, 3, 1, 5, ridge); box(5, 4, 1, 3, ridge); box(3, 8, 3, 1, ridge); }
        if (look.horns === 4) { box(11, 6, 3, 4, horn); box(8, 4, 4, 3, horn); box(5, 2, 4, 3, horn); box(4, 0, 2, 3, horn); box(11, 7, 3, 1, ridge); box(8, 4, 1, 3, ridge); }
        if (look.horns === 5) { box(12, 1, 2, 9, horn); box(12, 3, 2, 1, ridge); box(12, 5, 2, 1, ridge); box(12, 7, 2, 1, ridge); }
    });
    if (!kid && look.horns === 2 && look.fringe === 0) p.rect(19, 0, 4, 4, null); // lost the end of one

    // Head
    const head = [[10, 9], [22, 9], [23, 12], [23, 17], [21, 21], [20, 25], [12, 25], [11, 21], [9, 17], [9, 12]].map(([x, y]) => [x, y + dy * (y < 20 ? 1 : 0.4)]);
    p.poly(head, coat);
    p.on([coat], () => {
        if (look.marking === 1) p.rect(14, 8, 4, 14, mark);
        if (look.marking === 2) both(f => p.line(f(12), 9 + dy, f(13), 21, mark, 1).line(f(11), 10 + dy, f(12), 21, mark, 1));
        if (look.marking === 3) p.oval(20, 14 + dy, 4, 4.5, mark);
        if (look.marking === 4) p.rect(16, 6, 9, 22, mark);
        if (look.marking === 5) p.rect(8, 8, 17, 5 + dy, mark);
        if (look.marking === 6) p.dots(mark, [12, 11 + dy], [13, 11 + dy], [18, 10 + dy], [19, 10 + dy], [19, 11 + dy], [15, 13 + dy], [11, 18], [21, 18], [20, 18], [17, 17]);
    });
    p.oval(15.5, 22 + dy * 0.4, 5, 3.6, pale);

    // Nose and mouth
    const ny = 21 + Math.round(dy * 0.3);
    p.dots(C.ink, [13, ny], [18, ny], [14, ny], [17, ny]);
    if (look.mouth === 1) p.dots(C.ink, [13, ny + 2], [14, ny + 3], [15, ny + 3], [16, ny + 3], [17, ny + 3], [18, ny + 2]);
    else if (look.mouth === 2) p.dots(C.ink, [13, ny + 3], [14, ny + 2], [15, ny + 2], [16, ny + 2], [17, ny + 2], [18, ny + 3]);
    else if (look.mouth === 3) p.dots(C.ink, [14, ny + 2], [15, ny + 2], [16, ny + 2], [17, ny + 2]).rect(15, ny + 3, 2, 2, C.white);
    else p.dots(C.ink, [14, ny + 2], [15, ny + 2], [16, ny + 2], [17, ny + 2]);

    // Beard
    const beard = old ? '#e9e5dc' : look.beard === 3 ? mark : lighter(coat, 0.15);
    if (!kid && (look.beard > 0 || old)) { p.rect(14, 25, 4, 3, beard); if (look.beard > 1 || old) p.rect(14, 28, 3, 2, beard).rect(15, 30, 1, 1, beard); }

    // Eyes: a goat's pupils lie flat
    const ey = 14 + dy; const iris = EYES[look.eyeColour];
    both(f => {
        const x = Math.min(f(11), f(13));
        if (look.eyes === 2) { p.rect(x, ey - 1, 3, 4, C.white).rect(x + 1, ey, 1, 2, C.ink); return; }
        p.rect(x, ey, 3, 3, kid ? C.white : iris).rect(x, ey + 1, 3, 1, C.ink);
        if (kid) p.rect(x, ey, 3, 3, C.ink).dots(C.white, [x, ey]);
        if (look.eyes === 3) p.rect(x, ey - 1, 3, 2, darker(coat, 0.2));
        else if (look.eyes === 1) p.dots(C.ink, [f(10), ey - 2], [f(11), ey - 2], [f(12), ey - 1], [f(13), ey - 1], [f(14), ey]);
        else if (!kid) p.rect(x, ey - 1, 3, 1, darker(coat, 0.45));
    });

    // Fringe
    const hair = look.fringe === 3 ? mark : lighter(coat, 0.25);
    if (look.fringe === 1) p.rect(14, 7 + dy, 4, 4, hair).dots(hair, [15, 6 + dy], [15, 11 + dy]);
    if (look.fringe >= 2) p.rect(12, 7 + dy, 8, 3, hair).dots(hair, [12, 10 + dy], [14, 10 + dy], [15, 10 + dy], [17, 10 + dy], [19, 10 + dy], [15, 6 + dy], [16, 6 + dy]);

    // Something to be recognised by
    if (look.extra === 1) p.dots(C.pink, [21, 7 + dy], [23, 7 + dy], [22, 6 + dy], [22, 8 + dy], [21, 6 + dy], [23, 6 + dy], [21, 8 + dy], [23, 8 + dy]).dots(C.gold, [22, 7 + dy]);
    if (look.extra === 2) p.rect(7, 7 + dy, 18, 2, C.brown).rect(11, 2 + dy, 10, 5, C.brown).rect(11, 6 + dy, 10, 1, C.red).rect(15, 2 + dy, 2, 1, C.bark);
    if (look.extra === 3) p.rect(10, ey + 0, 5, 4, C.slate).rect(17, ey, 5, 4, C.slate).rect(15, ey + 1, 2, 1, C.slate).dots(C.sky, [11, ey + 1], [18, ey + 1], [12, ey + 1], [19, ey + 1]);
    if (look.extra === 4) p.rect(11, 9 + dy, 10, 2, C.red).dots(C.white, [13, 9 + dy], [16, 10 + dy], [19, 9 + dy]);

    const sky = SKIES[look.sky];
    return p.finish().behind((x, y) => (y > 26 ? darker(sky, 0.35) : y > 25 ? darker(sky, 0.2) : (x + y) % 9 === 0 && y < 12 && x % 4 === 0 ? lighter(sky, 0.2) : sky));
};

// The people on the microphones
export const drawNan = () => drawGoat('403121022022');
export const drawClive = () => {
    const p = pixels(32); const skin = '#f0b88e'; const suit = '#4a5a78';
    p.poly([[9, 24], [23, 24], [29, 32], [3, 32]], suit).poly([[13, 24], [19, 24], [16, 32]], C.white).rect(15, 26, 2, 6, C.red);
    p.rect(10, 8, 12, 15, skin).rect(12, 23, 8, 2, skin).rect(8, 14, 2, 4, skin).rect(22, 14, 2, 4, skin);
    p.rect(9, 6, 14, 3, C.brown).rect(8, 8, 3, 5, C.brown).rect(21, 8, 3, 5, C.brown).rect(18, 5, 5, 3, C.brown);
    p.rect(11, 14, 4, 3, C.white).rect(17, 14, 4, 3, C.white).dots(C.ink, [13, 15], [18, 15], [15, 15], [16, 15], [11, 12], [12, 12], [13, 12], [18, 12], [19, 12], [20, 12]);
    p.rect(12, 19, 8, 2, C.brown).rect(14, 21, 4, 1, C.wine).rect(15, 16, 2, 3, '#e2a077');
    p.rect(5, 11, 3, 7, C.slate).rect(24, 11, 3, 7, C.slate).rect(7, 4, 18, 2, C.slate).rect(6, 5, 2, 7, C.slate).rect(24, 5, 2, 7, C.slate).line(5, 18, 9, 22, C.slate, 1).rect(9, 21, 3, 2, C.ink);
    return p.finish().behind((x, y) => (y > 25 ? '#3f5a50' : '#5b7f70'));
};
