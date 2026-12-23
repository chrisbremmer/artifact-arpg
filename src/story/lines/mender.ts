// The Mender. Tired, exact, kind in a way that would rather not be noticed. Talks about hands, breaks and gold. Never says "I made you".
import { line, type Chat, type Line } from '../talk.ts';
const m = line('mender');

/** Said over the end screen while the gold goes in. The first eight come in order; after that the run decides. */
export const DEATH_FIRST = [
  'There you are. In eleven pieces, but there you are.',
  'The gold goes where the break was. Leave it be. It holds better than the clay did.',
  'You ask who made you every time. You will not remember that I told you.',
  'I have mended this shoulder before. I know my own work.',
  'The others in the heap were made the same week as you. Same clay, same fire. Hit them anyway.',
  'The Maker used to come down here and look at the broken ones. Then the looking stopped.',
  'You are more gold than clay by now. I am running low, so do me a favour and duck.',
  'There is one of you that never broke. It is very proud of that.',
];
export const DEATH_BY: Record<string, string[]> = {
  waster: ['Waster. They hit where you are. Be somewhere else.', 'Flattened. I have had to guess at the ribs.'],
  slipjar: ['Clay in every crack. Slipjars. Check the jars that look innocent.', 'You stood in the puddle. We both know you stood in the puddle.'],
  saggar: ['Dented, front to back. A Saggar only has a front. Remember the rest of it.'],
  crockling: ['Forty small bites. You were eaten by cups.', 'Crocklings. Swing wide, or do not swing.'],
  bellwarden: ['Your left side is still humming. Bellwarden. Go for the ringer.'],
  ladler: ['Glaze burns, all in a neat line. The Ladler pours slowly. Cross behind it.'],
  glasswight: ['Two clean cuts. Glasswights always make two. Wait for the second.'],
  vatling: ['You broke it into smaller ones, and the smaller ones broke you. There is a lesson there. I am busy.'],
  platter: ['Run over by a dish. I will say nothing.'],
  tileback: ['Tiles in your tiles. Turn a Tileback over. It hates that.'],
  stoker: ['Scorched on one side only. So you do know how to turn round.'],
  cinderling: ['Cinderling. When it swells, that is your cue to leave.'],
  firedog: ['A Firedog. It waits for you to go first. Do not go first.'],
  ashmoth: ['Soot in your eyes. They have to land some time.'],
  conewarden: ['It drew you a map of where not to stand, and you stood there.'],
  kneader: ['The Kneader. It only knows one thing to do with clay, and it did it.', 'Pressed flat and folded twice. It thinks it is helping.', 'It has been kneading since the Maker left. Nobody told it to stop.'],
  lustre: ['She coated you. Three layers. I have been scraping since noon.', 'Mother Lustre. All that shine, and she cannot stand to be looked at closely.'],
  unbroken: ['So you met. Not one chip on it, I suppose. No.', 'It hits hard for something that has never been hit.', 'You got a mark on it. I can tell. There is white under your nails.'],
};
export const DEATH_LATER = [
  'Hold still. This bit is hot.', 'Better. Uglier. Better.', 'I kept the piece you thought you lost.', 'Again, then.', 'That is a clean break. You are improving.', 'This piece is not yours. It fits, though. Keep it.',
  'You cannot feel this. I tell everyone that.', 'Do not look down until I have found your knees.', 'I was having a quiet evening.', 'One day the gold will be holding hands with itself, and there will be no clay in between.',
];
export const DEATH_BEST = ['Room {room}. That is new ground. Bring me back a floor plan.', 'Further than you have ever been. The heap noticed.', 'Room {room}. I had to send Pip further than Pip likes.'];
export const WIN_LINES = [
  'You came back in one piece. I had the gold hot and everything.',
  'It broke. It really broke. Give me a moment. I will need the small brush.',
  'Out the far side, and you still came back here. The door does open both ways, you know. I left it like that on purpose.',
  'Sit. No, there is nothing to mend. Sit anyway.',
];

export const MENDER: Line[] = [
  m('hello', 100, null, 'You are awake. Good. Walk about. If anything falls off, bring it here.', 'I mend. That is all I do now. Bring me gold leaf and I can mend you a little better than you were.'),
  m('leaf', 90, c => c.s.leafGot > 0 && c.n >= 1, 'You are carrying leaf. It gets into the cracks down there, and comes out in the ones who fall.', 'Give it here and I will put it somewhere useful.'),
  m('hands', 50, c => c.n >= 2, 'You keep looking for my face. There is a lamp, and there is the work. Look at those.'),
  m('down', 48, c => c.n >= 3, 'You want to know why you go down.', 'There was a fire at the bottom of all this. It kept the city warm. Then it was shut in, and the cold came down from the top.', 'You were made to carry fire. So carry it.'),
  m('heap', 46, c => c.n >= 4, 'The heap. Yes. Everything that came out wrong went on the heap.', 'It was easier than looking at it. That is not an excuse. I am telling you how it was.'),
  m('maker', 44, c => c.n >= 6, 'The Maker made one good pot. Truly good. Not a bubble, not a warp.', 'After that, every other pot was only a pot that was not that one.', 'Pass me the small brush.'),
  m('stopped', 42, c => c.n >= 9, 'People say the Maker died, or climbed into the kiln, or walked off into the hills.', 'It is a big thing to stop doing what you are good at. People would rather you were dead.'),
  m('why', 40, c => c.n >= 12, 'Why gold?', 'You could hide a break. Clay dust and glue, a bit of paint, and nobody would know. I knew someone who did it like that.', 'I would know.'),
  m('heavy', 38, c => c.n >= 16, 'You are heavier than you were. That is the gold.', 'You were made light, so you could be thrown away without much thought. Try throwing you away now.'),
  m('count', 36, c => c.n >= 25, 'Twenty-five times. I have not counted. Pip counts.', ['pip', 'Twenty-five! And who sweeps? Ask me who sweeps!'], 'Nobody asked, Pip.'),
  m('fifty', 36, c => c.n >= 50, 'Fifty.', 'There is hardly a hand-span of you left that has not been broken, and you still walk in here as though it were the first time.', 'I could not have made that. I want you to know that. Nobody could make that.'),
  // Bosses
  m('kneader', 70, c => (c.s.met.kneader ?? 0) >= 1 && !c.s.broke.kneader, 'You met the Kneader. The hands, yes.', 'It was built to do the dull part. Wedge the clay, press out the air, over and over. It was never told it could stop.', 'It does not hate you. It thinks you still have air in you.'),
  m('kneaderDown', 72, c => (c.s.broke.kneader ?? 0) >= 1, 'The Kneader is broken, then.', 'It will pull itself together. It is very good at that. But it had an evening off, and I do not think it ever had one.'),
  m('lustre', 70, c => (c.s.met.lustre ?? 0) >= 1 && !c.s.broke.lustre, 'Mother Lustre was the finest hand with a glaze there ever was. She could make mud look like morning.', 'Somebody told her once that the pot underneath did not matter. I have been sorry about that for a long time.'),
  m('lustreDown', 72, c => (c.s.broke.lustre ?? 0) >= 1, 'You got through the glaze. What was under it?', 'Plain clay. A thumbed little pot. The first thing she ever let anyone see her make.', 'I had one just like it. I do not know where it went.'),
  m('white', 74, c => (c.s.met.unbroken ?? 0) >= 1 && !c.s.wins, 'You have seen it now. White all through. You could read by it.', 'It sat on a shelf by itself, and everyone who came past said how perfect it was. Nobody ever drank out of it.', 'Think about that, when it is standing on your chest.'),
  // After winning
  m('win1', 95, c => c.s.wins >= 1, 'I have it here. All the pieces. It was not hard to carry, in the end.', 'It asked me not to use gold. It asked for something that would not show.', 'I told it I do not do that sort of work any more.'),
  m('win2', 60, c => c.s.wins >= 2, 'It goes back down. I mend it and it goes straight back, and it shuts the kiln door behind it.', 'I know what you are thinking. You go back too.'),
  m('win3', 60, c => c.s.wins >= 3, 'It stayed an extra minute this time. It looked at the seam in its wrist and moved its hand about.', 'It said the gold was a little warm. I said yes. It is.'),
  m('win5', 60, c => c.s.wins >= 5, 'You notice it talks to you now, before you fight. It never used to talk to anyone.', 'You break it more gently than you used to. Or it lets you. I cannot tell from the pieces.'),
  // Last run
  m('early', 30, c => !!c.r && !c.r.won && c.r.room <= 2 && c.n >= 5, 'That was quick. I had not put the lid back on the gold.'),
  m('hundred', 30, c => c.s.kills >= 500, 'Five hundred pots, Pip says. Broken by you.', 'I am not cross. They were broken before. You only made it official.'),
  m('cones', 34, c => !!c.r?.won && c.r.cones >= 3, 'You turned the heat up yourself, and went in anyway.', 'A pot that is fired hotter rings higher. Did you know that? Tap your arm.'),
  // The thumbprints
  m('print1', 64, c => c.prints >= 1, 'A thumbprint. Well. Pots have those. Somebody has to hold them.'),
  m('print3', 65, c => c.prints >= 3, 'You are collecting them. Three, is it.', 'You could stop there. Three is a good number. It would make a nice set.'),
  m('print5', 66, c => c.prints >= 5, 'Five. All the same thumb, you say. A nick on the left side, where a wire slipped once.', 'That must have hurt.'),
  m('print7', 99, c => c.prints >= 7, 'All seven. Give me your hand. No, the flat of it. Hold it up against mine.', 'There. That is the nick. I was nineteen, and showing off.',
    'I made one good pot, and I could not bear the rest of you for not being it. So I put you on the heap and shut the door. Then I heard you moving about in there.', 'I did not stop being the Maker because the work went wrong. I stopped because I had been wrong about the work.',
    'Anyone can make a thing once. You just have to be lucky for an afternoon.', 'This is the other half. This is the half I skipped.', 'Now hold still. You have a chip.'),
  m('after', 80, c => c.prints >= 7 && c.s.heard.includes('m.print7') && c.s.wins >= 1, 'It asked me today who I was. The white one. I had its wrist in my hand.', 'I said, I am the one who mends you. It thought about that. It said, is that all?', 'I said it is quite a lot, actually.'),
];
export const MENDER_CHAT: Chat[] = [
  { who: 'mender', text: 'Mind the slab. The glue is wet.' }, { who: 'mender', text: 'You can go. You are finished. For now.' }, { who: 'mender', text: 'If it aches before rain, that is normal. If it leaks, come back.' },
  { who: 'mender', text: 'Leaf, or are you just standing in my light?' }, { who: 'mender', text: 'Turn round. Yes, that one is holding nicely.' }, { who: 'mender', text: 'I like the quiet. You are part of it, most days.' },
  { who: 'mender', text: 'I have a bowl to finish before you break again. No pressure.', when: c => c.n >= 3 }, { who: 'mender', text: 'It was {foe}, was it not? I can tell by the edges.', when: c => !!c.r?.killer && !c.r.won }, { who: 'mender', text: 'Room {room}. Hm. Not bad.', when: c => !!c.r && c.r.room >= 7 && !c.r.won },
  { who: 'mender', text: 'You walked back in on your own legs. I am still not used to it.', when: c => !!c.r?.won }, { who: 'mender', text: 'Put your thumb here and press. Good. We will make a mender of you yet.', when: c => c.prints >= 7 },
];
