// The words of a live match. Clive commentates. Nan is a retired champion goat and has opinions.
// Each stat has its own event. {g} is the goat, {t} its team, {o} the other team.

export const EVENTS = {
    AGI: 'The rocks', STA: 'The long hill', STR: 'The log pull', SPD: 'The sprint', FOR: 'The hedgerow', SEL: 'The tasting table',
    BRV: 'The bridge', DIS: 'The standing still', INT: 'The gate puzzle', MQL: 'The milk tasting', WQL: 'The fleece inspection', condition: 'The vet\'s table'
};

const INTRO = {
    AGI: ['On to the rocks. They have been moistened.', 'The rocks next: eleven ledges, one of them painted on.'],
    STA: ['The long hill. It goes up for a while and then keeps doing that.', 'Time for the long hill. The leaders are expected by teatime.'],
    STR: ['The log pull. The log has been weighed and has asked us not to say.', 'Out comes the log. It is undefeated since March.'],
    SPD: ['The sprint. Eighty metres, slightly downhill, straight at a bucket.', 'They are lining up for the sprint. Most of them are facing the right way.'],
    FOR: ['The hedgerow. Four minutes, no cutlery.', 'It is the hedgerow round. The hedge has been told to be brave.'],
    SEL: ['The tasting table. Six leaves, one of which is a receipt.', 'The tasting table is laid. Judges are looking for discernment.'],
    BRV: ['The bridge. We are assured there is nobody living under it.', 'Next, the bridge. The troll has signed the paperwork.'],
    DIS: ['The standing still. The cruellest event in the sport.', 'It is the standing still, and already somebody has not.'],
    INT: ['The gate puzzle. One latch, two bolts and a sign saying "push".', 'The gate puzzle. The record is nine seconds. The average is a Tuesday.'],
    MQL: ['The milk tasting. The judges have brought their own spoons.', 'Milk tasting now. Please, no flash photography.'],
    WQL: ['The fleece inspection. Gloves on, everybody.', 'Fleeces next. The head judge has closed both eyes to concentrate.'],
    condition: ['The vet\'s table. Everybody breathe in.', 'A visit from the vet, who has cold hands and high standards.']
};

const GOOD = {
    AGI: ['{g} goes up the rocks like a rumour.', '{g} lands on a ledge the size of a biscuit and looks bored.', 'Four hooves, one pebble. {g} makes it look like furniture.', '{g} finds a route the map has been denying for years.', '{g} is on top already and has started a small queue.'],
    STA: ['{g} is still going. The hill has begun to flag.', '{g} reaches the top, turns round and offers to do it again.', 'No change of expression from {g} since the bottom.', '{g} overtakes a tractor. The tractor waves.', '{g} has settled into a rhythm that sounds a lot like chewing.'],
    STR: ['{g} leans in and the log reconsiders its position.', '{g} has moved the log, the rope and one of the officials.', 'The log is coming with {g}. It was not really asked.', '{g} pulls so hard that the field is now slightly to the left.', '{g} has the log going at a trot.'],
    SPD: ['{g} is away. The dust has only just heard.', '{g} takes the bucket and keeps the bucket.', '{g} goes past so fast the hat came off a man in row six.', 'That is a season\'s best from {g}, and it was mostly downhill.', '{g} crosses the line, then the car park.'],
    FOR: ['{g} has removed a metre of hedge and is asking about the next one.', '{g} locates a bramble the rest had written off.', 'Tidy work from {g}. That was a bird table.', '{g} eats from left to right, like a professional.', '{g} has found the good nettles. You can hear it from here.'],
    SEL: ['{g} sniffs, pauses, and selects the clover. Lovely judgement.', '{g} rejects the receipt. The crowd breathes again.', '{g} identifies the leaf, the tree and the year.', '{g} pushes away a dandelion that was, frankly, past it.', 'A small nod from {g}. The judges are writing that down.'],
    BRV: ['{g} walks across the bridge as if it owed {t} money.', '{g} stops halfway to admire the drop.', 'A loud noise under the bridge. {g} makes a louder one.', '{g} has gone back across to fetch the others.', '{g} looks at the troll. The troll looks at its shoes.'],
    DIS: ['{g} has not moved. A pigeon has made plans.', '{g} ignores a biscuit. That is elite behaviour.', 'Somebody has opened a crisp packet and {g} did not even blink.', '{g} is so still that two people have leaned on it.', 'A butterfly lands on {g}. The butterfly blinks first.'],
    INT: ['{g} reads the sign, ignores the sign, and is through.', '{g} lifts the latch with one horn. We have seen vets struggle with that.', '{g} opens the gate and closes it again behind. Lovely manners.', '{g} studies the bolt briefly and it gives itself up.', '{g} simply walks round the gate. The rulebook allows it.'],
    MQL: ['The judge has asked {g} for the recipe.', 'Notes of meadow from {g}, and a long finish.', '{g} scores highly. One judge has pocketed the jug.'],
    WQL: ['The judge\'s hand has gone into {g} up to the wrist.', '{g} has a fleece you could post a letter in.', 'Beautiful crimp on {g}. Somebody has asked for a cardigan.'],
    condition: ['The vet listens to {g} and taps a foot along.', '{g} is in such good order that the vet has sat down.', 'A clean bill of health for {g}, who ate the bill.']
};

const BAD = {
    AGI: ['{g} is going up the rocks and, at the same time, down them.', '{g} has chosen the wrong ledge and is now committed to it.', '{g} jumps, lands, and appears surprised by both.', 'Three hooves on, one hoof somewhere else entirely. That is {g}.'],
    STA: ['{g} has sat down. It may be tactical.', '{g} is being overtaken by the shade.', '{g} has stopped to look at the view, for the fourth time.', '{g} is negotiating with the hill. The hill is not moving.'],
    STR: ['{g} is pulling. The log is doing a crossword.', '{g} has dropped the rope and is eating it.', '{g} has moved the log backwards, which is at least new.', 'Plenty of noise from {g}, and the log slept through it.'],
    SPD: ['{g} sets off beautifully in the direction of the tea tent.', '{g} heard the starting whistle and is thinking it over.', '{g} is running well, but in a circle.', '{g} finishes just ahead of a man putting the cones away.'],
    FOR: ['{g} has eaten a glove. No points for gloves.', '{g} is staring at the hedge. The hedge is winning.', '{g} finds a single leaf and seems satisfied.', '{g} has gone for the officials\' sandwiches again.'],
    SEL: ['{g} has eaten the receipt.', '{g} picks the plastic fern. A silence falls.', '{g} chooses the tablecloth.', '{g} would like all six, please, and will not be moved.'],
    BRV: ['{g} gets one hoof on the bridge and remembers an appointment.', 'The bridge creaks. {g} has left the county.', '{g} is frightened of the bridge, the river and a duck.', '{g} will cross only if somebody holds the troll.'],
    DIS: ['{g} managed four seconds, which is a personal best.', '{g} was standing still until the crisps came out.', '{g} is following a wasp. It is going poorly for them both.', '{g} has wandered off to stand still somewhere else.'],
    INT: ['{g} is pushing the side with the hinges.', '{g} has solved the gate by lying down next to it.', '{g} is eating the sign. It said "push".', '{g} charges the gate. The gate has seen this before.'],
    MQL: ['The judge has put the spoon down after {g}. Gently, but down.', 'Hints of cabbage from {g}, and then rather more than hints.', '{g}\'s jug has been moved to a table by itself.'],
    WQL: ['There is half a hedge in {g}\'s fleece, and somebody lives in it.', '{g} has been leaning on the creosote.', 'The comb went into {g} a while ago and we are hopeful.'],
    condition: ['The vet has written a long word next to {g}\'s name.', '{g} coughs, and a moth comes out.', '{g} would not get on the table and then would not get off it.']
};

// Nan's replies
const NAN_GOOD = ['I taught that. Nobody thanks you.', 'Fine. That was fine. I will not be saying it again.', 'You could see that coming if you had ears like mine.', 'Good hooves. You are born with those or you sit in the office.', 'I would have done it in half the time with a bell on.', 'That is what happens when you give them proper hay.', 'I have gone a bit warm. It will be the blanket.', 'Decent. In my day we did that before breakfast, and breakfast was a fence.', 'Now that is a goat. Write it down, Clive.', 'I had a sister like that. Unbearable, but she won things.', 'Somebody has been practising. Disgusting.', 'Very good. I hope it does not start talking about it.', 'I felt that in my good knee.', 'Yes. More of that and fewer hats.'];
const NAN_BAD = ['I have seen gateposts with more ambition.', 'That goat needs a sit down and a talking to.', 'My mother would have sold me for that.', 'I am retired and I am still offended.', 'You can blame the ground. The ground will not mind.', 'I did that once, in 2009, and I moved house.', 'Is it doing that on purpose, Clive? Do not tell me.', 'There is a lot of goat there and none of it is helping.', 'Somebody fetch a bucket. For me.', 'I would like it noted that I said nothing.', 'Too much pellet, not enough hill. I say it every week.', 'And they gave that one a name and everything.', 'I have eaten things with better technique.', 'That is a hobby, Clive. That is what a hobby looks like.'];

const CLOSE = {
    big: ['{t} take that round by a distance. The judge has put the ruler away.', 'All {t} there. {o} would like to talk about something else.', 'A big round for {t}. You can hear the bells going.'],
    win: ['{t} edge ahead in that one.', 'That round goes to {t}, and nobody is arguing apart from {o}.', '{t} have the better of it.'],
    tight: ['Almost nothing in it. The judges are sharing a pencil.', 'You could not fit a blade of grass between them.', 'Too close for comfort, and the seats were already doing that.']
};
const NAN_CLOSE = ['I need a carrot.', 'It is all in the hips, that.', 'I had them down for that. Ask anyone. Ask the horse.', 'Long way to go. Longer if you are walking.', 'Nobody look at me. I am thinking.', 'I am going to stand up now and it will take a while.'];
const FINAL = {
    win: ['That is it. {home} have won, and a man has thrown his flask in the air.', 'It is over, and it is {home}. The bells are deafening. One of them is a fire bell.', '{home} win. Scenes here, several of them near the buffet.'],
    lose: ['It is all over, and {away} take it. {home} are looking at the grass.', '{away} win. The {home} bench has gone quiet, and then hungry.', 'That is the end. {away} have it, and they are being quite loud about it.'],
    draw: ['It finishes level. Nobody is sure whether to clap.', 'A draw. Both sets of goats are celebrating, which is awkward.']
};
const NAN_FINAL = { win: ['I am not crying. Goats cannot. It is the wind.', 'Good. Now somebody shut that gate before they get ideas.', 'I would shake your hand, Clive, but you have seen my hooves.'], lose: ['Straight home, no pudding.', 'I have been beaten by better, and I have bitten better.', 'They will learn. I did not, but they will.'], draw: ['A draw is a loss that wiped its feet.', 'I came out in the cold for that.', 'Half a carrot each, then.'] };

const OPENING = ['Good afternoon, and welcome to {home} against {away}. With me is Nan, three-time regional champion and a goat.', 'Hello from the paddock, where {home} meet {away}. Nan is here, and so is the smell of victory. We think it is victory.', 'A full house today for {home} and {away}. Someone has already eaten the programme. Nan?', 'Welcome along. {home}, {away}, light drizzle and a tombola. Alongside me, as ever, Nan.', 'It is match day. {home} are out, {away} are out, and one goat got out earlier but is back.'];
const NAN_OPENING = ['It was me. I was peckish.', 'I would not be here if the barn had a television.', 'Afternoon. The grass is too short and so is your tie.', 'I played here once. I still have some of it.', 'Get on with it, Clive, some of us are old.', 'I have looked at both sides and I am worried about the sport.'];
const ALL_OUT = ['The word from the {home} bench is "all out". The goats are pretending they understood.', '{home} are going for everything here. Somebody has taken their coat off.'];
const HOLD_BACK = ['{home} are easing off to save their legs. All twelve of them.', 'A gentle pace from {home} now. One of them is humming.'];
const SWAP = ['A change for {home}: {on} comes on for {off}.', '{off} is coming off, and here is {on}, still chewing.'];
const NAN_SWAP = ['About time. I have been stamping since the first round.', 'Bold. I was never taken off. I bit anyone who tried.', 'Fresh legs. I remember those.'];

const fill = (text, words) => text.replace(/\{(\w+)\}/g, (_, k) => words[k] ?? '');
// Picks a line that has not been heard in this match
const pick = (lines, used) => {
    const fresh = lines.filter(l => !used.includes(l)); const from = fresh.length ? fresh : lines;
    const line = from[Math.floor(Math.random() * from.length)]; used.push(line);
    return line;
};

// Commentators use surnames, unless that would be confusing or silly
const shortNames = (names) => (name) => {
    const last = name.split(' ').pop();
    return name.startsWith('Lil\'') || name.includes(' the ') || names.filter(n => n.split(' ').pop() === last).length > 1 ? name : last;
};

export const openingLines = ({ home, away }, used) => [{ who: 'Clive', text: fill(pick(OPENING, used), { home, away }) }, { who: 'Nan', text: pick(NAN_OPENING, used) }];

// The lines of one round. p and o say how much of each side's round score has been earned by then (0-1).
export const roundLines = ({ home, away, round, index, count, before, swap }, used) => {
    const { stat, mine, theirs, approach } = round;
    const short = shortNames([...mine, ...theirs].map(g => g.name).concat(swap ? [swap.on, swap.off] : []));
    const lines = [];
    const say = (who, text, words = {}) => lines.push({ who, text: fill(text, { home, away, ...words }) });

    if (swap) { say('Clive', pick(SWAP, used), { on: short(swap.on), off: short(swap.off) }); say('Nan', pick(NAN_SWAP, used)); }
    say('Clive', pick(INTRO[stat] || INTRO.AGI, used));
    if (approach === 'hard') say('Clive', pick(ALL_OUT, used));
    if (approach === 'easy') say('Clive', pick(HOLD_BACK, used));
    const quiet = lines.length;

    // The best and worst goats of the round get talked about, two from each side where there are two
    const all = [...mine.map(g => ({ ...g, team: home, other: away })), ...theirs.map(g => ({ ...g, team: away, other: home }))];
    const average = all.reduce((t, g) => t + g.score, 0) / Math.max(1, all.length);
    const notable = (team) => { const s = all.filter(g => g.team === team).sort((a, b) => b.score - a.score); return s.length > 2 ? [s[0], s[s.length - 1]] : s; };
    const featured = [...notable(home), ...notable(away)].sort(() => Math.random() - 0.5);
    featured.forEach((g, i) => {
        const good = g.score >= average;
        say('Clive', pick((good ? GOOD : BAD)[stat] || (good ? GOOD : BAD).AGI, used), { g: short(g.name), t: g.team, o: g.other });
        if (i % 2 === 1 || featured.length === 2 && i === 0) say('Nan', pick(good ? NAN_GOOD : NAN_BAD, used));
    });

    const last = index === count - 1;
    if (last) {
        const p = before.p + round.p; const o = before.o + round.o; const end = p > o ? 'win' : p < o ? 'lose' : 'draw';
        say('Clive', pick(FINAL[end], used)); say('Nan', pick(NAN_FINAL[end], used));
    } else {
        const gap = Math.abs(round.p - round.o) / Math.max(1, round.p, round.o); const ahead = round.p >= round.o;
        say('Clive', pick(CLOSE[gap < 0.05 ? 'tight' : gap < 0.25 ? 'win' : 'big'], used), ahead ? { t: home, o: away } : { t: away, o: home });
        say('Nan', pick(NAN_CLOSE, used));
    }

    // Points come in during the action; the sides pull apart and close up on the way
    const action = lines.length - 2 - quiet; const wobble = () => (Math.random() - 0.5) * 0.5 / Math.max(1, action);
    lines.forEach((l, i) => {
        const done = i >= lines.length - 2 ? 1 : i < quiet ? 0 : (i - quiet + 1) / (action + 1);
        l.p = done === 0 || done === 1 ? done : done + wobble(); l.o = done === 0 || done === 1 ? done : done + wobble();
    });
    return lines;
};
