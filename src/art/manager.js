// The manager's picture: a farm animal in a jacket and a club tie, 32 by 32 pixels.
import { C, pixels, darker, lighter } from './pixels.js';
import { drawGoat, drawSuit } from './goat.js';

const WOOL = '#f3ead2'; const PINK = '#f2a9b4'; const BAY = '#a4623a'; const GREY = '#9a9ea8'; const LLAMA = '#e8cfa0'; const COLLIE = '#3f3a44'; const GINGER = '#e08a3e';

// draw(p, box, dots, side): box and dots paint both halves of the face, side runs once for each half
const HEADS = {
    sheep: { sky: '#6f9a78', draw: (p, box, dots, side) => {
        [[8, 9], [12, 5], [19, 5], [23, 9], [7, 14], [24, 14], [15.5, 7], [9, 18], [22, 18]].forEach(([x, y]) => p.oval(x, y, 4.4, 4.2, WOOL));
        side(f => p.poly([[f(9), 13], [f(3), 12], [f(3), 16], [f(9), 16]], '#5b5058')); p.oval(15.5, 16, 6, 8.6, '#5b5058'); p.oval(15.5, 8, 6, 3, WOOL);
        box(11, 14, 3, 3, C.white); dots(C.ink, [13, 15], [13, 16]); dots(C.pink, [15, 20]); dots(C.ink, [14, 19], [15, 22], [14, 23]);
    } },
    pig: { sky: '#8aa35f', draw: (p, box, dots, side) => {
        side(f => p.poly([[f(7), 10], [f(6), 2], [f(13), 6]], darker(PINK, 0.12))); p.oval(15.5, 14.5, 10, 9.6, PINK);
        p.oval(15.5, 18, 5.4, 3.8, '#e2808f'); box(13, 17, 1, 3, C.wine); box(9, 12, 3, 3, C.white); dots(C.ink, [11, 13], [11, 14], [15, 23], [14, 23]);
    } },
    cow: { sky: '#5d8fb8', draw: (p, box, dots, side) => {
        box(8, 3, 2, 5, C.cream); box(9, 6, 3, 2, C.cream); side(f => p.poly([[f(9), 9], [f(1), 9], [f(2), 14], [f(9), 13]], COLLIE));
        p.poly([[9, 6], [23, 6], [24, 15], [22, 24], [10, 24], [8, 15]], C.white); p.on([C.white], () => p.poly([[8, 5], [15, 5], [14, 14], [11, 18], [7, 16]], COLLIE).oval(22, 7, 4, 3, COLLIE));
        p.oval(15.5, 21, 7, 4.2, PINK); box(12, 20, 2, 2, C.wine); p.rect(13, 23, 6, 1, C.wine); box(10, 12, 3, 3, C.white); dots(C.ink, [12, 13], [12, 14]);
    } },
    horse: { sky: '#6fa3a0', draw: (p, box, dots, side) => {
        side(f => p.poly([[f(9), 7], [f(9), 0], [f(14), 6]], BAY)); p.poly([[9, 6], [23, 6], [23, 14], [21, 25], [11, 25], [9, 14]], BAY);
        p.poly([[15, 9], [17, 9], [18, 20], [14, 20]], C.white); p.oval(15.5, 23, 5.6, 3.2, darker(BAY, 0.35)); box(12, 22, 2, 1, C.ink);
        p.poly([[12, 2], [20, 2], [19, 9], [16, 12], [14, 8]], '#3a2a26'); box(10, 12, 3, 3, C.white); dots(C.ink, [11, 13], [12, 13], [11, 14], [12, 14]);
    } },
    donkey: { sky: '#a77f94', draw: (p, box, dots, side) => {
        side(f => p.poly([[f(10), 9], [f(5), 1], [f(8), -1], [f(13), 7]], GREY).line(f(8), 2, f(10), 6, C.pink)); p.poly([[9, 7], [23, 7], [23, 15], [21, 24], [11, 24], [9, 15]], GREY);
        p.oval(15.5, 22, 5.8, 4, C.cream); box(12, 21, 2, 1, C.ink); p.rect(13, 24, 6, 1, C.brown); box(9, 11, 4, 5, C.cream); box(10, 12, 2, 3, C.ink); dots(C.white, [10, 12]); p.rect(14, 4, 4, 6, C.slate);
    } },
    llama: { sky: '#6c78a8', draw: (p, box, dots, side) => {
        p.rect(11, 16, 10, 10, LLAMA); side(f => p.poly([[f(10), 9], [f(8), 1], [f(12), 0], [f(14), 7]], LLAMA).line(f(10), 3, f(11), 6, C.pink)); p.oval(15.5, 12.5, 7, 7, LLAMA);
        p.oval(15.5, 16.5, 4.6, 4, C.white); dots(C.ink, [14, 15], [15, 16], [15, 17], [14, 18], [13, 19]); box(10, 11, 3, 2, C.white); dots(C.ink, [11, 11], [12, 11], [11, 12], [12, 12], [10, 10], [11, 10], [12, 10]);
        [[13, 5], [16, 4], [19, 5], [16, 7]].forEach(([x, y]) => p.oval(x, y, 2.8, 2.6, '#c98d55'));
    } },
    hen: { sky: '#c08a5a', draw: (p, box, dots) => {
        [[12, 4], [16, 2.6], [20, 4]].forEach(([x, y]) => p.oval(x, y, 2.4, 3.2, C.red)); p.poly([[9, 13], [23, 13], [25, 26], [7, 26]], C.white); p.oval(15.5, 12, 7.6, 7.4, C.white);
        p.oval(13.5, 20, 2, 3.2, C.red).oval(17.5, 20, 2, 3.2, C.red); p.poly([[12, 13], [20, 13], [16, 19]], C.amber).rect(13, 13, 6, 2, C.gold); box(9, 10, 3, 3, C.gold); dots(C.ink, [10, 11], [11, 11]);
    } },
    duck: { sky: '#5b93a3', draw: (p, box, dots) => {
        p.rect(11, 15, 10, 9, C.leaf).rect(10, 22, 12, 2, C.white); p.oval(15.5, 11, 8, 8, C.leaf); p.oval(12, 7, 3, 2, '#4ea56a');
        p.oval(15.5, 17, 7, 3, C.gold).rect(9, 17, 14, 1, C.amber); dots(C.ink, [14, 15]); box(9, 9, 3, 3, C.white); dots(C.ink, [11, 10], [11, 11]);
    } },
    dog: { sky: '#7d9a5c', draw: (p, box, dots, side) => {
        p.oval(15.5, 14, 8.6, 9.4, COLLIE); side(f => p.poly([[f(8), 9], [f(6), 2], [f(13), 5]], COLLIE).poly([[f(5), 5], [f(9), 4], [f(6), 10]], '#5b5058'));
        p.poly([[14, 4], [18, 4], [18, 13], [22, 18], [20, 24], [12, 24], [10, 18], [14, 13]], C.white); box(14, 16, 2, 2, C.ink); dots(C.ink, [15, 18], [15, 19], [14, 20], [13, 20]); p.rect(15, 21, 3, 4, C.pink);
        box(9, 11, 3, 3, C.brown); dots(C.ink, [10, 12], [11, 12]); dots(C.white, [9, 11]); box(9, 8, 2, 1, C.tan);
    } },
    cat: { sky: '#8a78b0', draw: (p, box, dots, side) => {
        side(f => p.poly([[f(7), 12], [f(6), 2], [f(14), 7]], GINGER).poly([[f(8), 8], [f(8), 5], [f(11), 7]], C.pink)); p.oval(15.5, 14.5, 9.4, 8.6, GINGER);
        p.rect(15, 6, 2, 5, darker(GINGER, 0.3)); box(12, 7, 1, 3, darker(GINGER, 0.3)); box(6, 14, 3, 1, darker(GINGER, 0.3)); box(6, 17, 3, 1, darker(GINGER, 0.3));
        p.oval(15.5, 18.5, 4.6, 3.2, C.cream); dots(C.pink, [15, 16], [15, 17]); dots(C.ink, [15, 18], [14, 19], [13, 19]); box(9, 12, 4, 3, '#b7dd6a'); box(11, 12, 1, 3, C.ink); p.line(2, 17, 8, 18, C.white).line(2, 20, 8, 19, C.white).line(29, 17, 23, 18, C.white).line(29, 20, 23, 19, C.white);
    } }
};

export const PORTRAITS = [
    { id: 'goat', name: 'Goat' }, { id: 'elder', name: 'Old goat' }, { id: 'sheep', name: 'Sheep' }, { id: 'pig', name: 'Pig' }, { id: 'cow', name: 'Cow' }, { id: 'horse', name: 'Horse' },
    { id: 'donkey', name: 'Donkey' }, { id: 'llama', name: 'Llama' }, { id: 'hen', name: 'Hen' }, { id: 'duck', name: 'Duck' }, { id: 'dog', name: 'Sheepdog' }, { id: 'cat', name: 'Cat' }
];
const GOATS = { goat: '104120100000', elder: '953033030024' };

export const drawManager = (id, kit) => {
    const head = HEADS[id]; if (!head) return drawGoat(GOATS[id] || GOATS.goat, kit, true);
    const p = pixels(32); drawSuit(p, kit);
    const box = (x, y, w, h, col) => p.rect(x, y, w, h, col).rect(32 - x - w, y, w, h, col);
    const dots = (col, ...points) => p.dots(col, ...points, ...points.map(([x, y]) => [31 - x, y]));
    const side = (draw) => { draw(x => x); draw(x => 32 - x); };
    head.draw(p, box, dots, side);
    return p.finish().behind((x, y) => (y > 26 ? darker(head.sky, 0.35) : y > 25 ? darker(head.sky, 0.2) : (x + y) % 9 === 0 && y < 12 && x % 4 === 0 ? lighter(head.sky, 0.2) : head.sky));
};
