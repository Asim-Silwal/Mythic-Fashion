// The shop's words in English and Nepali. Product names, slides and reviews are the shop's own words and stay as written.

export type Lang = "en" | "ne";
export const LANG_COOKIE = "lang";

const en = {
  topBar: "Free delivery in Kathmandu Valley on orders of {min} or more",
  topBarCod: "Cash on delivery all over Nepal",
  topBarShort: "Free Valley delivery from {min} · Cash on delivery",
  preview: "Owner preview: you also see products that aren’t live yet.",
  previewShort: "Owner preview.",
  manageProducts: "Manage products",
  shopAll: "Shop all", ladies: "Ladies", men: "Men", home: "{name} home",
  cartAria: "Cart, {n} {pairs}",
  pair: "pair", pairs: "pairs",
  footerShop: "Shop", footerHelp: "Help", call: "Call {phone}",
  codAllNepal: "Cash on delivery all over Nepal", days: "Valley usually 1–2 days, outside 2–5",
  snowOn: "Snow is on · turn off", snowOff: "Snow is off · turn on",
  messageUs: "Message us", messageUsAria: "Message us on Messenger",
  language: "Language",

  heroKicker: "Winter collection",
  heroTitle: "Warm feet for cold Kathmandu mornings",
  heroLine: "Pick any colour. Pay cash when it arrives.",
  aPair: "a pair,", anyColour: "any colour",
  shopSocks: "Shop socks",
  slideOf: "{i} of {n}", showSlide: "Show slide {i}", pause: "Pause the slideshow", play: "Play the slideshow",
  prevSlide: "Previous slide", nextSlide: "Next slide", featured: "Featured",

  why: "Why order here",
  whyCod: "Cash on delivery", whyCodText: "Pay the rider when it arrives",
  whyNepal: "All over Nepal", whyNepalText: "Valley 1–2 days, outside 2–5",
  whyExchange: "Easy exchange", whyExchangeText: "Wrong colour? Message us",
  whyOrders: "100+ orders delivered", whyOrdersText: "Kathmandu and beyond",
  winterSocks: "Winter socks", tapHint: "Tap a photo for details. Pick a colour, then add to cart.", seeAll: "See all",
  comingSoon: "New socks are coming soon. Check back in a day or two.",
  bannerTitle: "{n} pairs = free delivery in the Valley",
  bannerText: "Orders of {min} or more inside Kathmandu Valley ship free. Mix any colours.",
  bannerButton: "Build my {n} pairs",
  how: "How ordering works",
  how1: "Pick colours and pairs", how1Text: "Add as many as you like",
  how2: "Enter name, phone and address", how2Text: "No account and no card needed",
  how3: "Pay when it arrives", how3Text: "You get a tracking link right away",
  customersSay: "What customers say", fromReviews: "{avg} from {n} {reviews}", review: "review", reviewsWord: "reviews",
  reviewsTitle: "Reviews", photoFrom: "Photo from {name}",

  colour: "Colour", colourOf: "Colour of {name}", onlyLeft: "only {n} left", inStock: "in stock", soldOutLower: "sold out",
  perPair: "per pair", perPairCod: "per pair · COD", addToCart: "Add to cart", soldOut: "Sold out", notLive: "Not live yet",
  seeDetails: "See {name} details", seeAllColours: "See all {n} colours",
  addN: "Add {n} to cart · {price}", allInCart: "All in your cart",
  freeThis: "This order gets free delivery in Kathmandu Valley.",
  addMore: "Add {n} more {pairs} for free delivery in Kathmandu Valley ({min} or more).",
  codShort: "Pay the rider", nepalShort: "Valley 1–2 days, outside 2–5", exchangeShort: "Message us",
  details: "Details", openFull: "Open the full page", share: "Share", photoN: "Photo {n}", oneLess: "One less", oneMore: "One more",
  close: "Close", allSocks: "All socks", ladiesSocks: "Ladies socks", mensSocks: "Men’s socks", kidsSocks: "Kids socks",
  alsoLike: "You may also like", soonCategory: "New socks are coming soon.",

  yourCart: "Your cart", closeCart: "Close cart",
  cartEmpty: "Your cart is empty. Pick a colour on any sock and add it here.", keepShopping: "Keep shopping",
  gotFree: "You get free delivery in Kathmandu Valley", away: "You are {gap} away from free delivery",
  freeNote: "Inside Kathmandu Valley, orders of {min} or more ship free.",
  progress: "Progress to free delivery",
  addToo: "Add {colour} too?", add: "Add", aPairPrice: "{price} a pair",
  removeLine: "Remove {colour} {name}", oneLessColour: "One less {colour}", oneMoreColour: "One more {colour}",
  deliveryAtCheckout: "delivery added at checkout", deliveryFreeValley: "free in the Valley", payCash: "Pay cash when it arrives",
  checkoutCod: "Checkout · cash on delivery", delivery: "delivery",
  toastAdded: "Added {colour} {name}.", toastGap: "{gap} away from free delivery in the Valley.", toastFree: "This order gets free delivery in the Valley.",
  viewCart: "View cart",

  checkout: "Checkout", where: "Where should we send it?", yourName: "Your name", mobile: "Mobile number",
  riderCalls: "The rider calls this number before delivery.", area: "Area",
  areaHint: "Search your town or area, as Pick & Drop lists it.",
  inValley: "Inside Kathmandu Valley · usually 1–2 days", outValley: "Outside the Valley · usually 2–5 days",
  house: "House, street or landmark", housePh: "Near Shanti Batika",
  addNote: "Add a note for us (optional)", notePh: "Best time to call, or anything else",
  yourOrder: "Your order", deliveryTitle: "Delivery", chooseArea: "Choose your area", checking: "Checking…",
  notAvailable: "Not available", free: "Free", payOnDelivery: "Pay on delivery",
  addForFree: "Add {gap} more for free delivery in Kathmandu Valley.", addSocks: "Add socks",
  codNote: "Cash on delivery: pay the rider when the parcel arrives.",
  placeOrder: "Place order", placing: "Placing your order…",
  notOnline: "Delivery isn't available to this area online yet.", chooseToSee: "Choose your area to see the total.",
  callToOrder: "Call {phone} to order", haveCode: "Have a discount code?", apply: "Apply", applying: "Checking…",
  removeCode: "Remove code {code}", codeLabel: "Discount code",
  emptyCheckout: "Your cart is empty. Pick some socks first.", loadingCart: "Loading your cart",
  chooseAreaError: "Choose your area from the list.",
  tag_best_seller: "Best seller", tag_new: "New", nPairs: "{n} pairs",
  introKicker: "Winter socks · made for Nepal",
  introTitle: "Warm socks for every winter day",
  introLine: "Ladies and men’s socks by the pair. Pay when they arrive.",
  heroOrShop: "Or shop", heroOr: "or", heroLadies: "ladies", heroMen: "men",
  shopAllSocks: "Shop all socks", fromPair: "From {price} a pair", freeFrom: "Free Valley delivery from {min}",
};

export type Key = keyof typeof en;

const ne: Record<Key, string> = {
  topBar: "काठमाडौं उपत्यकाभित्र {min} वा बढीको अर्डरमा फ्री डेलिभरी",
  topBarCod: "नेपालभर क्यास अन डेलिभरी",
  topBarShort: "उपत्यकामा {min} देखि फ्री डेलिभरी · क्यास अन डेलिभरी",
  preview: "मालिकको प्रिभ्यु: अझै लाइभ नभएका सामान पनि देखिन्छन्।",
  previewShort: "मालिकको प्रिभ्यु।",
  manageProducts: "सामान मिलाउनुहोस्",
  shopAll: "सबै मोजा", ladies: "महिला", men: "पुरुष", home: "{name} गृहपृष्ठ",
  cartAria: "कार्ट, {n} {pairs}",
  pair: "जोडी", pairs: "जोडी",
  footerShop: "पसल", footerHelp: "सहयोग", call: "{phone} मा फोन गर्नुहोस्",
  codAllNepal: "नेपालभर क्यास अन डेलिभरी", days: "उपत्यकामा प्रायः १–२ दिन, बाहिर २–५",
  snowOn: "हिउँ परिरहेको छ · बन्द गर्नुहोस्", snowOff: "हिउँ बन्द छ · चलाउनुहोस्",
  messageUs: "मेसेज गर्नुहोस्", messageUsAria: "Messenger मा मेसेज गर्नुहोस्",
  language: "भाषा",

  heroKicker: "जाडोको संग्रह",
  heroTitle: "काठमाडौंको चिसो बिहानका लागि न्यानो खुट्टा",
  heroLine: "मनपर्ने रङ छान्नुहोस्। पार्सल आएपछि क्यासमा तिर्नुहोस्।",
  aPair: "एक जोडी,", anyColour: "जुनसुकै रङ",
  shopSocks: "मोजा किन्नुहोस्",
  slideOf: "{n} मध्ये {i}", showSlide: "स्लाइड {i} हेर्नुहोस्", pause: "स्लाइडसो रोक्नुहोस्", play: "स्लाइडसो चलाउनुहोस्",
  prevSlide: "अघिल्लो स्लाइड", nextSlide: "अर्को स्लाइड", featured: "विशेष",

  why: "यहाँ किन अर्डर गर्ने",
  whyCod: "क्यास अन डेलिभरी", whyCodText: "पार्सल आएपछि राइडरलाई तिर्नुहोस्",
  whyNepal: "नेपालभर डेलिभरी", whyNepalText: "उपत्यका १–२ दिन, बाहिर २–५",
  whyExchange: "सजिलो साटफेर", whyExchangeText: "रङ मिलेन? मेसेज गर्नुहोस्",
  whyOrders: "१००+ अर्डर डेलिभर", whyOrdersText: "काठमाडौं र बाहिर",
  winterSocks: "जाडोका मोजा", tapHint: "विवरणका लागि फोटो थिच्नुहोस्। रङ छानेर कार्टमा राख्नुहोस्।", seeAll: "सबै हेर्नुहोस्",
  comingSoon: "नयाँ मोजा चाँडै आउँदैछन्। एक-दुई दिनमा फेरि हेर्नुहोस्।",
  bannerTitle: "{n} जोडी = उपत्यकामा फ्री डेलिभरी",
  bannerText: "काठमाडौं उपत्यकाभित्र {min} वा बढीको अर्डर फ्रीमा पठाइन्छ। जुनसुकै रङ मिसाउनुहोस्।",
  bannerButton: "मेरो {n} जोडी छान्नुहोस्",
  how: "अर्डर कसरी गर्ने",
  how1: "रङ र जोडी छान्नुहोस्", how1Text: "जति चाहिन्छ, त्यति",
  how2: "नाम, फोन र ठेगाना लेख्नुहोस्", how2Text: "खाता वा कार्ड चाहिँदैन",
  how3: "पार्सल आएपछि तिर्नुहोस्", how3Text: "तुरुन्तै ट्र्याकिङ लिङ्क पाउनुहुन्छ",
  customersSay: "ग्राहकहरू के भन्छन्", fromReviews: "{n} {reviews}बाट {avg}", review: "समीक्षा", reviewsWord: "समीक्षा",
  reviewsTitle: "समीक्षा", photoFrom: "{name} को फोटो",

  colour: "रङ", colourOf: "{name} को रङ", onlyLeft: "{n} मात्र बाँकी", inStock: "स्टकमा छ", soldOutLower: "सकियो",
  perPair: "प्रति जोडी", perPairCod: "प्रति जोडी · COD", addToCart: "कार्टमा राख्नुहोस्", soldOut: "सकियो", notLive: "अझै लाइभ छैन",
  seeDetails: "{name} को विवरण हेर्नुहोस्", seeAllColours: "सबै {n} रङ हेर्नुहोस्",
  addN: "{n} कार्टमा राख्नुहोस् · {price}", allInCart: "सबै कार्टमा छ",
  freeThis: "यो अर्डरमा काठमाडौं उपत्यकाभित्र फ्री डेलिभरी।",
  addMore: "उपत्यकामा फ्री डेलिभरीका लागि अझै {n} {pairs} थप्नुहोस् ({min} वा बढी)।",
  codShort: "राइडरलाई तिर्नुहोस्", nepalShort: "उपत्यका १–२ दिन, बाहिर २–५", exchangeShort: "मेसेज गर्नुहोस्",
  details: "विवरण", openFull: "पूरा पेज खोल्नुहोस्", share: "सेयर", photoN: "फोटो {n}", oneLess: "एउटा घटाउनुहोस्", oneMore: "एउटा थप्नुहोस्",
  close: "बन्द गर्नुहोस्", allSocks: "सबै मोजा", ladiesSocks: "महिलाका मोजा", mensSocks: "पुरुषका मोजा", kidsSocks: "बच्चाका मोजा",
  alsoLike: "यो पनि मन पर्न सक्छ", soonCategory: "नयाँ मोजा चाँडै आउँदैछन्।",

  yourCart: "तपाईंको कार्ट", closeCart: "कार्ट बन्द गर्नुहोस्",
  cartEmpty: "कार्ट खाली छ। कुनै मोजाको रङ छानेर यहाँ राख्नुहोस्।", keepShopping: "किनमेल जारी राख्नुहोस्",
  gotFree: "काठमाडौं उपत्यकामा फ्री डेलिभरी पाउनुभयो", away: "फ्री डेलिभरीका लागि {gap} मात्र बाँकी",
  freeNote: "काठमाडौं उपत्यकाभित्र {min} वा बढीको अर्डर फ्रीमा पठाइन्छ।",
  progress: "फ्री डेलिभरीसम्मको प्रगति",
  addToo: "{colour} पनि थप्ने?", add: "थप्नुहोस्", aPairPrice: "{price} प्रति जोडी",
  removeLine: "{colour} {name} हटाउनुहोस्", oneLessColour: "{colour} एउटा घटाउनुहोस्", oneMoreColour: "{colour} एउटा थप्नुहोस्",
  deliveryAtCheckout: "डेलिभरी चेकआउटमा थपिन्छ", deliveryFreeValley: "उपत्यकामा फ्री", payCash: "पार्सल आएपछि क्यास तिर्नुहोस्",
  checkoutCod: "चेकआउट · क्यास अन डेलिभरी", delivery: "डेलिभरी",
  toastAdded: "{colour} {name} थपियो।", toastGap: "उपत्यकामा फ्री डेलिभरीका लागि {gap} बाँकी।", toastFree: "यो अर्डरमा उपत्यकामा फ्री डेलिभरी।",
  viewCart: "कार्ट हेर्नुहोस्",

  checkout: "चेकआउट", where: "कहाँ पठाउने?", yourName: "तपाईंको नाम", mobile: "मोबाइल नम्बर",
  riderCalls: "डेलिभरी अघि राइडरले यो नम्बरमा फोन गर्छन्।", area: "ठाउँ",
  areaHint: "Pick & Drop मा भएजस्तै आफ्नो शहर वा ठाउँ खोज्नुहोस्।",
  inValley: "काठमाडौं उपत्यकाभित्र · प्रायः १–२ दिन", outValley: "उपत्यका बाहिर · प्रायः २–५ दिन",
  house: "घर, बाटो वा चिनारी", housePh: "शान्ति वाटिका नजिक",
  addNote: "हामीलाई केही भन्नु छ? (ऐच्छिक)", notePh: "फोन गर्ने राम्रो समय, वा अरू केही",
  yourOrder: "तपाईंको अर्डर", deliveryTitle: "डेलिभरी", chooseArea: "ठाउँ छान्नुहोस्", checking: "जाँच्दै…",
  notAvailable: "उपलब्ध छैन", free: "फ्री", payOnDelivery: "डेलिभरीमा तिर्ने",
  addForFree: "काठमाडौं उपत्यकामा फ्री डेलिभरीका लागि {gap} थप्नुहोस्।", addSocks: "मोजा थप्नुहोस्",
  codNote: "क्यास अन डेलिभरी: पार्सल आएपछि राइडरलाई तिर्नुहोस्।",
  placeOrder: "अर्डर गर्नुहोस्", placing: "अर्डर हुँदैछ…",
  notOnline: "यो ठाउँमा अहिले अनलाइन डेलिभरी उपलब्ध छैन।", chooseToSee: "कुल रकम हेर्न ठाउँ छान्नुहोस्।",
  callToOrder: "{phone} मा फोन गरेर अर्डर गर्नुहोस्", haveCode: "डिस्काउन्ट कोड छ?", apply: "लागू गर्नुहोस्", applying: "जाँच्दै…",
  removeCode: "कोड {code} हटाउनुहोस्", codeLabel: "डिस्काउन्ट कोड",
  emptyCheckout: "कार्ट खाली छ। पहिले मोजा छान्नुहोस्।", loadingCart: "कार्ट खुल्दैछ",
  chooseAreaError: "सूचीबाट आफ्नो ठाउँ छान्नुहोस्।",
  tag_best_seller: "बेस्ट सेलर", tag_new: "नयाँ", nPairs: "{n} जोडी",
  introKicker: "जाडोका मोजा · नेपालका लागि",
  introTitle: "जाडोको हरेक दिनका लागि न्यानो मोजा",
  introLine: "महिला र पुरुषका मोजा, जोडीमा। पार्सल आएपछि तिर्नुहोस्।",
  heroOrShop: "वा हेर्नुहोस्", heroOr: "वा", heroLadies: "महिलाका", heroMen: "पुरुषका",
  shopAllSocks: "सबै मोजा हेर्नुहोस्", fromPair: "{price} देखि प्रति जोडी", freeFrom: "उपत्यकामा {min} देखि फ्री डेलिभरी",
};

const DICT: Record<Lang, Record<Key, string>> = { en, ne };

/** Numbers in the visitor's language: 1,060 or १,०६० */
// Devanagari digits are swapped in by hand: browsers disagree on whether "ne-NP" uses them, and server and browser must match
const DEVA = "०१२३४५६७८९";
export const num = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-IN");
  return lang === "ne" ? s.replace(/[0-9]/g, (d) => DEVA[+d]) : s;
};
/** Rupees: Rs 1,060 or रु. १,०६० */
export const money = (lang: Lang, n: number) => (lang === "ne" ? `रु. ${num(lang, n)}` : `Rs ${n.toLocaleString("en-IN")}`);

/** A phrase in the visitor's language, with {placeholders} filled in */
export function translate(lang: Lang, key: Key, vars: Record<string, string | number> = {}) {
  return DICT[lang][key].replace(/\{(\w+)\}/g, (_, k) => {
    const v = vars[k];
    return v === undefined ? `{${k}}` : typeof v === "number" ? num(lang, v) : v;
  });
}

/** Any text with its digits in the visitor's script */
export const deva = (lang: Lang, text: string) => (lang === "ne" ? text.replace(/[0-9]/g, (d) => DEVA[+d]) : text);

export const isLang = (v: unknown): v is Lang => v === "en" || v === "ne";
