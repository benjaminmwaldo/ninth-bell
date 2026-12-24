// Before the Ninth Bell: all content. Original world, cast and text.
export const HERO_IDS = ['corrow', 'wick', 'sedge', 'vesper'];
export const HEROES = {
  corrow: { name: 'Corrow Tace', kin: 'Bronze', hp: 135, atk: 20, def: 12, spd: 92, color: '#c98b4a', res: 'Resonance', max: 5,
    blurb: 'Tank. Parries and perfect beats build Resonance; heavy blows spend it.', },
  wick: { name: 'Wick Marrable', kin: 'Tallow', hp: 100, atk: 26, def: 7, spd: 104, color: '#f0c27a', res: 'Flame', max: 5,
    blurb: 'Damage. Spends her own health to stack Burn, then sets it off all at once.', },
  sedge: { name: 'Sedge Ninepence', kin: 'Reed', hp: 106, atk: 21, def: 8, spd: 122, color: '#7fb3a4', res: 'Count', max: 5,
    blurb: 'Speed. Sews Thread into enemies, then pulls it to delay them.', },
  vesper: { name: 'Vesper Quill', kin: 'Glass', hp: 98, atk: 19, def: 8, spd: 100, color: '#9cc4dd', res: 'Light', max: 5,
    blurb: 'Healer. Gathers Light every turn and spends it to mend and shield.', },
};
// Actions that are not cards.
export const DRAUGHT = { name: 'Draught', cost: 1, target: 'anyone', beats: [], item: 1, heal: .45 };
export const CHORD = { name: 'The Chord', cost: 0, target: 'enemies', beats: [900, 1400, 1900, 2400, 2700, 3000, 3700], mult: 4.5, crack: 60 };
// attack hits: [ms, kind] kind '' normal | 'x' hushed (dodge only). tgt: one | two | all
const A = (name, tgt, mult, hits, extra = {}) => ({ name, tgt, mult, hits: hits.map(h => Array.isArray(h) ? h : [h, '']), ...extra });
export const ENEMIES = {
  husk: { name: 'Husk Reaper', hp: 120, atk: 21, def: 5, spd: 96, crack: 70, scale: 1, xp: 1,
    atks: [A('Reap', 'one', 1, [1000]), A('Reap and Glean', 'one', 1.3, [900, 1500]), A('Long Swing', 'two', 0.9, [1700])] },
  mirejack: { name: 'Mirejack', hp: 190, atk: 25, def: 8, spd: 74, crack: 95, scale: .95, xp: 1,
    atks: [A('Wheel Slam', 'one', 1.4, [1500]), A('Bog Belch', 'all', 0.7, [[1300, 'x']], { ail: 'slow' })] },
  eel: { name: 'Lamp Eel', hp: 95, atk: 19, def: 3, spd: 126, crack: 55, scale: .95, xp: 1,
    atks: [A('Flicker', 'one', 1.2, [700, 950, 1200]), A('Dark Lamp', 'one', 1.1, [800, [1650, 'x']])] },
  ledger: { name: 'Ledger Knight', hp: 235, atk: 31, def: 14, spd: 92, crack: 105, scale: 1.05, xp: 1,
    atks: [A('Double Entry', 'one', 1.4, [900, 1300]), A('Strike Through', 'one', 1.6, [2000]), A('Audit', 'all', .8, [900, 1700])] },
  moth: { name: 'Moth Usher', hp: 165, atk: 29, def: 6, spd: 122, crack: 70, scale: 1.05, xp: 1,
    atks: [A('This Way Please', 'one', 1.3, [800, 1500, 1750]), A('Dust', 'all', .7, [[1200, 'x']], { ail: 'weak' })] },
  scale: { name: 'Weeping Scale', hp: 205, atk: 27, def: 10, spd: 100, crack: 90, scale: .95, xp: 1,
    atks: [A('Weigh', 'two', 1, [900, 1800]), A('Restitution', 'self', 0, [], { heal: .22 }), A('Found Wanting', 'one', 1.6, [1100, [1600, 'x']])] },
  slaghound: { name: 'Slag Hound', hp: 230, atk: 37, def: 10, spd: 130, crack: 85, scale: .85, xp: 1,
    atks: [A('Worry', 'one', 1.4, [650, 900, 1500]), A('Cinder Breath', 'all', .75, [[1100, 'x']], { ail: 'burn' })] },
  clapper: { name: 'Clapper', hp: 370, atk: 42, def: 15, spd: 80, crack: 130, scale: 1.2, xp: 1,
    atks: [A('Toll', 'one', 1.6, [1900]), A('Changes', 'all', .95, [900, 1300, 2200]), A('Swing Through', 'two', 1.2, [1000, [1700, 'x']])] },
  unfinished: { name: 'The Unfinished', hp: 280, atk: 36, def: 8, spd: 104, crack: 90, scale: 1, xp: 1,
    atks: [A('Reach', 'one', 1.3, [900, 1200]), A('Please', 'one', 1.7, [2300]), A('Recast', 'self', 0, [], { heal: .18, up: 2 })] },
  tollkeeper: { name: 'The Toll-Keeper', boss: true, hp: 1000, atk: 28, def: 11, spd: 100, crack: 190, scale: 1.6, xp: 3,
    atks: [A('Pay', 'one', 1.4, [1100, 1700]), A('Portcullis', 'two', 1.3, [2100]), A('Span and Pier', 'all', .8, [900, 1350, [2200, 'x']]), A('Small Coin', 'one', 1.5, [600, 850, 1100, 1350])],
    late: [A('Everyone Pays', 'all', 1.2, [800, 1200, 1600, [2500, 'x']])] },
  tangle: { name: 'Mother Tangle', boss: true, hp: 1900, atk: 37, def: 12, spd: 112, crack: 240, scale: 1.65, xp: 3,
    atks: [A('Shuttle', 'one', 1.5, [700, 1200, 1700]), A('Warp and Weft', 'two', 1.2, [900, 1250, 2000]), A('Hush, Now', 'all', .8, [[1300, 'x']], { ail: 'slow' }), A('Gather In', 'self', 0, [], { heal: .06, up: 2 })],
    late: [A('Every Loose End', 'all', 1.15, [700, 1000, 1300, 1600, 2400])] },
  maunder: { name: 'Aurel Maunder', boss: true, hp: 1900, atk: 43, def: 13, spd: 116, crack: 230, scale: 1.25, xp: 3,
    atks: [A('Tuning Rod', 'one', 1.5, [800, 1150, 1900]), A('Sorry', 'one', 1.9, [2600]), A('A Dozen Small Bells', 'all', .9, [700, 950, 1200, 2000]), A('Mute', 'two', 1.2, [900, [1500, 'x']], { ail: 'weak' })],
    late: [A('I Did Try', 'all', 1.15, [900, [1500, 'x'], 2100, 2350])] },
  bell: { name: 'The Ninth Bell', boss: true, hp: 2600, atk: 46, def: 14, spd: 108, crack: 270, scale: 1.8, xp: 5,
    atks: [A('Toll the First', 'all', 1.0, [1600]), A('Many Hands', 'one', 1.8, [600, 900, 1200, 1500, 2300]), A('Undertone', 'all', .9, [[1000, 'x'], 1800]), A('Call Home', 'two', 1.5, [1000, 2200])],
    late: [A('Nine', 'all', 1.7, [500, 800, 1100, 1400, 1700, 2000, 2300, 2600, 3500])] },
};
export const AIL = { burn: 'Burn', thread: 'Thread', weak: 'Frail', slow: 'Slow', up: 'Attack up', shield: 'Shield', stand: 'Guarding' };
export const CHARMS = {
  thimble: ['Dented Thimble', 'Parries restore 6% health.'],
  clinker: ['Warm Clinker', '+20% damage to burning enemies.'],
  halfpenny: ['Split Halfpenny', '2 extra energy on your first turn of each fight.'],
  tuningfork: ['Borrowed Fork', 'Perfect beats deal 15% more damage.'],
  pips: ['Apple Pips', 'Heal 5% at the start of your turn.'],
  ferrule: ['Iron Ferrule', '+18% damage taken off every blow.'],
  spindle: ['Quick Spindle', '+12% speed, and draw 1 extra card each turn.'],
  wishbone: ['Wishbone', 'Survive one killing blow each fight.'],
  mothwing: ['Moth Wing', 'Dodges have a 50% chance to grant 1 energy next turn.'],
  grudge: ['Small Grudge', 'Counters deal double damage.'],
  hourglass: ['Cracked Hourglass', '+35% Crack damage.'],
  ember: ['Kept Ember', '+15% damage.'],
  letter: ['Unsent Letter', '+30% healing done.'],
  loop: ['Loop of Hair', '+25% max health.'],
  choirpage: ['Choir Page', 'You add 50% more Harmony.'],
  lastcoin: ['Last Coin', '+35% damage while under half health.'],
};
// The road. links = next nodes. kind: story fight elite event camp boss
export const NODES = {
  start: { kind: 'story', story: 'open', links: ['o1'], x: .06, y: .62, r: 0, name: 'Milestone' },
  o1: { kind: 'fight', foes: ['husk', 'husk'], links: ['o2', 'o3'], x: .11, y: .54, r: 0, name: 'The Causeway', tutorial: true },
  o2: { kind: 'fight', foes: ['husk', 'eel'], links: ['o4'], x: .165, y: .42, r: 0, name: 'High Rows' },
  o3: { kind: 'event', event: 'well', links: ['o4'], x: .165, y: .7, r: 0, name: 'A Talking Well' },
  o4: { kind: 'elite', foes: ['mirejack', 'eel', 'husk'], links: ['o5'], x: .22, y: .56, r: 0, name: 'The Cider House' },
  o5: { kind: 'camp', story: 'camp1', links: ['o6'], x: .275, y: .66, r: 0, name: 'Camp' },
  o6: { kind: 'boss', foes: ['tollkeeper'], pre: 'toll', links: ['m1'], x: .33, y: .5, r: 0, bg: 'bg_bridge', name: 'The Toll Bridge' },
  m1: { kind: 'fight', foes: ['moth', 'ledger'], pre: 'market', links: ['m2', 'm3'], x: .4, y: .56, r: 1, name: 'Awning Street' },
  m2: { kind: 'event', event: 'pawn', links: ['m4'], x: .455, y: .42, r: 1, name: "The Pawnbroker's" },
  m3: { kind: 'fight', foes: ['scale', 'moth'], links: ['m4'], x: .455, y: .7, r: 1, name: 'Weighing Square' },
  m4: { kind: 'elite', foes: ['ledger', 'scale', 'moth'], links: ['m5'], x: .515, y: .56, r: 1, name: 'The Counting House' },
  m5: { kind: 'camp', story: 'camp2', links: ['m6'], x: .57, y: .67, r: 1, name: 'Camp' },
  m6: { kind: 'boss', foes: ['tangle'], pre: 'tangle', links: ['f1'], x: .625, y: .5, r: 1, bg: 'bg_loom', name: 'The Weaving Hall' },
  f1: { kind: 'fight', foes: ['slaghound', 'slaghound'], pre: 'slag', links: ['f2', 'f3'], x: .69, y: .56, r: 2, name: 'Slag Field' },
  f2: { kind: 'event', event: 'mould', links: ['f4'], x: .745, y: .7, r: 2, name: 'The Mould Yard' },
  f3: { kind: 'fight', foes: ['unfinished', 'slaghound'], links: ['f4'], x: .745, y: .42, r: 2, name: 'Reject Pile' },
  f4: { kind: 'elite', foes: ['clapper', 'unfinished'], links: ['f5'], x: .8, y: .54, r: 2, name: 'The Ringing Floor' },
  f5: { kind: 'camp', story: 'camp3', links: ['f6'], x: .85, y: .62, r: 2, name: 'Last Camp' },
  f6: { kind: 'boss', foes: ['maunder'], pre: 'maunder', next: 'bell', links: ['end'], x: .9, y: .42, r: 2, bg: 'bg_foundry', name: 'The Casting Pit' },
};
export const REGIONS = [
  { name: 'The Drowned Orchard', bg: 'bg_orchard' }, { name: 'Sallowmarket', bg: 'bg_market' }, { name: 'The Foundry', bg: 'bg_slag' }];
export const STORY = {
  open: { bg: 'bg_camp', lines: [
    ['', 'There are eight Makers, and each has made a people out of the stuff they love best. Bronze. Tallow. Reed. Glass. Into every one they struck a note, because a made thing will not live without one.'],
    ['', 'Now Aurel Maunder, Maker of Bells, is casting a ninth bell. Rung once, it will call every note home but his own.'],
    ['sedge', "Eleven days to the foundry. Nine if nobody stops to look at anything."],
    ['wick', "I've got about a hand and a half of me left, so I vote nine."],
    ['corrow', 'He made me, you know. Then he heard me, and put me out with the scrap.'],
    ['vesper', 'And you want to ask him why.'],
    ['corrow', 'I want to break his bell. If there is time after, I may ask.'],
    ['', 'It was the last mild week of the year. By winter the Makers would be at war. Nobody on the road said so, and everybody had packed.']] },
  toll: { bg: 'bg_bridge', lines: [
    ['', 'The bridge stood up.'],
    ['sedge', "It's a toll bridge. I have exact change."],
    ['vesper', 'I do not think it wants coin, dear. Someone made it to keep people from leaving, and never told it to stop.'],
    ['wick', "Then let's be the ones to tell it."]] },
  market: { bg: 'bg_market', lines: [
    ['', 'Sallowmarket was where the Makers came to trade in people. The stalls are still set out.'],
    ['sedge', 'Stall nineteen. That was me. Ninepence, reduced from a shilling.'],
    ['wick', 'Reduced? What was wrong with you?'],
    ['sedge', 'I counted the change out loud.']] },
  tangle: { bg: 'bg_loom', lines: [
    ['', 'Every reed person ever sold began in this hall. The loom that wove them was never switched off, only left.'],
    ['sedge', 'Hello, Mother.'],
    ['', 'A thousand threads went taut.'],
    ['sedge', "She isn't angry. She's trying to take us back in, where it's safe. She can't count how many of us there are any more."],
    ['corrow', 'Can you do this?'],
    ['sedge', 'No. Stand on my left.']] },
  slag: { bg: 'bg_slag', lines: [
    ['', 'Snow, then ash, then something that was both.'],
    ['corrow', 'This is the heap. I lay about there. I could hear the good ones being tuned.'],
    ['vesper', 'How did you get out?'],
    ['corrow', 'I stood up. It had not occurred to anyone to forbid it.']] },
  maunder: { bg: 'bg_foundry', lines: [
    ['maunder', 'Corrow. You kept the apron.'],
    ['corrow', 'It was cold.'],
    ['maunder', 'The others will use you, all of you, to kill each other by midwinter. I have seen the armies they are drawing up. This way it is one note, and then quiet. No one is burned. No one is broken.'],
    ['wick', "No one is anything."],
    ['maunder', 'I made you to be beautiful. I never worked out how to make you safe.'],
    ['vesper', 'That was never yours to make.']] },
  bell: { bg: 'bg_foundry', lines: [
    ['maunder', "It's too late to be sorry. It's already cooling. It can hear you."],
    ['', 'Below them, the ninth bell opened its hands.']] },
  camp1: { bg: 'bg_camp', lines: [
    ['wick', "Does anyone else find it rude that I'm the campfire?"],
    ['vesper', 'You offered.'],
    ['wick', 'I offered so somebody would say no.'],
    ['corrow', 'No.'],
    ['wick', 'Too late now. Sit down, you great kettle. You look cold.']] },
  camp2: { bg: 'bg_camp', lines: [
    ['sedge', "I've counted it through. If the bell rings, I'm four hundred and six people who stop. That's only the ones I know by name."],
    ['vesper', 'A lamp was carried past my window once, sixty years ago. I still have it. I think someone will still have you.'],
    ['sedge', "That's not a number."],
    ['vesper', 'No.']] },
  camp3: { bg: 'bg_camp', lines: [
    ['wick', "A thumb's width. That's me, by the way. I measured."],
    ['corrow', 'You could stop here. Let the three of us go up.'],
    ['wick', "And do what, be put away in a drawer? I'm a candle, Corrow. I'd like to have been for something."],
    ['corrow', 'You were for something at the first camp.'],
    ['', 'Nobody said anything for a while. It was a good fire.']] },
  crack: { bg: 'bg_title', lines: [
    ['', 'Corrow struck it with the only note it had never been tuned against: his own, flat, wrong, and very loud.'],
    ['', 'The crack ran from lip to crown. All over the world, made people put a hand to their chests and felt something settle.'],
    ['maunder', 'They will still have their war.'],
    ['corrow', 'Yes. But now they have to ask us.'],
    ['', 'Wick burned for eleven more days, which was nine more than she had been promised. They walked home slowly. Sedge stopped to look at everything.'],
    ['', 'That winter, when the Makers called up their armies, a good many of them did not come.']] },
  ring: { bg: 'bg_title', lines: [
    ['', 'They did not break it. Vesper laid both hands on the rim, Sedge wound the clapper in thread, and Corrow rang it once, as softly as a thing that size can be rung.'],
    ['', 'It called no one home. It only let every made person, everywhere, hear for one breath how many of the others there were.'],
    ['sedge', "I've lost count."],
    ['wick', 'Good.'],
    ['', 'The bell cooled and was only a bell. Maunder sat beside it until morning, listening to nothing.'],
    ['', 'The war came. But it was a strange war, and a short one, because the soldiers on both sides kept recognising each other.']] },
};
export const EVENTS = {
  well: { bg: 'bg_orchard', text: "A well at the end of a row of drowned trees clears its throat. It says it has been alone since the flood and would like to hear something true. It has things at the bottom that people dropped.",
    opts: [['Tell it something true', 'Vesper tells it about the lamp. The well is quiet, then gives up a charm, and something with a tune in it.', { charm: 1, card: 1 }], ['Ask for a drink', 'The water is very cold and tastes of pennies. Everyone feels better.', { heal: .5, flask: 1 }], ['Climb down and look', 'It minds. But there is a great deal down there.', { hurt: .25, charm: 2 }]] },
  pawn: { bg: 'bg_market', text: 'The pawnbroker is a coat on a stand, and it is still open for business. It will take a little of your health, a little of your time, or your best joke.',
    opts: [['A little health', 'It weighs it out fairly and pays in charms.', { hurt: .3, charm: 2 }], ['A little time', 'You mind the shop until evening and learn how things are taken apart.', { point: 1, card: 1 }], ["Wick's best joke", 'The coat does not laugh, but it pays, which Wick says is better.', { charm: 1, flask: 1 }]] },
  mould: { bg: 'bg_slag', text: 'Rows of clay moulds, each the shape of someone who was never poured. One of them is exactly the shape of Corrow, without the flaw.',
    opts: [['Break it', 'He does it quickly and says nothing. His shoulders come down an inch.', { point: 1, card: 1 }], ['Lie down in it', 'It does not fit. He laughs, the first time any of you have heard it.', { heal: 1 }], ['Search the yard', 'Among the clay: things people had in their pockets.', { charm: 2, hurt: .15 }]] },
};
export const DIFF = { gentle: { name: 'Gentle', win: 1.8, dmg: .55 }, standard: { name: 'Standard', win: 1.15, dmg: 1 }, sharp: { name: 'Sharp', win: .85, dmg: 1.3 } };
export const FOE_HP = 2.05, FOE_DMG = 2.05, FOE_CRACK = 1.6;
export const PARRY_MS = 95, DODGE_MS = 190, BEAT_MS = 75, BEAT_OK = 170;
