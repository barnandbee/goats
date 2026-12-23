// Draws the game's icons and writes them as PNG files to src/assets/icons.
//   node scripts/make-icons.mjs
// Each icon is 24 by 24 pixels. Change a drawing here and run the script again; never edit the PNGs by hand.
import { deflateSync } from 'zlib';
import { mkdirSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({ root, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom', logLevel: 'error' });
const { C, pixels, darker, lighter } = await server.ssrLoadModule('/src/art/pixels.js');
await server.close();

// A goat's head, 12 wide and 13 high, for icons with goats in them
const head = (p, x, y, coat = C.white, horn = C.tan) => p.sprite(x, y, ['.hh......hh.', '.hhh....hhh.', '..hh....hh..', '..hcccccch..', 'cc.cccccc.cc', 'cccceccecccc', '...cccccc...', '...cccccc...', '....mmmm....', '....mnnm....', '....mmmm....', '.....cc.....', '.....c......'], { h: horn, c: coat, e: C.ink, m: coat === C.white ? C.pink : lighter(coat, 0.45), n: C.ink });
const cup = (p, col, y = 0) => p.rect(7, 3 + y, 10, 8, col).oval(11.5, 11 + y, 4.6, 3.6, col).rect(4, 4 + y, 3, 2, col).rect(4, 5 + y, 1, 4, col).rect(5, 8 + y, 3, 2, col).rect(17, 4 + y, 3, 2, col).rect(19, 5 + y, 1, 4, col).rect(16, 8 + y, 3, 2, col).rect(11, 14 + y, 2, 4, darker(col)).rect(8, 18 + y, 8, 3, C.bark);
const wheel = (p, x, y) => { p.oval(x, y, 8.4, 8.4, C.brown).oval(x, y, 6, 6, null).line(x - 6, y, x + 6, y, C.tan).line(x, y - 6, x, y + 6, C.tan).line(x - 4, y - 4, x + 4, y + 4, C.tan).line(x - 4, y + 4, x + 4, y - 4, C.tan).oval(x, y, 2, 2, C.gold).outline(); };
const spoon = (p, col) => p.oval(7.5, 7, 4.6, 5.4, col).oval(7.5, 6.6, 2.6, 3.2, darker(col)).line(10, 10, 19, 19, col, 2);
const crab = (p, col) => p.oval(11.5, 14, 6.6, 4.4, col).rect(8, 7, 1, 4, col).rect(14, 7, 1, 4, col).rect(7, 5, 3, 3, C.white).rect(13, 5, 3, 3, C.white).dots(C.ink, [8, 6], [14, 6]).line(4, 13, 2, 9, col, 2).line(18, 13, 20, 9, col, 2).rect(1, 5, 2, 4, col).rect(4, 5, 1, 3, col).rect(21, 5, 2, 4, col).rect(19, 5, 1, 3, col).line(6, 18, 4, 21, col).line(9, 18, 8, 21, col).line(14, 18, 15, 21, col).line(17, 18, 19, 21, col);

const ICONS = {
    // Menu
    home: p => p.poly([[12, 2], [22, 9], [22, 12], [2, 12], [2, 9]], C.wine).rect(4, 11, 16, 11, C.red).rect(9, 14, 6, 8, C.white).line(9, 14, 14, 21, C.red).line(14, 14, 9, 21, C.red).rect(10, 6, 4, 3, C.white).rect(11, 7, 2, 2, C.ink),
    herd: p => p.sprite(3, 1, ['..hh..........hh..', '.hhh..........hhh.', '.hhh..........hhh.', '..hhh........hhh..', '...hhh.cccc.hhh...', '....hhcccccchh....', 'cc...cccccccc...cc', 'ccccccccccccccccc.', '.cccccccccccccccc.', '..ccccaeccaeccc...', '....ccaeccaecc....', '....cccccccccc....', '.....cccccccc.....', '.....cmmmmmmc.....', '.....mmnmmnmm.....', '.....mmmmmmmm.....', '......mmnnmm......', '.......mmmm.......', '.......ccc........', '........cc........', '........c.........'], { h: C.tan, c: C.white, a: C.gold, e: C.ink, m: C.pink, n: C.ink }),
    training: p => p.rect(2, 7, 4, 10, C.slate).rect(6, 5, 3, 14, C.steel).rect(9, 11, 6, 2, C.grey).rect(15, 5, 3, 14, C.steel).rect(18, 7, 4, 10, C.slate).dots(C.white, [7, 7], [7, 8], [16, 7], [16, 8]),
    matches: p => cup(p, C.gold).rect(9, 5, 1, 6, C.white),
    club: p => { p.rect(3, 2, 18, 11, C.blue).poly([[3, 13], [21, 13], [18, 18], [12, 22.5], [6, 18]], C.blue); p.on([C.blue], () => p.rect(12, 0, 12, 24, C.navy)); head(p, 6, 5, C.white, C.gold); },

    // Match events
    AGI: p => p.poly([[8, 10], [15, 22], [1, 22]], C.steel).poly([[16, 4], [23, 22], [9, 22]], C.grey).poly([[16, 4], [19, 10], [13, 10]], C.white).line(15, 14, 13, 19, C.steel).line(18, 13, 20, 18, C.steel).dots(C.green, [4, 21], [5, 20], [6, 21], [20, 21], [21, 20]),
    STA: p => p.oval(19, 5, 3, 3, C.gold).oval(8, 23, 13, 10, C.green).oval(20, 24, 9, 8, C.leaf).line(5, 22, 8, 18, C.cream, 2).line(8, 18, 6, 15, C.cream, 2).rect(8, 4, 1, 10, C.tan).poly([[9, 4], [14, 6], [9, 9]], C.red),
    STR: p => p.rect(4, 11, 16, 9, C.brown).oval(20, 15.5, 3, 4.6, C.cream).oval(20, 15.5, 1.5, 2.6, C.tan).oval(4, 15.5, 2, 4.4, C.brown).line(6, 13, 14, 13, C.bark).line(8, 17, 15, 17, C.bark).line(9, 11, 9, 19, C.cream, 2).line(9, 10, 3, 3, C.cream, 2).dots(C.green, [14, 10], [15, 9], [16, 10]),
    SPD: p => p.poly([[8, 9], [21, 9], [19, 21], [10, 21]], C.blue).rect(7, 7, 15, 3, C.grey).oval(14.5, 7, 5.5, 2.4, C.orange).dots(C.gold, [12, 6], [15, 5], [17, 6]).rect(1, 10, 5, 1, C.white).rect(0, 14, 7, 1, C.white).rect(2, 18, 6, 1, C.white).line(12, 13, 13, 18, C.sky),
    FOR: p => p.oval(7, 13, 6, 6, C.leaf).oval(16, 13, 6.5, 7, C.leaf).oval(11, 9, 6, 6, C.green).oval(17, 11, 4, 4, C.green).rect(3, 17, 18, 4, C.leaf).dots(C.red, [6, 12], [10, 7], [15, 10], [18, 15], [12, 14], [7, 17]).dots(C.pink, [5, 12], [14, 10]).oval(20, 5, 3, 3, null),
    SEL: p => p.oval(8, 8, 4, 4, C.green).oval(16, 8, 4, 4, C.green).oval(8, 15, 4, 4, C.green).oval(16, 15, 4, 4, C.green).rect(10, 10, 4, 4, C.leaf).line(12, 13, 15, 22, C.leaf, 2).dots(C.white, [6, 7], [17, 6], [7, 15], [17, 15]).dots(C.leaf, [9, 9], [15, 9], [9, 14], [15, 14]),
    BRV: p => p.rect(0, 9, 24, 4, C.brown).rect(1, 13, 3, 9, C.bark).rect(20, 13, 3, 9, C.bark).rect(2, 4, 2, 5, C.bark).rect(11, 4, 2, 5, C.bark).rect(20, 4, 2, 5, C.bark).rect(2, 5, 20, 1, C.tan).rect(6, 14, 12, 8, '#2a3345').rect(8, 16, 2, 2, C.gold).rect(14, 16, 2, 2, C.gold).rect(10, 20, 4, 1, C.white),
    DIS: p => { p.rect(4, 19, 16, 3, C.steel).rect(6, 17, 12, 2, C.grey); head(p, 6, 5, C.grey, C.steel); p.rect(14, 1, 5, 3, C.sky).rect(18, 0, 3, 3, C.sky).dots(C.orange, [21, 1]).dots(C.ink, [19, 1]); },
    INT: p => p.rect(2, 4, 3, 18, C.bark).rect(19, 4, 3, 18, C.bark).rect(5, 7, 14, 2, C.tan).rect(5, 12, 14, 2, C.tan).rect(5, 17, 14, 2, C.tan).line(6, 17, 17, 8, C.tan, 2).rect(15, 11, 6, 4, C.gold).dots(C.ink, [17, 13], [17, 12]),
    MQL: p => p.rect(7, 7, 10, 14, C.white).rect(8, 3, 8, 3, C.white).rect(8, 5, 8, 2, C.sky).rect(7, 2, 10, 2, C.red).rect(7, 13, 10, 5, C.blue).dots(C.white, [10, 14], [13, 14], [11, 16], [12, 16]),
    WQL: p => p.oval(12, 13, 8.6, 8.2, C.pink).line(5, 9, 17, 19, C.white).line(4, 13, 13, 20, C.white).line(8, 6, 19, 15, C.white).line(12, 5, 20, 11, C.white).line(16, 7, 7, 18, darker(C.pink)).line(19, 10, 11, 20, darker(C.pink)).line(18, 19, 23, 21, C.pink).line(2, 2, 13, 14, C.grey, 1).dots(C.gold, [2, 2], [1, 1], [1, 2], [2, 1]),
    condition: p => p.oval(8, 9, 5, 5, C.red).oval(16, 9, 5, 5, C.red).poly([[3, 11], [21.5, 11], [12, 21.5]], C.red).rect(10, 8, 4, 9, C.white).rect(8, 10, 8, 4, C.white),

    // Buildings
    trainingPitch: p => p.oval(12, 12, 9.5, 9.5, C.slate).oval(12, 12, 4.5, 4.5, C.green).dots(C.steel, [12, 3], [5, 6], [19, 6], [3, 12], [21, 12], [5, 18], [19, 18], [12, 21], [8, 4], [16, 4], [8, 20], [16, 20]).rect(11, 0, 2, 5, C.cream),
    youthAcademy: p => { head(p, 6, 9, C.cream, null); p.poly([[12, 2], [23, 7], [12, 12], [1, 7]], C.slate).rect(8, 9, 8, 3, C.slate).line(20, 7, 20, 13, C.gold).rect(19, 13, 3, 3, C.gold); },
    medicalCentre: p => p.rect(2, 8, 20, 13, C.white).rect(8, 4, 8, 4, C.steel).rect(10, 6, 4, 2, null).rect(10, 10, 4, 9, C.red).rect(7, 13, 10, 3, C.red).rect(2, 8, 20, 1, C.grey),
    stadium: p => p.poly([[1, 9], [23, 9], [20, 20], [4, 20]], C.grey).rect(3, 11, 18, 2, C.blue).rect(4, 14, 16, 2, C.red).rect(5, 17, 14, 2, C.gold).rect(3, 3, 1, 6, C.steel).rect(20, 3, 1, 6, C.steel).rect(1, 2, 5, 3, C.white).rect(18, 2, 5, 3, C.white).dots(C.white, [5, 11], [8, 11], [11, 11], [15, 11], [18, 11], [7, 14], [10, 14], [14, 14], [17, 14]),
    shop: p => { p.rect(3, 9, 18, 13, C.cream).rect(5, 13, 6, 9, C.brown).rect(13, 13, 6, 5, C.sky).rect(2, 4, 20, 4, C.red); [2, 6, 10, 14, 18].forEach((x, i) => p.rect(x, 4, 4, 6, i % 2 ? C.white : C.red).rect(x + 1, 10, 2, 1, i % 2 ? C.white : C.red)); p.dots(C.gold, [9, 17]); },
    kitStore: p => p.poly([[7, 3], [17, 3], [23, 8], [20, 12], [18, 11], [18, 21], [6, 21], [6, 11], [4, 12], [1, 8]], C.green).rect(10, 3, 5, 2, C.ink).rect(6, 13, 12, 3, C.white).rect(11, 7, 2, 4, C.white),

    // Around the club
    money: p => p.oval(12, 12, 9.5, 9.5, C.gold).oval(12, 12, 7, 7, C.amber).oval(12, 12, 6, 6, C.gold).sprite(7, 7, ['cc......cc', 'c........c', 'cc......cc', '.ccc..ccc.', '..cccccc..', '...cccc...', '...cccc...', '....cc....', '....cc....'], { c: C.amber }),
    fans: p => p.oval(5, 11, 3, 3, C.peach).rect(2, 14, 7, 8, C.blue).oval(19, 11, 3, 3, C.tan).rect(16, 14, 7, 8, C.green).oval(12, 8, 3.6, 3.6, C.peach).rect(7, 13, 10, 9, C.red).rect(9, 3, 7, 2, C.white).rect(10, 1, 5, 2, C.white).rect(7, 14, 10, 2, C.white),
    tool: p => p.line(6, 21, 15, 8, C.tan, 2).rect(10, 5, 10, 2, C.steel).line(11, 5, 9, 1, C.grey, 1).line(14, 5, 13, 0, C.grey, 1).line(17, 5, 17, 0, C.grey, 1).line(20, 6, 21, 1, C.grey, 1),
    dice: p => p.rect(2, 3, 12, 12, C.white).dots(C.ink, [4, 5], [11, 5], [4, 12], [11, 12]).rect(7, 8, 2, 2, C.ink).outline().rect(11, 12, 11, 10, C.red).rect(13, 14, 2, 2, C.white).rect(18, 18, 2, 2, C.white),
    letter: p => p.rect(2, 5, 20, 14, C.cream).line(2, 5, 11, 13, C.brown).line(21, 5, 12, 13, C.brown).rect(10, 11, 4, 4, C.red),
    sponsor: p => p.rect(2, 9, 20, 11, C.brown).rect(8, 5, 8, 4, C.bark).rect(10, 7, 4, 2, null).rect(2, 13, 20, 2, C.bark).rect(10, 12, 4, 4, C.gold),
    deal: p => p.rect(4, 2, 14, 19, C.cream).rect(6, 5, 10, 1, C.steel).rect(6, 8, 10, 1, C.steel).rect(6, 11, 6, 1, C.steel).sprite(6, 14, ['b.b.b', 'bb.bb', 'bb.bb'], { b: C.brown }).oval(17.5, 17.5, 4, 4, C.red).rect(16, 16, 2, 2, C.gold).line(15, 21, 14, 23, C.wine).line(20, 21, 21, 23, C.wine),
    wages: p => p.rect(5, 2, 14, 10, C.green).rect(7, 4, 10, 6, C.leaf).oval(12, 7, 2, 2, C.green).rect(2, 9, 20, 13, C.tan).line(2, 9, 12, 16, C.brown).line(21, 9, 12, 16, C.brown).oval(17.5, 18, 3, 3, C.gold).rect(17, 17, 1, 2, C.amber),
    trip: p => p.poly([[1, 5], [8, 2], [8, 19], [1, 22]], C.cream).poly([[8, 2], [16, 5], [16, 22], [8, 19]], C.sky).poly([[16, 5], [23, 2], [23, 19], [16, 22]], C.cream).dots(C.brown, [3, 17], [5, 15], [7, 14], [9, 13], [11, 12], [13, 13], [15, 12]).line(17, 7, 20, 10, C.red).line(20, 7, 17, 10, C.red).oval(11, 7, 1.6, 1.4, C.green).oval(4, 9, 1.4, 1.6, C.green),
    deadline: p => p.oval(6, 5, 3, 3, C.red).oval(18, 5, 3, 3, C.red).line(6, 20, 4, 22, C.steel, 2).line(17, 20, 19, 22, C.steel, 2).oval(12, 13, 9, 9, C.red).oval(12, 13, 6.6, 6.6, C.white).rect(11, 8, 2, 6, C.ink).rect(12, 12, 4, 2, C.ink).dots(C.steel, [6, 13], [18, 13], [12, 19], [11, 19]),
    nous: p => p.oval(12, 9, 7, 7, C.gold).rect(9, 15, 6, 2, C.amber).rect(9, 17, 6, 4, C.steel).rect(10, 19, 4, 1, C.white).line(10, 10, 11, 15, C.amber).line(14, 10, 13, 15, C.amber).dots(C.white, [8, 6], [9, 5], [8, 7]),
    motivation: p => p.poly([[4, 9], [16, 3], [16, 19], [4, 14]], C.red).rect(2, 9, 3, 6, C.white).rect(15, 2, 3, 18, C.white).rect(6, 14, 4, 7, C.slate).rect(20, 6, 3, 1, C.gold).rect(20, 11, 4, 1, C.gold).rect(20, 16, 3, 1, C.gold),
    scouting: p => p.line(9, 14, 3, 20, C.brown, 3).oval(14, 9, 7, 7, C.steel).oval(14, 9, 5, 5, C.sky).dots(C.white, [11, 7], [12, 6], [13, 6], [11, 8]),
    captain: p => p.rect(3, 7, 18, 10, C.gold).rect(3, 7, 18, 1, C.white).rect(3, 16, 18, 1, C.white).rect(9, 9, 6, 2, C.ink).rect(9, 9, 2, 6, C.ink).rect(9, 13, 6, 2, C.ink),
    resting: p => p.oval(11, 12, 9, 9, C.cream).oval(15, 9, 7.5, 7.5, null).sprite(14, 4, ['zzzz', '..z.', '.z..', 'zzzz'], { z: C.sky }).sprite(19, 10, ['zzz', '.z.', 'zzz'], { z: C.sky }),
    vanguard: p => p.line(4, 20, 17, 7, C.grey, 2).poly([[15, 4], [21, 3], [20, 9]], C.white).line(3, 15, 9, 21, C.gold, 2).rect(2, 20, 3, 3, C.brown),
    anchor: p => p.oval(12, 4, 3, 3, C.steel).rect(11, 3, 2, 2, null).rect(11, 6, 3, 15, C.steel).rect(7, 9, 11, 2, C.steel).line(3, 14, 6, 19, C.steel, 2).line(6, 19, 11, 21, C.steel, 2).line(20, 14, 17, 19, C.steel, 2).line(17, 19, 13, 21, C.steel, 2),
    scout: p => p.oval(12, 12, 9.5, 9.5, C.tan).oval(12, 12, 7.5, 7.5, C.white).poly([[12, 4], [15, 12], [9, 12]], C.red).poly([[9, 12], [15, 12], [12, 20]], C.steel).rect(12, 12, 1, 1, C.ink),
    locked: p => p.rect(4, 10, 16, 11, C.slate).rect(7, 4, 2, 7, C.steel).rect(15, 4, 2, 7, C.steel).rect(8, 3, 8, 2, C.steel).rect(11, 13, 2, 5, C.ink),

    // Trophies
    'trophy-golden-horn': p => { [[3.5, 3, 1.2], [3, 5, 1.5], [3.6, 7.5, 1.9], [5, 9.8, 2.3], [7.2, 11.6, 2.7], [10, 12.2, 3.1], [12.6, 11, 3.5], [14.8, 9, 3.9], [16.6, 6.8, 4.3]].forEach(([x, y, r]) => p.oval(x, y, r, r, C.gold)); p.oval(17.6, 5, 4.4, 2.8, C.amber).oval(17.8, 4.6, 3, 1.7, C.bark).line(5, 8, 7, 9, C.amber).line(9, 9, 10, 14, C.amber).rect(9, 15, 5, 3, C.gold).rect(6, 18, 11, 4, C.bark).rect(9, 19, 5, 1, C.gold); },
    'trophy-silver-hoof': p => p.sprite(5, 1, ['.....gggg.....', '.....gggg.....', '....gggggg....', '....gggggg....', '...gggddggg...', '..ggggddgggg..', '..ggggddgggg..', '.gggggddggggg.', '.gggggddggggg.', 'ggggggddgggggg', 'ggggggddgggggg', 'ggggggddgggggg', '.ggggg..ggggg.'], { g: C.grey, d: C.slate }).rect(5, 15, 14, 2, C.steel).rect(4, 17, 16, 5, C.bark).rect(9, 19, 6, 1, C.white),
    'trophy-bronze-bell': p => p.oval(12, 8, 6, 6, '#c77d42').rect(6, 8, 13, 7, '#c77d42').rect(4, 14, 17, 3, '#c77d42').rect(11, 0, 3, 3, C.bark).oval(12.5, 18, 2, 2, C.gold).rect(8, 5, 2, 8, '#e8a868').rect(6, 12, 13, 1, C.bark),
    'trophy-iron-collar': p => { p.oval(12, 11, 9.5, 8.5, C.steel).oval(12, 11, 6, 5.4, null); [[3, 7], [7, 3], [12, 1], [17, 3], [21, 7]].forEach(([x, y]) => p.rect(x - 1, y, 2, 3, C.grey)); p.rect(9, 17, 6, 5, C.gold).dots(C.ink, [11, 19], [12, 19]); },
    'trophy-tin-pail': p => p.poly([[4, 8], [20, 8], [17, 21], [7, 21]], C.grey).oval(12, 8, 8, 2.6, C.steel).line(4, 7, 7, 2, C.steel).line(19, 7, 16, 2, C.steel).line(7, 2, 16, 2, C.steel).rect(6, 13, 12, 1, C.steel).rect(8, 11, 1, 8, C.white).dots(C.ink, [14, 16], [15, 17]),
    'trophy-wooden-spoon': p => spoon(p, C.brown),
    'trophy-golden-wooden-spoon': p => spoon(p, C.gold).dots(C.white, [18, 4], [17, 5], [19, 5], [18, 6], [18, 5], [4, 17], [3, 18], [5, 18], [4, 19], [4, 18]),
    'trophy-goat-association-cup': p => cup(p, C.grey).sprite(7, 4, ['cc......cc', '.cc....cc.', '..cccccc..', '...cccc...', '....cc....'], { c: C.steel }).rect(7, 19, 2, 2, C.gold),
    'trophy-european-champion': p => cup(p, C.gold).dots(C.blue, [9, 5], [12, 4], [14, 5], [8, 7], [15, 7], [9, 9], [14, 9], [12, 10]).rect(8, 18, 8, 3, C.navy),
    'trophy-world-cup-winner': p => p.oval(12, 7, 6, 6, C.blue).on([C.blue], q => q.oval(9, 6, 3, 2.4, C.green).oval(14, 9, 3, 2, C.green).oval(14, 3, 2, 1.4, C.green)).poly([[7, 11], [17, 11], [14, 18], [10, 18]], C.gold).rect(7, 18, 10, 3, C.gold).rect(7, 20, 10, 2, C.leaf),
    'trophy-better-than-a-carrot': p => p.poly([[8, 7], [17, 12], [4, 22]], C.orange).line(9, 12, 12, 13, C.amber).line(7, 16, 9, 17, C.amber).line(13, 9, 17, 3, C.green, 2).line(14, 9, 21, 6, C.green, 2).line(13, 8, 12, 2, C.leaf, 2),

    // Awards
    'award-centurion': p => p.oval(12, 8, 10, 7, C.red).rect(1, 9, 22, 7, null).oval(12, 12, 7, 7, C.gold).rect(5, 12, 14, 8, C.gold).rect(8, 11, 8, 3, C.ink).rect(11, 11, 2, 11, C.ink).rect(5, 20, 5, 2, C.amber).rect(14, 20, 5, 2, C.amber).rect(11, 5, 2, 6, C.amber).line(4, 3, 7, 7, C.wine).line(20, 3, 17, 7, C.wine).line(12, 1, 12, 4, C.wine),
    'award-loyal-herder': p => p.line(8, 22, 8, 7, C.tan, 2).line(8, 7, 10, 3, C.tan, 2).line(10, 3, 15, 3, C.tan, 2).line(15, 3, 16, 8, C.tan, 2).line(14, 8, 15, 8, C.tan).oval(14.5, 14, 2.6, 2.6, C.red).oval(19, 14, 2.6, 2.6, C.red).poly([[12, 15], [22, 15], [17, 21]], C.red),
    'award-triple-a-battery': p => p.rect(6, 4, 12, 18, C.slate).rect(9, 2, 6, 2, C.grey).rect(6, 4, 12, 6, C.gold).rect(11, 12, 2, 1, C.white).rect(10, 13, 1, 6, C.white).rect(13, 13, 1, 6, C.white).rect(10, 15, 4, 1, C.white),
    'award-malt-er-ego': p => p.rect(10, 1, 4, 3, C.bark).rect(10, 4, 4, 4, C.brown).rect(7, 8, 10, 14, C.brown).rect(7, 11, 10, 8, C.cream).sprite(7, 13, ['.mmm..mmm.', 'mmmmmmmmmm', 'mm..mm..mm'], { m: C.ink }).dots(C.ink, [10, 11], [13, 11]).rect(8, 9, 1, 2, C.tan),
    'award-bleat-of-faith': p => { head(p, 6, 8, C.white, C.tan); p.oval(12, 4, 7, 2.6, C.gold).oval(12, 4, 5, 1.2, null); },
    'award-clearance-sale': p => p.poly([[2, 11], [11, 2], [21, 2], [21, 12], [12, 21]], C.red).rect(16, 5, 2, 2, C.ink).line(9, 15, 14, 9, C.white).dots(C.white, [9, 10], [10, 10], [9, 11], [10, 11], [13, 14], [14, 14], [13, 15], [14, 15]),
    'award-captainless': p => p.oval(12, 9, 9.5, 5.4, C.white).rect(5, 11, 14, 4, C.navy).rect(5, 13, 14, 1, C.gold).oval(12, 16, 8, 2, C.ink).rect(10, 6, 4, 4, C.gold).rect(10, 19, 1, 2, C.steel).rect(13, 19, 1, 2, C.steel),
    'award-by-a-crabs-eye': p => crab(p, C.orange).rect(9, 15, 6, 1, C.ink),
    'award-by-a-crabs-tear': p => crab(p, C.blue).rect(9, 15, 6, 1, C.ink).dots(C.blue, [9, 14], [14, 14]).rect(16, 8, 2, 3, C.sky),
    'award-balancing-act': p => p.rect(11, 3, 2, 17, C.gold).rect(7, 20, 10, 2, C.amber).rect(3, 5, 18, 2, C.gold).line(4, 7, 2, 13, C.grey).line(4, 7, 7, 13, C.grey).line(19, 7, 17, 13, C.grey).line(19, 7, 22, 13, C.grey).rect(1, 13, 7, 2, C.gold).rect(16, 13, 7, 2, C.gold).rect(3, 11, 3, 2, C.white).rect(18, 11, 3, 2, C.brown),
    'award-red-ed': p => head(p.oval(12, 12, 10.6, 10.6, C.cream), 6, 6, C.red, C.wine),
    'award-undefeated': p => p.rect(3, 2, 18, 11, C.gold).poly([[3, 13], [21, 13], [18, 18], [12, 22.5], [6, 18]], C.gold).rect(5, 4, 14, 9, C.leaf).poly([[5, 13], [19, 13], [16, 17], [12, 20], [8, 17]], C.leaf).sprite(7, 6, ['....cc....', '....cc....', '...cccc...', 'cccccccccc', '.cccccccc.', '..cccccc..', '.ccc..ccc.', '.cc....cc.'], { c: C.white }),
    'award-little-l': p => p.sprite(1, 1, ['..........gg..........', '..........gg..........', '.........gggg.........', '.........gggg.........', '........gggggg........', '........gggggg........', 'gggggggggggggggggggggg', '.gggggggggggggggggggg.', '..gggggggggggggggggg..', '...gggggggggggggggg...', '....gggggggggggggg....', '.....gggggggggggg.....', '.....gggggggggggg.....', '....gggggggggggggg....', '....gggggggggggggg....', '....gggggg..gggggg....', '...ggggg......ggggg...', '...ggg..........ggg...', '...g..............g...'], { g: C.gold }).rect(10, 7, 2, 7, C.ink).rect(10, 13, 5, 2, C.ink),
    'award-smooth-peach': p => p.oval(8.5, 13, 6.6, 7.6, C.peach).oval(15, 13, 6.6, 7.6, C.peach).line(12, 7, 11, 14, C.orange).oval(16, 17, 3, 3, C.pink).rect(11, 2, 2, 5, C.bark).poly([[13, 5], [18, 1], [22, 4], [17, 6]], C.green),
    'award-oh-deer': p => p.sprite(2, 1, ['h..h............h..h', 'h..h............h..h', 'hh.h..h......h..h.hh', '.hhhh.h......h.hhhh.', '...hhhh......hhhh...', '.....hhh....hhh.....', '......hhccccHH......', '.cc...cccccccc...cc.', '.cccccccccccccccccc.', '..cccccecccceccccc..', '......cecccceC......', '......cccccccc......', '......cccccccc......', '.......cwwwwc.......', '.......wwwwww.......', '.......wwnnww.......', '.......wwnnww.......', '........wwww........'], { h: C.bark, H: C.bark, c: C.tan, C: C.tan, e: C.ink, w: C.cream, n: C.ink }),
    'award-dynamic-duo': p => { head(p, 0, 2, C.white, C.tan); p.outline(); head(p, 11, 8, C.brown, C.cream); },
    'award-lone-goat': p => { p.poly([[4, 9], [20, 9], [23, 23], [1, 23]], C.red); head(p, 6, 2, C.white, C.tan); p.rect(8, 7, 8, 2, C.ink).dots(C.gold, [10, 7], [13, 7]).rect(9, 16, 6, 5, C.gold).rect(11, 17, 3, 1, C.ink).rect(11, 17, 1, 3, C.ink).rect(11, 19, 3, 1, C.ink); },
    'award-treble-winners': p => p.poly([[2, 6], [7, 12], [12, 3], [17, 12], [22, 6], [20, 20], [4, 20]], C.gold).rect(4, 17, 17, 3, C.amber).oval(2, 6, 1.6, 1.6, C.red).oval(12, 3, 1.6, 1.6, C.blue).oval(22, 6, 1.6, 1.6, C.red).rect(11, 13, 3, 3, C.red).rect(6, 14, 2, 2, C.blue).rect(17, 14, 2, 2, C.blue),
    'award-you-have-bought-yourself-a-goat': p => { head(p, 1, 1, C.cream, C.brown); p.outline().poly([[11, 15], [15, 11], [23, 11], [23, 20], [15, 20]], C.green).rect(14, 15, 1, 1, C.ink).rect(17, 14, 4, 1, C.white).rect(17, 14, 1, 2, C.white).rect(17, 16, 4, 1, C.white).rect(20, 16, 1, 2, C.white).rect(17, 18, 4, 1, C.white).rect(19, 13, 1, 7, C.white); },
    'award-prime-time': p => { p.rect(4, 2, 16, 20, C.slate).rect(6, 4, 12, 5, '#b7d6a3').rect(13, 5, 3, 1, C.ink).rect(15, 5, 1, 3, C.ink); [11, 14, 17].forEach(y => [6, 9, 12].forEach(x => p.rect(x, y, 2, 2, C.white))); p.rect(16, 11, 2, 2, C.orange).rect(16, 14, 2, 5, C.red); },
    'award-moonlight-shadow': p => p.oval(12, 12, 10.6, 10.6, C.navy).oval(11, 11, 6.6, 6.6, C.cream).oval(14.5, 9, 5.6, 5.6, C.navy).dots(C.white, [18, 6], [16, 11], [19, 14], [5, 17], [14, 19]).dots(C.sky, [18, 5], [18, 7], [17, 6], [19, 6]),
    'award-not-obsolete-yet': p => p.rect(2, 2, 20, 20, C.navy).rect(6, 2, 11, 7, C.grey).rect(13, 3, 3, 5, C.slate).rect(5, 12, 14, 10, C.white).rect(7, 14, 10, 1, C.steel).rect(7, 16, 10, 1, C.steel).rect(7, 18, 6, 1, C.steel).rect(20, 2, 2, 2, null),
    'award-funfhundert': p => p.poly([[11, 4], [22, 22], [0, 22]], C.steel).poly([[11, 4], [15, 11], [12, 10], [10, 12], [7, 11]], C.white).rect(11, 0, 1, 5, C.bark).rect(12, 0, 7, 4, C.red).rect(13, 1, 1, 1, C.white).sprite(5, 15, ['fff.fff.fff', 'f...f.f.f.f', 'ff..f.f.f.f', '..f.f.f.f.f', 'ff..fff.fff'], { f: C.gold }),
    'award-artificial-goat-pocalypse': p => p.sprite(0, 0, ['o.......o...........o...', 'oo......oo.......oooo...', '.ooo....ooo....ooooo....', '..ooooo.oooooooooo......', '..oooooooyyyyooooo......', '...ooooyyyyyyyyoooooooo.', '...oooyyyyyyyyyyyooooo..', 'oooooyyyyyyyyyyyyyoo....', '.oooyyyyyyyyyyyyyyoo....', '..ooyyyyyyyyyyyyyyooo...', '...oyyyyyyyyyyyyyyooooo.', '..ooyyyyyyyyyyyyyyoooooo', '.oooyyyyyyyyyyyyyyooo...', 'oooooyyyyyyyyyyyyooo....', '....ooyyyyyyyyyyoooo....', '....oooyyyyyyyyoooooo...', '...oooooooyyyoooo..oo...', '...ooo.ooooooooo....oo..', '..oo...oooo.oooo........', '..o.....oo....oo........', '........oo.....o........'], { o: C.red, y: C.gold }) && head(p, 5, 4, C.steel, C.slate).dots(C.red, [10, 9], [13, 9]),
    'award-need-an-hdmi': p => p.line(7, 1, 11, 5, C.steel).line(17, 1, 13, 5, C.steel).rect(2, 5, 20, 14, C.brown).rect(4, 7, 13, 10, '#22303c').rect(4, 7, 13, 2, C.sky).rect(4, 11, 13, 1, C.pink).rect(4, 14, 13, 1, C.green).rect(18, 8, 2, 2, C.gold).rect(18, 12, 2, 2, C.gold).rect(5, 19, 3, 2, C.bark).rect(16, 19, 3, 2, C.bark),
    'award-champion-conundrum': p => p.rect(2, 7, 14, 14, C.purple).oval(9, 5, 2.6, 2.6, C.purple).oval(18, 14, 2.6, 2.6, C.purple).oval(4, 14, 2.6, 2.6, null).oval(9, 20, 2.4, 2.4, null).sprite(8, 10, ['yyyy', 'y..y', '..yy', '..y.', '....', '..y.'], { y: C.white }),
    'award-wheely-dealy': p => { wheel(p, 9, 14); p.poly([[17, 1], [23, 8], [20, 8], [20, 14], [15, 14], [15, 8], [11.5, 8]], C.green); },
    'award-wheely-negative': p => { wheel(p, 9, 9); p.poly([[17, 23], [23, 16], [20, 16], [20, 10], [15, 10], [15, 16], [11.5, 16]], C.red); },
    'award-scout-and-about': p => { p.rect(3, 13, 18, 9, C.leaf); head(p, 6, 6, C.tan, null); p.oval(12, 7, 9, 2, C.cream).rect(7, 2, 10, 5, C.cream).rect(7, 5, 10, 1, C.brown).outline().rect(6, 10, 5, 4, C.slate).rect(13, 10, 5, 4, C.slate).rect(11, 11, 2, 1, C.slate).rect(7, 11, 2, 2, C.sky).rect(14, 11, 2, 2, C.sky); },
    'award-plucked-from-obscurity': p => { head(p, 1, 5, C.white, C.tan); p.outline().oval(3, 20, 4, 4, C.leaf).oval(10, 21, 5, 4, C.green).oval(17, 20, 5, 4, C.leaf).oval(22, 21, 3, 3, C.green).outline().sprite(15, 2, ['.qqqq.', 'qq..qq', '....qq', '...qq.', '..qq..', '......', '..qq..'], { q: C.gold }).dots(C.red, [6, 20], [14, 21], [19, 19]); },
    'award-top-o-the-world': p => { p.oval(12, 15, 8.6, 8.6, C.blue).on([C.blue], q => q.oval(8, 14, 4, 3, C.green).oval(16, 18, 4, 3, C.green).oval(17, 11, 2.4, 2, C.green)); p.outline(); p.rect(8, 0, 1, 4, C.tan).rect(14, 0, 1, 4, C.tan).rect(9, 2, 5, 6, C.white).dots(C.ink, [10, 4], [12, 4]).rect(10, 6, 3, 2, C.pink).rect(7, 3, 2, 1, C.white).rect(14, 3, 2, 1, C.white); }
};

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, body) => { const head = Buffer.alloc(8); head.writeUInt32BE(body.length); head.write(type, 4); const end = Buffer.alloc(4); end.writeUInt32BE(crc(Buffer.concat([head.subarray(4), body]))); return Buffer.concat([head, body, end]); };
const png = ({ size, data }) => {
    const raw = Buffer.alloc(size * (size * 4 + 1));
    data.forEach((col, i) => { if (!col) return; const at = Math.floor(i / size) * (size * 4 + 1) + 1 + (i % size) * 4; [1, 3, 5].forEach((s, k) => { raw[at + k] = parseInt(col.slice(s, s + 2), 16); }); raw[at + 3] = 255; });
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr.set([8, 6, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};

const out = path.join(root, 'src/assets/icons'); mkdirSync(out, { recursive: true });
for (const [name, draw] of Object.entries(ICONS)) { const p = pixels(24); draw(p); writeFileSync(path.join(out, `${name}.png`), png(p.finish())); }
console.log(`${Object.keys(ICONS).length} icons written to src/assets/icons`);
