// Club badges, 24 by 24 pixels, worked out from the club's name.
import { C, pixels, hash } from './pixels.js';

const COLOURS = ['#d8443c', '#3f7fd6', '#2f8f57', '#e8b92f', '#7d56b8', '#e67e2e', '#2aa79b', '#d6568e', '#43506e', '#8c5a3a', '#8fc7e8', '#a33a4a'];
const LIGHTS = ['#fbf6e6', '#f8d765', '#a3daf3', '#f7c6b0', '#cdeab0'];
const EMBLEMS = {
    horns: (p, c) => p.sprite(7, 7, ['cc......cc', 'c........c', 'cc......cc', '.ccc..ccc.', '..cccccc..', '...cccc...', '...cccc...', '....cc....', '....cc....'], { c }),
    peak: (p, c, d) => p.sprite(5, 7, ['.....cc.......', '....cccc......', '....cccc..c...', '...cdccdcccc..', '..cdddddddccc.', '..ddddddddddd.', '.ccccdcccccccc', 'cccccccccccccc'], { c, d }),
    leaf: (p, c) => p.sprite(6, 6, ['....ccc....', '...ccccc...', '...ccccc...', '....ccc....', '.cc..c..cc.', 'ccccc.ccccc', 'cccc.c.cccc', '.cc..c..cc.', '.....cc....', '......cc...'], { c }),
    star: (p, c) => p.sprite(7, 6, ['....cc....', '....cc....', '...cccc...', 'cccccccccc', '.cccccccc.', '..cccccc..', '..cccccc..', '.ccc..ccc.', '.cc....cc.'], { c }),
    drop: (p, c) => p.poly([[12, 5], [16, 12], [8, 12]], c).oval(12, 13, 3.9, 3.6, c),
    hoof: (p, c) => p.sprite(7, 7, ['..cc..cc..', '.ccc..ccc.', '.ccc..ccc.', 'cccc..cccc', 'cccc..cccc', 'cccc..cccc', 'cccc..cccc', '.ccc..ccc.'], { c }),
    gate: (p, c) => p.rect(7, 7, 2, 10, c).rect(15, 7, 2, 10, c).rect(7, 9, 10, 1, c).rect(7, 12, 10, 1, c).rect(7, 15, 10, 1, c).line(8, 15, 15, 9, c),
    gem: (p, c, d) => p.poly([[9, 7], [16, 7], [19, 11], [12.5, 18], [6, 11]], c).rect(8, 10, 9, 1, d),
    bell: (p, c) => p.oval(12, 10, 3.6, 4, c).rect(8, 10, 9, 5, c).rect(7, 14, 11, 1, c).rect(11, 16, 3, 1, c),
    tree: (p, c) => p.poly([[12.5, 5], [17, 10], [8, 10]], c).poly([[12.5, 8], [19, 15], [6, 15]], c).rect(12, 15, 2, 3, c),
    wave: (p, c) => [8, 11, 14].forEach(y => p.sprite(6, y, ['.cc...cc...', 'cccc.cccc.c', '...ccc..ccc'], { c }))
};
const WORDS = [[/Peak|Crag|Summit|Mountain|Alpine|Highland|Cliff|Ridge|Bluff|Fell|Gorge|Canyon|Stony|Outcrop/, 'peak'], [/Clover|Meadow|Pasture|Grazer|Forag|Nettle|Bramble|Sun/, 'leaf'], [/Silver Creek|River|Water|Marsh|Spring|Puddle|Fjord|Dike|Foggy|Abyss/, 'wave'], [/Hoof|Trotter|Jumper|Bouncer|Leaper|Rambl/, 'hoof'],
    [/Emerald|Ruby|Sapphire|Obsidian|Quartz|Marble|Crystal|Granite|Basalt|Slate/, 'gem'], [/Gate|Farm|Town/, 'gate'], [/Pine|Forest|Timber|Juniper|Wood|Elder|Heather|Bracken/, 'tree'], [/Horn|Goat|Bill|Nann|Kid|Ibex/, 'horns'], [/King|Golden|United/, 'star'], [/Frost|Brew|Pumice/, 'drop']];
const TINTS = [[/Emerald|Pine|Forest|Clover/, '#2f8f57'], [/Ruby|Red/, '#d8443c'], [/Sapphire|Fjord|Frost/, '#3f7fd6'], [/Golden|Sun/, '#e8b92f'], [/Black|Obsidian|Slate|Basalt/, '#43506e'], [/Rusty|Bark|Timber/, '#8c5a3a'], [/Heather|Thistle/, '#7d56b8']];

export const clubColour = (name) => (TINTS.find(([word]) => word.test(name)) || [0, COLOURS[hash(name) % COLOURS.length]])[1];

export const drawBadge = (name, kit) => {
    const h = hash(name); const main = kit || clubColour(name); const light = LIGHTS[(h >>> 5) % LIGHTS.length]; const p = pixels(24);
    const shape = (h >>> 8) % 4;
    if (shape === 0) p.rect(3, 2, 18, 11, main).poly([[3, 13], [21, 13], [18, 18], [12, 22.5], [6, 18]], main);
    if (shape === 1) p.oval(11.5, 11.5, 9.6, 9.6, main);
    if (shape === 2) p.poly([[12, 1], [21.5, 5], [21, 14], [17, 19], [12, 22.5], [7, 19], [3, 14], [2.5, 5]], main);
    if (shape === 3) p.rect(4, 2, 16, 20, main).rect(3, 4, 18, 14, main);
    const second = LIGHTS.includes(main) ? C.slate : '#241a1c'; const tint = `#${[1, 3, 5].map(i => Math.round(parseInt(main.slice(i, i + 2), 16) * 0.72 + parseInt(second.slice(i, i + 2), 16) * 0.28).toString(16).padStart(2, '0')).join('')}`;
    p.on([main], () => {
        const pattern = (h >>> 11) % 6;
        if (pattern === 1) p.rect(12, 0, 12, 24, tint);
        if (pattern === 2) [5, 13].forEach(x => p.rect(x, 0, 4, 24, tint));
        if (pattern === 3) p.rect(0, 12, 24, 12, tint);
        if (pattern === 4) p.poly([[0, 20], [20, 0], [26, 0], [26, 4], [4, 26], [0, 26]], tint);
        if (pattern === 5) p.rect(12, 0, 12, 12, tint).rect(0, 12, 12, 12, tint);
    });
    const emblem = WORDS.find(([word]) => word.test(name))?.[1] || Object.keys(EMBLEMS)[(h >>> 14) % 11];
    EMBLEMS[emblem](p, light, main);
    return p.finish();
};
