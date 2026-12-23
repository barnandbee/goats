// Match-day check: how much do decisions during a match matter?
//   node scripts/simulate-matches.mjs [matches]
// Plays the same herd against rivals of different strength, making no decisions, good ones and bad ones.
// Target: good decisions add about 8-10% to the score and tip close matches without beating a far better herd.
import { fileURLToPath } from 'url';
import path from 'path';
import { createServer } from 'vite';

const matches = Number(process.argv[2]) || 1500;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({ root, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom', logLevel: 'error' });
const [match, engine, career, constants, rules, utils] = await Promise.all(['match.js', 'engine.js', 'career.js', 'constants.jsx', 'rules.js', 'utils.js'].map(f => server.ssrLoadModule(`/src/${f}`)));
const { smartMatch, badMatch } = await import('./match-players.mjs');

const herd = constants.startingHerds.find(h => h.leagueLevel === 3);
const base = career.createNewGame({ name: 'Sim', style: constants.managerStyles[1], herd, kitColor: '#fff', difficulty: 'steady' });
const players = { 'no decisions': (s, l) => match.playOut(match.beginMatch(s, l)), good: (s, l) => smartMatch(match, rules, s, l), bad: (s, l) => badMatch(match, s, l) };

for (const edge of [-20, -10, 0, 10, 20]) {
    const quality = 54; const row = [];
    for (const [name, play] of Object.entries(players)) {
        let won = 0; let p = 0; let o = 0; let tired = 0;
        for (let i = 0; i < matches; i++) {
            const goats = Array.from({ length: 7 }, (_, n) => ({ ...utils.createGoatAt(quality * rules.QUALITY_TO_STAT * (1 + edge / 100) * (n < 3 ? 1 : 0.88)), id: n + 1, condition: 85, morale: 50 + Math.random() * 40 }));
            const keyAttributes = [...constants.competitionAttributes].sort(() => 0.5 - Math.random()).slice(0, 3);
            const state = { ...base, goats, farm: { ...base.farm, captainId: 1, formation: ['vanguard', 'anchor', 'scout'] }, competition: { id: 'league', details: { requiredGoats: 3, keyAttributes, opponentName: 'Rivals', opponentRoster: engine.generateOpponentRoster(quality, 3) } } };
            const { live } = play(state, { '0_vanguard': goats[0], '1_anchor': goats[1], '2_scout': goats[2] }).competition;
            const s = match.matchScore(live); p += s.p; o += s.o; won += s.p > s.o; tired += Object.entries(live.condition).reduce((t, [, c]) => t + 85 - c, 0) / 3;
        }
        row.push(`${name}: ${Math.round(100 * won / matches)}% won, ${(p / matches).toFixed(0)}-${(o / matches).toFixed(0)}, ${(tired / matches).toFixed(0)} fitness`);
    }
    console.log(`herd ${edge >= 0 ? '+' : ''}${edge}% | ${row.join(' | ')}`);
}
await server.close();
