/**
 * Mean words that are hidden in chats and groups (the database does the same with censor(), update-78).
 * "kanker" is only hidden as a curse ("krijg de kanker", "kankerlijer", "kanker op", "kk"), never when
 * someone talks about an illness ("mijn moeder heeft kanker"). "klote" (a bad day) and "homo" (who you
 * are) stay. Hurtful phrases ("je bent lelijk", "houd je bek", "ga dood") count as mean words too.
 */
export const MEAN_WORDS = [
  "kut",
  "kutwijf",
  "kutjoch",
  "klootzak",
  "lul",
  "eikel",
  "hoer",
  "hoeren",
  "hoerenjong",
  "slet",
  "sletten",
  "mongool",
  "mongolen",
  "debiel",
  "tyfus",
  "tyfuslijer",
  "tering",
  "teringlijer",
  "kankerlijer",
  "kankerhoer",
  "kkr",
  "fuck",
  "fucking",
  "fucker",
  "motherfucker",
  "bitch",
  "bitches",
  "kys",
  "ga\\s+(toch\\s+)?dood",
  "kuthoer",
  "kutkind",
  "tyfus(hoer|mongool|kind|joch|wijf|zooi)",
  "tering(hoer|mongool|kind|joch|wijf|zooi)",
  "kanker(mongool|joch|wijf|homo|aap|zooi|flikker|debiel|lelijk|slet|bitch)",
  "kanker\\s+(lelijk|dom|irritant|gay|homo|hoer|mongool|debiel|aap|lijer|slet|bitch|joch|wijf)",
  // kanker op: only as a curse at the start, not in: ze kreeg kanker op haar 60ste.
  "^kanker\\s+(toch\\s+)?op",
  "(rot|ga|flikker)\\s+(toch\\s+)?kanker\\s+op",
  "krijg\\s+(toch\\s+)?((de|het)\\s+)?(kanker|tyfus|tering|klere|pest)",
  "kk",
  "flikker(s|tje|tjes)?",
  // update-103: more insults young people use.
  "loser(s)?",
  "hjb",
  "teef",
  "(mongool|hoer|slet|debiel|klootzak|loser|sukkel)(tje|tjes)",
  "(vieze|vuile|smerige|stomme|kut|kanker|kk)\\s*(hond|honden|rat|ratten|varken|varkens|teef|kakkerlak|aap|apen|mongool|hoer|slet|loser|sukkel|flikker)",
  "rot\\s+(toch\\s+)?op",
  "hou(d)?\\s+(je|jouw|jullie)\\s+((kanker|kk|vieze|grote)\\s+)?(bek|smoel|muil|waffel|klep)",
  "(je|jij)\\s+bent\\s+((echt|zo|gewoon|heel|super|zwaar|kanker|kk|zo\\s+ontzettend)\\s+)*(lelijk|dik|dom|waardeloos|walgelijk|vies|zielig|niks\\s+waard|niets\\s+waard|een\\s+(loser|mislukking|sukkel))",
  "wat\\s+ben\\s+(jij|je)\\s+((echt|zo|lelijk|kanker|kk)\\s+)*(lelijk|dik|dom|walgelijk)",
] as const;

/** The alternation used in both the app and the database (keep them the same). */
export const MEAN_ALTERNATION = MEAN_WORDS.join("|");
export const MASK = "✱✱✱";

const meanRe = () => new RegExp(`\\b(${MEAN_ALTERNATION})\\b`, "gi");

/** Does a message contain mean words? Then Riti asks "are you sure?" first. */
export const isMean = (text: string) => meanRe().test(text);

/** The message as others will see it. */
export const censor = (text: string) => text.replace(meanRe(), MASK);
