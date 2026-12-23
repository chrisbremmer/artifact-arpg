/** What the Mender says while putting you back together. Early deaths tell a story in order; later ones vary. */
const FIRST = [
  'There you are. In eleven pieces, but there you are.',
  'The gold goes where the break was. Leave it be. It holds better than the clay did.',
  'You ask who made you every time. You will not remember that I told you.',
  'I have mended this shoulder before. I know my own work.',
  'The others in the heap were made the same week as you. Same clay, same fire. Hit them anyway.',
  'He used to come down here and look at the broken ones. Then he stopped looking.',
  'You are more gold than clay by now. I am running low, so do me a favour and duck.',
  'There is one of you that never broke. He is very proud of it.',
];
const LATER = ['Hold still. This bit is hot.', 'Better. Uglier. Better.', 'You got further. The heap noticed.', 'I kept the piece you thought you lost.', 'Again, then.', 'That is a clean break. You are improving.'];
export const menderLine = (deaths: number) => ({ who: 'The Mender', text: FIRST[deaths - 1] ?? LATER[deaths % LATER.length]! });
export const WIN = { who: 'The Mender', text: 'Well. You are out, and you are in one piece. More or less. Come back and tell me what it is like.' };
