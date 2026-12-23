// Ways of playing a live match, for the simulators.

// A sensible player: the best team talk, a swap when a benched goat suits the next round, all out when it is close.
export const smartMatch = (match, rules, state, lineup) => {
    const team = Object.values(lineup).filter(Boolean);
    const total = (talk) => team.reduce((t, g) => t + match.talkEffect(g, talk), 0);
    const talk = Object.keys(match.TALKS).sort((a, b) => total(b) - total(a))[0];
    let s = match.beginMatch(state, lineup, talk);
    const stats = state.competition.details.keyAttributes;
    while (!match.isLastRound(s)) {
        const { live } = s.competition; const { p, o } = match.matchScore(live); const stat = stats[live.rounds.length];
        if (live.rounds.length) {
            const power = (g, slot) => rules.goatPower({ ...g, condition: match.liveCondition(live, g) }, [stat], match.roleOfSlot(slot).bonuses) * (1 + match.talkEffect(g, talk));
            const options = Object.entries(live.lineup).flatMap(([slot, id]) => match.getBench(s.goats, live, rules.EXHAUSTED_BELOW).map(g => ({ slot, id: g.id, gain: power(g, slot) - power(s.goats.find(x => x.id === id), slot) })));
            const best = options.sort((a, b) => b.gain - a.gain)[0];
            if (best?.gain > 1.5) s = match.planSwap(s, best.slot, best.id);
        }
        const lead = (p - o) / Math.max(1, p, o);
        s = match.playRound(s, live.rounds.length && lead > 0.18 ? 'easy' : live.rounds.length && lead < -0.25 ? 'steady' : 'hard');
        if (!match.isLastRound(s)) s = match.endRound(s);
    }
    return s;
};

// Somebody who gets it all wrong: the worst team talk, and holding back in every round
export const badMatch = (match, state, lineup) => {
    const team = Object.values(lineup).filter(Boolean);
    const total = (talk) => team.reduce((t, g) => t + match.talkEffect(g, talk), 0);
    let s = match.beginMatch(state, lineup, Object.keys(match.TALKS).sort((a, b) => total(a) - total(b))[0]);
    while (!match.isLastRound(s)) s = match.playRound(s, 'easy');
    return s;
};
