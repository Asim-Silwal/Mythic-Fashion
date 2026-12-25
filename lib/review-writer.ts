// Drafts a customer's review from their answers, in Nepali or English. Many sentence patterns are mixed by a seed,
// so two customers with the same answers still get different words, and "write it differently" gives another draft.

export type ReviewLang = "ne" | "en";
export type Pick = "quality" | "comfort" | "fit" | "delivery" | "price";
export type Recommend = "yes" | "maybe" | "no";
export type Answers = { rating: number; picks: Pick[]; other: string; recommend: Recommend | ""; lang: ReviewLang };

/** What a happy customer can pick, and what an unhappy one can pick */
export const LIKED: Pick[] = ["quality", "comfort", "delivery", "price"];
export const BETTER: Pick[] = ["quality", "fit", "delivery", "price"];

type Words = {
  open: Record<number, string[]>;
  liked: Record<Pick, string[]>;
  better: Record<Pick, string[]>;
  recommend: Record<Recommend, string[]>;
  list: (parts: string[]) => string;
  likedLine: string[];
  betterLine: string[];
};

const en: Words = {
  open: {
    5: ["Really happy with my order from Mythic Fashion.", "Loved these socks.", "Very happy with my socks."],
    4: ["Good socks, happy with my order.", "Nice socks overall.", "Pretty happy with what I got."],
    3: ["The socks were okay.", "Decent socks, but they could be better.", "Not bad, not great."],
    2: ["Not quite what I hoped for.", "A bit disappointed with this order."],
    1: ["Not happy with this order.", "This order didn’t work out for me."],
  },
  liked: {
    quality: ["the quality is great", "the quality is really good", "they’re well made"],
    comfort: ["they’re really comfortable", "they’re comfy to wear all day", "they feel nice and soft on the feet"],
    fit: ["they fit well"],
    delivery: ["delivery was quick", "the parcel came on time", "delivery was smooth"],
    price: ["they’re good value for the price", "the price is fair", "worth the money"],
  },
  better: {
    quality: ["the quality could be better", "I expected better quality"],
    comfort: ["they could be more comfortable"],
    fit: ["the size didn’t fit well", "the fit wasn’t right for me"],
    delivery: ["delivery took longer than expected", "the parcel was late"],
    price: ["the price feels a bit high", "it felt a little expensive"],
  },
  recommend: {
    yes: ["I’d recommend Mythic Fashion to friends and family.", "Would happily recommend them.", "I’ll be telling my friends about them."],
    maybe: ["I might recommend them.", "I may recommend them to others."],
    no: ["I wouldn’t recommend them yet.", "Not something I’d recommend right now."],
  },
  list: (p) => (p.length < 2 ? p.join("") : `${p.slice(0, -1).join(", ")} and ${p[p.length - 1]}`),
  likedLine: ["What I liked: {list}.", "{List}.", "I liked that {list}."],
  betterLine: ["{List}.", "What could be better: {list}.", "I think {list}."],
};

const ne: Words = {
  open: {
    5: ["Mythic Fashion को मोजा एकदमै मन पर्‍यो।", "मोजा साह्रै राम्रो लाग्यो।", "अर्डरबाट धेरै खुसी छु।"],
    4: ["मोजा राम्रो छ, अर्डरबाट खुसी छु।", "समग्रमा राम्रो मोजा।", "पाएको मोजा राम्रै छ।"],
    3: ["मोजा ठिकै छ।", "ठिकै छ, अझ राम्रो हुन सक्थ्यो।", "न धेरै राम्रो, न नराम्रो।"],
    2: ["सोचेजस्तो भएन।", "यो अर्डरले अलि निराश बनायो।"],
    1: ["यो अर्डरबाट खुसी छैन।", "यो अर्डर मेरो लागि राम्रो भएन।"],
  },
  liked: {
    quality: ["क्वालिटी राम्रो छ", "गुणस्तर एकदम राम्रो छ", "राम्रोसँग बनाइएको छ"],
    comfort: ["लगाउँदा आरामदायी छ", "दिनभरि लगाउँदा पनि सजिलो छ", "खुट्टामा नरम महसुस हुन्छ"],
    fit: ["साइज मिल्यो"],
    delivery: ["डेलिभरी छिटो भयो", "पार्सल समयमै आयो", "डेलिभरी सजिलो भयो"],
    price: ["दाम अनुसार राम्रो छ", "मूल्य पनि ठिक छ", "पैसा उठ्ने खालको छ"],
  },
  better: {
    quality: ["क्वालिटी अझ राम्रो हुनुपर्छ", "अझ राम्रो गुणस्तरको आशा थियो"],
    comfort: ["अझ आरामदायी हुन सक्थ्यो"],
    fit: ["साइज मिलेन", "साइज मलाई ठिक भएन"],
    delivery: ["डेलिभरी ढिलो भयो", "पार्सल आउन धेरै समय लाग्यो"],
    price: ["दाम अलि बढी लाग्यो", "अलि महँगो लाग्यो"],
  },
  recommend: {
    yes: ["साथीभाइ र परिवारलाई पनि सिफारिस गर्छु।", "अरूलाई पनि खुसीसाथ सिफारिस गर्छु।", "साथीहरूलाई पनि भन्छु।"],
    maybe: ["सायद अरूलाई पनि सिफारिस गर्छु।", "अरूलाई सिफारिस गर्न सक्छु।"],
    no: ["अहिलेलाई सिफारिस गर्दिनँ।", "अहिले अरूलाई सिफारिस गर्ने छैन।"],
  },
  list: (p) => (p.length < 2 ? p.join("") : `${p.slice(0, -1).join(", ")} र ${p[p.length - 1]}`),
  likedLine: ["{list}।", "मलाई मन परेको: {list}।"],
  betterLine: ["{list}।", "सुधार गर्नुपर्ने: {list}।"],
};

const WORDS: Record<ReviewLang, Words> = { en, ne };

/** A small seeded random, so the same seed always gives the same draft */
function chooser(seed: number) {
  let s = (seed >>> 0) || 1;
  return <T,>(list: T[]): T => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return list[s % list.length]; };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One draft review from the customer's answers. Their own words in "Other" are kept as they wrote them. */
export function writeReview(a: Answers, seed: number): string {
  const w = WORDS[a.lang], pick = chooser(seed), happy = a.rating >= 4;
  const parts: string[] = [pick(w.open[Math.min(5, Math.max(1, Math.round(a.rating)))])];
  const phrases = a.picks.map((p) => pick((happy ? w.liked : w.better)[p]));
  if (phrases.length) {
    const list = w.list(phrases);
    parts.push(pick(happy ? w.likedLine : w.betterLine).replace("{list}", list).replace("{List}", capital(list)));
  }
  const own = a.other.trim().replace(/\s+/g, " ");
  // End their words with a full stop in their own script
  if (own) parts.push(/[.!?।]$/.test(own) ? own : `${own}${/[\u0900-\u097F]/.test(own) ? "।" : "."}`);
  if (a.recommend) parts.push(pick(w.recommend[a.recommend]));
  return parts.join(" ").slice(0, 600);
}
