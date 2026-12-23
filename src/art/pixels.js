// A tiny pixel-art canvas. Used in the browser for goat faces and club badges, and by scripts/make-icons.mjs for the icons.
export const C = {
    ink: '#241a1c', white: '#fbf6e6', cream: '#ecd9ad', tan: '#d0a062', brown: '#94603a', bark: '#603c28', gold: '#f8c835', amber: '#cf8c1f',
    red: '#e0483e', wine: '#9c2f3b', green: '#62bb4f', leaf: '#33824a', blue: '#4c93e6', navy: '#2d569f', grey: '#b3babd', steel: '#717a84', slate: '#474d58',
    pink: '#f4a3b5', purple: '#9566cb', orange: '#f28f30', sky: '#a3daf3', peach: '#fbbb84', black: '#2f2a30'
};

const mix = (hex, target, amount) => {
    const [a, b] = [hex, target].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    return `#${a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`;
};
export const darker = (hex, amount = 0.24) => mix(hex, '#1c1030', amount);
export const lighter = (hex, amount = 0.28) => mix(hex, '#fffbe8', amount);

export const pixels = (size) => {
    const data = new Array(size * size).fill(null);
    let only = null; // when set, paint only on top of these colours
    const get = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? null : data[y * size + x]);
    const dot = (x, y, col) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= size || y >= size) return; if (only && !only.includes(data[y * size + x])) return; data[y * size + x] = col; };
    const p = {
        size, data, get,
        rect: (x, y, w, h, col) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, col); return p; },
        dots: (col, ...points) => { points.forEach(([x, y]) => dot(x, y, col)); return p; },
        oval: (cx, cy, rx, ry, col) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) dot(x, y, col); return p; },
        line: (x1, y1, x2, y2, col, thick = 1) => { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1); for (let i = 0; i <= n; i++) p.rect(Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n), thick, thick, col); return p; },
        poly: (points, col) => {
            for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
                let inside = false;
                for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [xi, yi] = points[i]; const [xj, yj] = points[j]; if ((yi > y + 0.01) !== (yj > y + 0.01) && x < (xj - xi) * (y + 0.01 - yi) / (yj - yi) + xi + 0.01) inside = !inside; }
                if (inside) dot(x, y, col);
            }
            return p;
        },
        sprite: (x, y, rows, colours) => { rows.forEach((row, j) => [...row].forEach((ch, i) => { if (colours[ch]) dot(x + i, y + j, colours[ch]); })); return p; },
        on: (colours, draw) => { only = colours; draw(p); only = null; return p; },
        // Light from the top left, shadow at the bottom right
        shade: () => {
            const src = [...data]; const at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? null : src[y * size + x]);
            for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = at(x, y); if (!c || c === C.ink) continue; if (!at(x + 1, y) || !at(x, y + 1)) data[y * size + x] = darker(c); else if (!at(x - 1, y) || !at(x, y - 1)) data[y * size + x] = lighter(c); }
            return p;
        },
        outline: (col = C.ink) => {
            const src = [...data]; const at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? null : src[y * size + x]);
            for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) data[y * size + x] = col;
            return p;
        },
        finish: () => p.shade().outline(),
        behind: (colourAt) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!data[y * size + x]) data[y * size + x] = colourAt(x, y); return p; }
    };
    return p;
};

// A steady number from some text, so the same goat or club always looks the same
export const hash = (text) => { let h = 2166136261; for (const ch of String(text)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
