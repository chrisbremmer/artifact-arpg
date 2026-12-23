// Pip, Old Grog, the Urn of Voices, and what the white one says once it has cracked.
import { line, type Chat, type Line } from '../talk.ts';
const p = line('pip'), g = line('grog'), u = line('urn');

// ---------- Pip: a teapot with a chip and a clipboard's worth of opinions. Fast, offended, loyal. Would deny the last one. ----------
export const PIP: Line[] = [
  p('hello', 100, null, 'Oh good, it walks. Pip. Supplies. I fetch it, I count it, I sweep it up when you are finished being it.', 'Weapons are on the rack. You get the one. When you come back in bits you may have another. That is not a reward. That is stock control.'),
  p('tongs', 90, c => c.n >= 1, 'I fished these out of the kiln. Tongs. Two of them, short, quick. For picking up hot things.', 'Everything down there is a hot thing. Use your imagination.'),
  p('wheel', 88, c => c.s.best >= 5 || c.n >= 4, 'You will never guess what I rolled in here on my own. The Wheel! Off the actual bench!', 'You throw it and it comes back. If it does not come back, I am not fetching it. I have a spout, not arms.'),
  p('pipe', 88, c => (c.s.broke.kneader ?? 0) >= 1 || c.n >= 7, 'Blowpipe. Glassmaker left it. Glassmaker also left, in a hurry, and I think those are connected.', 'Blow bubbles. Stick them on people. Pop them. It is a children\'s party with consequences.'),
  p('chip', 60, c => c.n >= 2, 'Yes, it is a chip. On the spout. Everyone looks at the chip.', 'The Mender offered to do it in gold. I said I am not a museum.'),
  p('sweep', 55, c => c.n >= 4, 'Do you know who brings you back? Every time? In a dustpan?', 'I am not asking for thanks. I am asking you to break nearer the door.'),
  p('dribble', 50, c => c.n >= 6, 'I was on the heap too, you know. I dribble. That was it. That was the whole reason. A dribble.', 'I got out because I am small and I complained. Nobody else complained. They just lay there and got angrier.'),
  p('tea', 45, c => c.n >= 8, 'I have never had tea in me. Thought I would mention it. Not fishing.', 'There is no tea. I have checked. I check on Tuesdays.'),
  p('mender', 44, c => c.n >= 10, 'The Mender does not sleep. I went past at some ungodly hour, and there they were, gluing a saucer.', 'It is not even a set. It is one saucer.'),
  p('gold', 40, c => c.n >= 14, 'I have been thinking about the gold. For the spout. Hypothetically.', 'A small bit. Tasteful. Do not tell them I asked.', ['mender', 'I can hear you, Pip.'], 'I WAS SPEAKING HYPOTHETICALLY.'),
  p('saucer', 38, c => c.n >= 20, 'It was my saucer. The one the Mender was gluing. I only had the one, and it went on the heap when I did.', 'It has a gold line down the middle now. It is a bit much. I sleep on it.'),
  p('kneader', 70, c => (c.s.broke.kneader ?? 0) >= 1, 'You broke the KNEADER? With what? That?', 'I am putting it in the book. I have started a book. It is mostly about me.'),
  p('lustre', 70, c => (c.s.broke.mother ?? 0) >= 1, 'Mother Lustre once told me I had "honest proportions".', 'I have been furious for eleven years. Well done.'),
  p('win', 95, c => c.s.wins >= 1, 'You walked in. Through the door. On feet.', 'I had the dustpan out. I had the good dustpan out. What am I meant to do with my evening?', 'Fine. Well done. Sit down before you fall over. Do NOT lean on the shelf.'),
  p('white', 62, c => c.s.wins >= 2, 'The white one looked at me when it came in on the pan. Said, "You are chipped."', 'I said, "So are you, sunshine." Best day of my life.'),
  p('hit', 75, c => c.s.prints.includes('tea'), 'We are not going to talk about what is on my base.', 'It is a thumbprint. I have had it since I was wet. It is private.'),
  p('stock', 75, c => c.s.prints.includes('stock'), 'EVERY pot. Every single pot. I had them in ORDER.', 'I have put new ones out. They are watching you.'),
  p('early', 35, c => !!c.r && !c.r.won && c.r.room === 1 && c.n >= 2, 'First room. I had not finished sweeping up from the last you.'),
  p('slipjar', 34, c => c.r?.killer === 'slipjar', 'A jar. You were beaten by a jar. I know jars. I would be mortified.'),
  p('crock', 34, c => c.r?.killer === 'crockling', 'Cups! They were CUPS! I could take a cup!'),
  p('platter', 34, c => c.r?.killer === 'platter', 'It is a plate. You stand still, it goes past. It is a PLATE.'),
  p('rich', 33, c => c.s.grogGot - c.s.grogSpent >= 150, 'You are rattling. Your pockets are full of people. Go and see Grog, it is unsettling.'),
  p('daily', 42, c => c.n >= 3, 'There is a card by the door. Today\'s Firing. Same rooms for everybody, one card a day.', 'I do not know who everybody is. I just put the card up.'),
];
export const PIP_CHAT: Chat[] = [
  { who: 'pip', text: 'Touch the stock and I will scream.' }, { who: 'pip', text: 'Busy. Obviously.' }, { who: 'pip', text: 'You are dripping fire on my floor.' }, { who: 'pip', text: 'I am short and stout. I have heard it. Do not.' }, { who: 'pip', text: 'Four weapons, one you. The arithmetic is not good.' },
  { who: 'pip', text: 'Forty-one jars. Forty. What did you do?' }, { who: 'pip', text: 'If you see a lid about this big, it is mine.' }, { who: 'pip', text: 'The {weapon}? Again? No, no. It suits you. It has a broken bit as well.', when: c => !!c.r }, { who: 'pip', text: 'Got you all back this time. Think so. What is this? Is this you?', when: c => !!c.r && !c.r.won },
  { who: 'pip', text: 'Broken by {foe}. I am writing it down. In pen.', when: c => !!c.r?.killer && !c.r.won }, { who: 'pip', text: 'Still upright! Look at you. Horrible.', when: c => !!c.r?.won },
];
/** Shouted across the room when things get broken or hit in here. */
export const PIP_SMASH = ['HEY.', 'That was STOCK.', 'I had just counted those!', 'Oh, very good. Very brave. It was a jar.', 'Stop it.', 'That one was my favourite.', 'No it was not. But it could have been.', 'I am getting the dustpan. For YOU.'];
export const PIP_HIT = ['Did you just. DID you.', 'I will tell the Mender.', 'Right.'];

// ---------- Old Grog: sells the crushed remains of pots. Slow, jolly, never quite aware of how it sounds. ----------
export const GROG: Line[] = [
  g('hello', 100, null, 'Come in, come in. Old Grog. I buy them broken, I grind them small, and I sell them on. Everybody ends up useful.', 'A pinch of the right somebody in your clay, and off you go with a bit of what they had. Lasts until you break. Most things do.'),
  g('what', 70, c => c.n >= 2, 'Grog is the trade word. Fired clay, ground down, put back in the wet stuff. Stops the new pot cracking.', 'You have some in you already, everybody does. Oh, you did not know? Well. It is nobody you would remember.'),
  g('name', 60, c => c.n >= 3, 'Was I named after it, or was it named after me? Ha!', 'No, I am asking. I ground up the fellow who knew.'),
  g('taste', 55, c => c.n >= 5, 'I try them all myself. A professional has to.', 'Monday I was a gravy boat. Lovely, but I could not stop leaning.'),
  g('fear', 50, c => c.n >= 7, 'People come over quiet at my table. I always tell them the same thing. A pot on a shelf is one pot. A pot in my jar gets into everything.', 'Then they go away. I think I say it wrong.'),
  g('mender', 45, c => c.n >= 9, 'Me and the Mender do not agree. They want it back how it was. I want it on to the next thing.', 'We share a kettle. There is no tea.'),
  g('heap', 40, c => c.n >= 12, 'I used to buy off the heap. By the barrow. Then one day the barrow bought me, if you follow. It got up.', 'That is when I took to staying indoors.'),
  g('own', 35, c => c.n >= 18, 'I have a jar with my own name on, for when I go. Pip has instructions.', ['pip', 'I have thrown away the instructions.'], 'Good lad. Then I am going nowhere.'),
  g('white', 72, c => c.s.wins >= 1, 'White porcelain! Do you know what a pinch of THAT would fetch?', ['mender', 'No.'], 'I am only saying what it would fetch.', ['mender', 'No, Grog.']),
  g('lustre', 66, c => (c.s.broke.mother ?? 0) >= 1, 'I knew Lustre when she was doing eggcups. Beautiful eggcups. You could not find the egg.'),
  g('first', 80, c => c.s.grogSpent > 0, 'There. That is a person\'s whole life, that is, and you have put it in your elbow.', 'Go on, then. Make them proud.'),
  g('short', 30, c => !!c.r && !c.r.won && c.r.room <= 2, 'Back already? They will hardly have dissolved.'),
];
export const GROG_CHAT: Chat[] = [
  { who: 'grog', text: 'Fresh in. Well. In.' }, { who: 'grog', text: 'Do not sneeze near the open jars. You will sneeze a butler.' }, { who: 'grog', text: 'Everybody ends up useful!' }, { who: 'grog', text: 'That one? Cracked wash basin. Terrible listener.' }, { who: 'grog', text: 'You are looking well fired today.' },
  { who: 'grog', text: 'I keep a few of your bits by. Nothing personal. You are very popular.', when: c => c.n >= 5 }, { who: 'grog', text: 'Won, did you? I had a jar ready and everything.', when: c => !!c.r?.won }, { who: 'grog', text: 'Bring me what you find on the floor down there. It is all somebody.' },
];

// ---------- The Urn: many voices, each in its own words. Past vessels, mostly. ----------
export const URN: Line[] = [
  u('hello', 100, null, 'Put your ear here. No, lower. There.', '"I got as far as the door." "I never got as far as the door." "What door?"', 'It keeps what was said by the ones who went before you. It does not keep it tidy.'),
  u('soup', 70, c => c.n >= 1, '"I was a soup bowl. I want it noted that I was good at it."'),
  u('kneader', 68, c => (c.s.met.kneader ?? 0) >= 1, '"The big hands fold you over at the middle. If you are not in the middle, they fold nothing, and they look so puzzled."'),
  u('jars', 66, c => c.n >= 2, '"Count the jars when you come in. Then count them again."', '"There were nine. Then there were nine, but nearer."'),
  u('song', 60, c => c.n >= 4, 'Someone in there is humming. The others wait until it has finished.', '"That was my mother\'s. She was a jug."'),
  u('lustre', 68, c => (c.s.met.mother ?? 0) >= 1, '"She told me I would be beautiful. I was. I could not move my arms."'),
  u('stoke', 58, c => c.s.best >= 13, '"In the Long Kiln the floor breathes in before it breathes out. Go on the in."'),
  u('friend', 55, c => c.n >= 7, '"We went down together, two of us, off the same shelf. I looked back and I was one of us."', 'The Urn is quiet for a bit.', '"It is all right. They are in here too."'),
  u('white', 68, c => (c.s.met.unbroken ?? 0) >= 1, '"I asked the white one what it was guarding. It said, the fire. I asked, who from? It said, from people who would use it."'),
  u('you', 50, c => c.n >= 10, 'One of the voices is yours.', '"Hold still. This bit is hot." No. That is the Mender. Yours is the one that says, "Again."'),
  u('maker', 45, c => c.n >= 14, '"The Maker sang while the wheel was going. Badly. We all came out a little crooked, because of the high notes."'),
  u('ledger', 40, c => c.n >= 22, '"Is it warm up there yet?"', '"Is it warm up there yet?"', 'They all ask that one. You could tell them something.'),
  u('win', 95, c => c.s.wins >= 1, 'The Urn is so loud you can hear it across the room.', '"Someone got out!" "Who?" "One of us!" "Which one of us?" "Does it matter?"'),
  u('white2', 64, c => c.s.wins >= 2, 'There is a new voice, very clear, and a long way from the others.', '"I do not belong in here." "No, dear. None of us do. Budge up."'),
  u('prints', 98, c => c.prints >= 7, 'For once, nobody in the Urn is talking. Then one voice, near the top.', '"So that is who it was."', '"I would have said something. If I had known. I would have said the handle was very comfortable."'),
];
/** Riddles for the thumbprints still missing come from the Urn too, see hintFor in index.ts. */
export const URN_CHAT: Chat[] = [
  { who: 'urn', text: '"Mind the step."' }, { who: 'urn', text: '"Is it still going, out there?"' }, { who: 'urn', text: '"Dash through it, not away from it." "That is what I did." "And?" "And I am in an urn."' }, { who: 'urn', text: '"I had handles once. Both sides."' }, { who: 'urn', text: '"Who has their elbow in my back?"' },
  { who: 'urn', text: '"{foe}. It was the same with me. Same corner, too."', when: c => !!c.r?.killer && !c.r.won }, { who: 'urn', text: '"Room {room}! I only ever heard stories about room {room}."', when: c => !!c.r && c.r.room >= 6 }, { who: 'urn', text: '"Throw the fire first, then follow it." "No. Follow it, then throw." "This is why we are in here."' },
];
