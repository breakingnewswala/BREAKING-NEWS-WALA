/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Editorial Newsroom Paraphraser, Channel-Name Stripper,
 * Exclusive / Insufficient-Info Auditor, Photo Alignment & Full Newsroom AI Rewriter
 */

import { aiProviderPool } from './providerPool.js';
import { SafeXmlParser } from '../integrations/xmlParser.js';
import { SsrfValidator } from '../integrations/ssrfValidator.js';
import { MP_55_DISTRICTS } from '../../shared/mpHyperlocalSeed.js';

const COMPETITOR_NAMES_REGEX =
  /(?:नई\s*दुनिया(?:\s*प्रतिनिधि|\s*ब्यूरो|\s*नेटवर्क)?|दैनिक\s*भास्कर(?:\s*संवाददाता|\s*ब्यूरो|\s*न्यूज़)?|पत्रिका(?:\s*न्यूज़\s*नेटवर्क|\s*संवाददाता)?|अमर\s*उजाला(?:\s*ब्यूरो)?|जागरण(?:\s*संवाददाता|\s*डॉटकॉम)?|नवभारत\s*टाइम्स|लाइव\s*हिंदुस्तान|एनडीटीवी|न्यूज़\s*18|आज\s*तक|एबीपी\s*न्यूज़|पीटीआई\s*भाषा|Nai\s*Dunia|NaiDunia|Dainik\s*Bhaskar|Jagran\.com|Jagran|Patrika|Amar\s*Ujala|Live\s*Hindustan|NDTV|News18|Aaj\s*Tak|ABP\s*News|Inextlive|Vishvas\s*News|Onlymyhealth|Her\s*Zindagi|Jagran\s*Josh|Jagran\s*TV)/gi;

export function sanitizePlaceLabel(val = '') {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^(?:none|auto|null|undefined|n\/a|कोई\s*नहीं(?:\s*[—\-–].*)?)$/iu.test(s)) return '';
  return s;
}

function extractFirstJsonObject(rawText = '') {
  const cleaned = String(rawText || '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      const slice = cleaned
        .slice(start, end + 1)
        .replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(slice);
    }
    throw new Error('Invalid JSON response from AI');
  }
}

export function stripLeadingNonePrefix(text = '') {
  return String(text || '')
    .replace(/^(?:\s*(?:NONE|none|null|undefined|कोई\s*नहीं)\s*[:\-–—]\s*)+/u, '')
    .trim();
}

function normalizeHindiSpelling(str = '') {
  return String(str || '')
    .replace(/ौ/g, 'ो')
    .replace(/ै/g, 'े')
    .replace(/आली/g, 'अली')
    .replace(/डी/g, 'ड़ी')
    .toLowerCase();
}

export function resolveDistrictObjFromText(text = '') {
  if (!text) return null;
  const hay = String(text);
  const normHay = normalizeHindiSpelling(hay);
  for (const d of MP_55_DISTRICTS) {
    if (
      hay.includes(d.nameHi) ||
      hay.toLowerCase().includes(d.nameEn.toLowerCase()) ||
      normHay.includes(normalizeHindiSpelling(d.nameHi))
    ) {
      return d;
    }
  }
  return null;
}

export function detectLocationFromText(text = '', fallback = '') {
  const safeFallback = sanitizePlaceLabel(fallback);
  if (!text) return safeFallback;
  const found = resolveDistrictObjFromText(text);
  return found ? found.nameHi : safeFallback;
}

export function detectCategoryFromText(text = '', fallback = 'मध्य प्रदेश') {
  if (!text) return fallback;
  const hay = String(text);
  if (/दुर्घटना|हादसा|मौत|घायल|पलट|टक्कर|ट्रैक्टर|मृतक|हत्या|चोरी|डकैती|पुलिस|गिरफ्तार|एफआईआर|थाना|क्राइम|दुष्कर्म|पॉक्सो|घोटाला|फर्जीवाड़ा|crash|accident|crime|arrest|police|fraud/i.test(hay)) {
    return 'अपराध एवं कानून';
  }
  if (/किसान|मंडी|भाव|सोयाबीन|गेहूं|फसल|खाद|कृषि|पशुपालन|दुग्ध|गोवंश|डेयरी|farmer|crop|mandi/i.test(hay)) {
    return 'कृषि एवं मंडी भाव';
  }
  if (/चुनाव|मंत्री|मुख्यमंत्री|विधायक|सांसद|कांग्रेस|भाजपा|विधानसभा|राजनीति|कैबिनेट|election|minister|bjp|congress/i.test(hay)) {
    return 'राजनीति';
  }
  if (/सड़क|फ्लाईओवर|परियोजना|विकास|शिलान्यास|लोकार्पण|मेट्रो|इंफ्रा|infrastructure|project|development/i.test(hay)) {
    return 'विकास व इंफ्रा';
  }
  if (/मौसम|बारिश|ओलावृष्टि|ठंड|तापमान|गर्मी|कोहरा|weather|rain|temperature/i.test(hay)) {
    return 'मौसम व पर्यावरण';
  }
  if (/क्रिकेट|मैच|टूर्नामेंट|खिलाड़ी|गोल्ड|मेडल|खेल|sports|cricket/i.test(hay)) {
    return 'खेल';
  }
  if (/स्कूल|छात्र|परीक्षा|कॉलेज|विश्वविद्यालय|भर्ती|शिक्षा|रोजगार|school|exam|student|university/i.test(hay)) {
    return 'शिक्षा व रोजगार';
  }
  if (/व्यापार|बाजार|कारोबार|उद्योग|निवेश|जीएसटी|बैंक|अर्थव्यवस्था|business|trade|economy/i.test(hay)) {
    return 'व्यापार व अर्थव्यवस्था';
  }
  return fallback;
}

/**
 * Strips third-party newspaper/channel names, reporter bylines, promo text, and raw CSS noise,
 * while extracting any mentioned city/place cleanly.
 */
export function stripCompetitorAndNoise(rawText = '', fallbackPlace = '') {
  const safeFallback = sanitizePlaceLabel(fallbackPlace);
  if (!rawText) return { text: '', detectedPlace: safeFallback };
  let text = SafeXmlParser.stripCssAndStyleNoise(stripLeadingNonePrefix(String(rawText)));

  // Capture factual city/place from classic Hindi datelines like "नईदुनिया प्रतिनिधि, ग्वालियर।"
  let detectedPlace = safeFallback;
  const datelineMatch = text.match(
    /(?:नई\s*दुनिया(?:\s*प्रतिनिधि)?|दैनिक\s*भास्कर|पत्रिका|जागरण|ब्यूरो)[,\s]+([\u0900-\u097F]{2,24})[।.:]?/i
  );
  if (datelineMatch?.[1]) {
    detectedPlace = detectLocationFromText(datelineMatch[1], sanitizePlaceLabel(datelineMatch[1]));
  } else {
    detectedPlace = detectLocationFromText(text, safeFallback);
  }

  text = text
    .replace(/\bBy\s+[^|\n]{2,50}?(?:Edited\s+By\s*:?\s*[^|\n]{2,50})?(?:Publish\s*Date\s*:[^\n)]*(?:\(IST\))?)?(?:Updated\s*Date\s*:[^\n)]*(?:\(IST\))?)?/gi, ' ')
    .replace(/(?:Publish|Updated)\s*Date\s*:\s*[^\n]{8,60}/gi, ' ')
    .replace(/(?:^|\n)\s*[\u0900-\u097F\s]{2,40}[,\s]+(?:नई\s*दुनिया(?:\s*प्रतिनिधि)?|दैनिक\s*भास्कर(?:\s*संवाददाता)?|पत्रिका|जागरण(?:\s*संवाददाता)?|अमर\s*उजाला)[,\s]*[\u0900-\u097F\s]{0,30}[।.:-]*/gim, '\n')
    .replace(/(?:नई\s*दुनिया\s*प्रतिनिधि|भास्कर\s*संवाददाता|पत्रिका\s*संवाददाता|जागरण\s*संवाददाता)[,\s\-:]*([\u0900-\u097F]{2,20})[।.:]*/gi, '$1। ')
    .replace(/(?:^|\n)\s*([\u0900-\u097F]{2,24})[।]{2,}\s*/gm, '$1। ')
    .replace(/(?:^|\n)\s*(?:यह|ये)\s*भी\s*पढ़ें\s*[-–—:][^\n]*/gim, '')
    .replace(/(?:^|\n)\s*(?:Read\s*Also|Also\s*Read|Related\s*(?:News|Stories)|संबंधित\s*खबरें)\s*[-–—:][^\n]*/gim, '')
    .replace(/(?:^|\n)\s*(?:आज\s*का\s*ताजा\s*मंडी\s*भाव|ताजा\s*मंडी\s*भाव)[^\n]*/gim, '')
    .replace(/को\s*पसंदीदा\s*स्रोत\s*बनाएं/gi, ' ')
    .replace(/Move\s+to\s+Naidunia\s+APP/gi, ' ')
    .replace(/\(सांकेतिक\s*तस्वीर\)/gi, '')
    .replace(/https?:\/\/[^\s"'<>]+/gi, ' ')
    .replace(/\b(?:Advertisement|Sponsored\s*Content|विज्ञापन|प्रायोजित)\b\s*[:：\-–—]?\s*/gi, ' ')
    .replace(/\bडिजिटल\s*डेस्क[,।\s]+/gi, '')
    .replace(/^[A-Za-z0-9\s\-]{6,60}:\s*(?=[\u0900-\u097F])/gm, '')
    .replace(/Skip\s*Ad|Subscribe/gi, ' ')
    .replace(COMPETITOR_NAMES_REGEX, '')
    .replace(/\s*[-–—|•:]\s*(?:MP News in Hindi|Latest Hindi News|मध्य प्रदेश समाचार).*$/gim, '')
    .replace(/([।?!])\s*,+/g, '$1')
    .replace(/([\u0900-\u097F])।।+/g, '$1।')
    .replace(/\s+,+(?=\s|$)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text: stripLeadingNonePrefix(text), detectedPlace: sanitizePlaceLabel(detectedPlace) };
}

function splitCleanParagraphs(bodyText = '') {
  const withoutInline = String(bodyText || '').replace(/\[INLINE_IMAGE:[^\]]+\]/g, '\n');
  const rawChunks = withoutInline
    .split(/\n{2,}|\r?\n/)
    .map((s) => s.trim())
    .filter((s) => {
      if (s.length < 10) return false;
      if (!s.startsWith('##') && s.length < 18) return false;
      if (SafeXmlParser.isCssOrBoilerplateLine(s)) return false;
      if (/^(?:यह|ये)\s*भी\s*पढ़ें|^(?:Read|Also)\s*(?:Also|Read)|^(?:आज\s*का\s*ताजा\s*मंडी\s*भाव)/i.test(s)) return false;
      return true;
    });

  if (rawChunks.length === 1 && rawChunks[0].length > 260) {
    const sentences = rawChunks[0]
      .split(/(?<=[।?!])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 10);
    const grouped = [];
    for (let i = 0; i < sentences.length; i += 2) {
      grouped.push(sentences.slice(i, i + 2).join(' '));
    }
    return grouped;
  }

  return rawChunks;
}

function paraphraseSentenceTone(sentence = '') {
  let s = String(sentence || '').trim();
  if (!s) return '';
  const swaps = [
    [/मामले के तूल पकड़ने के बाद/g, 'प्रकरण सुर्खियों में आने के बाद'],
    [/मामले में अब शोर मचने के बाद सामने आया है कि/g, 'इस घटनाक्रम के तूल पकड़ने पर यह तथ्य भी उजागर हुआ है कि'],
    [/फर्जीवाड़ा कर रहा है/g, 'फर्जीवाड़े के गंभीर आरोपों से घिर गया है'],
    [/बाहर कर दिया गया है/g, 'प्रतियोगिता से निष्कासित कर दिया गया है'],
    [/बाहर कर दिया गया/g, 'स्पर्धा से बाहर कर दिया गया'],
    [/जमकर विवाद हुआ/g, 'तीखी नोकझोंक व विवाद की स्थिति निर्मित हुई'],
    [/जमकर मारपीट भी हुई/g, 'दोनों पक्षों के बीच मारपीट की घटना भी सामने आई'],
    [/ऐसी सूचना हमें मिली है/g, 'विभागीय सूत्रों से ऐसी जानकारी सामने आई है'],
    [/प्रकरण की जानकारी मिली है/g, 'मामले का संज्ञान ले लिया गया है'],
    [/कार्रवाई भी होगी/g, 'दोषियों के विरुद्ध सख्त अनुशासनात्मक कार्रवाई सुनिश्चित की जाएगी'],
    [/गौरतलब है कि/g, 'उल्लेखनीय तथ्य यह है कि'],
    [/बताया जा रहा है कि/g, 'प्राथमिक जानकारी में सामने आया है कि'],
    [/अधिकारियों ने कहा कि/g, 'संबंधित अधिकारियों के अनुसार'],
    [/सूत्रों के अनुसार/g, 'विश्वस्त सूत्रों से मिली जानकारी के मुताबिक'],
  ];
  for (const [pattern, replacement] of swaps) {
    s = s.replace(pattern, replacement);
  }
  return s.replace(/\s+/g, ' ').trim();
}

export function paraphraseHeadline(rawTitle = '', placeLabel = '') {
  const safePlace = sanitizePlaceLabel(placeLabel);
  let { text } = stripCompetitorAndNoise(rawTitle, safePlace);
  text = stripLeadingNonePrefix(text)
    .replace(/[।.\s!?,;:\-]+$/u, '')
    .replace(/\s*[-–—|]\s*[^-–—|]{2,35}$/, (suffix) =>
      /news|hindi|samachar|mp|india/i.test(suffix) ? '' : suffix
    )
    .trim();

  if (!text || text.length < 8) {
    return `${safePlace || 'मध्य प्रदेश'}: प्रमुख घटनाक्रम व प्रशासनिक हलचल पर ताज़ा रिपोर्ट`;
  }

  text = paraphraseSentenceTone(text)
    .replace(/\bकी टीम\b/g, 'दल')
    .replace(/\bबनाने का आरोप\b/g, 'तैयार करने के गंभीर आरोप')
    .replace(/\bसे बाहर,/g, 'से निष्कासित;')
    .trim();

  const effectivePlace = sanitizePlaceLabel(detectLocationFromText(text, safePlace));
  if (effectivePlace && !text.startsWith(effectivePlace) && !text.includes(`${effectivePlace}:`)) {
    text = `${effectivePlace}: ${text}`;
  }
  return stripLeadingNonePrefix(text).replace(/[।.\s!?,;:\-]+$/u, '').slice(0, 175).trim();
}

export function paraphraseSubheadline(rawSub = '', leadPara = '', placeLabel = '') {
  const safePlace = sanitizePlaceLabel(placeLabel);
  const { text: cleanSub } = stripCompetitorAndNoise(rawSub || leadPara, safePlace);
  const firstSentence = stripLeadingNonePrefix(cleanSub).split(/[।?!]\s+/)[0]?.trim() || '';
  if (firstSentence.length >= 24) {
    const rewritten = paraphraseSentenceTone(firstSentence);
    return rewritten.slice(0, 170);
  }
  return `${safePlace || 'मध्य प्रदेश'} से ताज़ा घटनाक्रम का संपादकीय सारांश व आधिकारिक अपडेट`;
}

export function evaluateEditorialSignals({ headline = '', content = '', sourceText = '' }) {
  const combined = `${headline} ${content} ${sourceText}`;
  const cleanWords = String(content || '')
    .replace(/\[INLINE_IMAGE:[^\]]+\]/g, ' ')
    .replace(/[#>*_`]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const wordCount = cleanWords.length;

  const normHead = headline.toLowerCase().replace(/[^\u0900-\u097Fa-z0-9]/gi, '');
  const normBody = content.toLowerCase().replace(/[^\u0900-\u097Fa-z0-9]/gi, '');
  const bodyEqualsHeadline = normHead.length > 10 && normBody.length > 0 && (normBody === normHead || normBody.length < normHead.length + 25);

  const isInsufficientInfo = wordCount < 45 || bodyEqualsHeadline;
  const insufficientInfoReason = isInsufficientInfo
    ? `अपर्याप्त जानकारी है (${wordCount} शब्द): मूल स्रोत में पूरी खबर या पर्याप्त तथ्य उपलब्ध नहीं हैं। पब्लिश करने से पहले रिपोर्टर/स्रोत से पूर्ण विवरण जोड़ें।`
    : '';

  const hasExplicitExclusive = /(एक्सक्लूसिव|exclusive|बड़ा\s*खुलासा|अंदर\s*की\s*खबर|स्टिंग|विशेष\s*पड़ताल|special\s*investigation)/i.test(
    combined
  );
  const hasInvestigativeScoop =
    !isInsufficientInfo &&
    wordCount >= 140 &&
    /(फर्जी|धांधली|घोटाला|फर्जीवाड़ा|कथित\s*गड़बड़ी|खुलासा|जांच\s*के\s*आदेश|निलंबित|गिरफ्तार)/i.test(combined) &&
    /(कहा|अनुसार|कुलसचिव|कलेक्टर|एसपी|हेड|प्रमुख|मंत्री|अधिकारी)/i.test(combined);

  const isExclusive = hasExplicitExclusive || hasInvestigativeScoop;
  const exclusiveNote = isExclusive
    ? '⭐ एक्सक्लूसिव खबर: संवेदनशील व विशेष रिपोर्ट होने के कारण लाइव पब्लिश करने से पहले सभी नाम, आरोप व आधिकारिक पक्ष की विशेष जांच अनिवार्य है।'
    : '';

  return {
    wordCount,
    isExclusive,
    exclusiveNote,
    isInsufficientInfo,
    insufficientInfoReason,
  };
}

function buildFallbackSeoAndHashtags({ headline, subheadline, placeLabel, category }) {
  const cleanHead = stripLeadingNonePrefix(headline);
  const seoTitle = `${cleanHead.slice(0, 58)} | Breaking News Wala`.slice(0, 68);
  const seoDescription = (subheadline || cleanHead).slice(0, 155);
  const distTag = placeLabel && placeLabel !== 'मध्य प्रदेश' ? `#${placeLabel.replace(/\s+/g, '')}` : '';
  const hashtags = Array.from(
    new Set(['#BreakingNewsWala', '#MPNews', '#MadhyaPradesh', distTag].filter(Boolean))
  );
  return { seoTitle, seoDescription, hashtags };
}

/**
 * Rewrites, cleans, audits, and photo-aligns a scraped RSS / web-link article for Breaking News Wala.
 */
export async function rewriteExtractedNewsItem(item = {}, options = {}) {
  const safeOptDistrict = sanitizePlaceLabel(options.districtName);
  const safeStateName = sanitizePlaceLabel(options.stateName) || 'मध्य प्रदेश';
  const fallbackPlace = safeOptDistrict || safeStateName;

  const { text: cleanRawTitle, detectedPlace: titlePlace } = stripCompetitorAndNoise(
    item.title || item.originalTitle || '',
    fallbackPlace
  );
  const { text: cleanRawSummary } = stripCompetitorAndNoise(
    item.subheadline || item.summary || item.originalSummary || '',
    titlePlace || fallbackPlace
  );
  const { text: cleanRawBody, detectedPlace: bodyPlace } = stripCompetitorAndNoise(
    item.content || item.originalContent || item.summary || '',
    titlePlace || fallbackPlace
  );

  const placeLabel = safeOptDistrict || sanitizePlaceLabel(bodyPlace) || sanitizePlaceLabel(titlePlace) || safeStateName;

  const paragraphs = splitCleanParagraphs(cleanRawBody);
  let rewrittenTitle = paraphraseHeadline(cleanRawTitle, placeLabel);
  let rewrittenSubheadline = paraphraseSubheadline(cleanRawSummary, paragraphs[0] || '', placeLabel);
  let rewrittenBody = '';
  let aiOfficialStatement = '';
  let aiTags = null;
  let aiHashtags = null;
  let aiSeoTitle = '';
  let aiSeoDescription = '';
  let aiCategory = '';
  let aiDistrict = '';
  let aiImageCaptions = [];
  let usedAiModel = false;
  let usedProvider = 'bnw_newsroom_editor';
  let usedModel = 'bnw-smart-extractor-v2';

  // Attempt live LLM Senior News Editor rewriting whenever an active external AI provider key is configured in API Pool
  const providerStatus = aiProviderPool.getProvidersStatus();
  const hasRealAi =
    options.useAi !== false &&
    providerStatus.some((p) => p.id !== 'mock' && p.configured && p.status === 'active');

  const sourceBodyForPrompt = paragraphs.length > 0
    ? paragraphs.slice(0, 16).join('\n\n')
    : [cleanRawTitle, cleanRawSummary].filter(Boolean).join('\n\n');

  let aiFallbackReason = hasRealAi ? '' : 'AI API Pool में कोई सक्रिय API Key कॉन्फ़िगर नहीं है';

  if (hasRealAi && (cleanRawTitle.length >= 6 || sourceBodyForPrompt.length >= 18)) {
    try {
      const systemPrompt = `आप "ब्रेकिंग न्यूज़ वाला (Breaking News Wala)" के वरिष्ठ मुख्य समाचार संपादक (Senior News Editor) हैं।
आपका कार्य किसी बाहरी वेब लिंक या RSS फ़ीड से प्राप्त कच्ची सामग्री में से केवल असली, सत्यापित समाचार और उपयोगी तथ्य चुनना तथा अनावश्यक विज्ञापन, "यह भी पढ़ें", वीडियो पॉपअप, मंडी/राशिफल विजेट और बाहरी अखबार/चैनल के नाम (जैसे नईदुनिया, दैनिक भास्कर, जागरण, पत्रिका, अमर उजाला, प्रतिनिधि आदि) पूरी तरह हटाना है।
कड़े संपादकीय नियम:
1. मुख्य शीर्षक (headline) को अपने मौलिक, प्रभावशाली व सटीक पत्रकारिता शब्दों में पूरी तरह रीराइट करें (अंत में पूर्ण विराम न लगाएं, कभी भी "NONE:" न लिखें)।
2. उप-शीर्षक (subheadline) 1-2 पंक्तियों में खबर का स्पष्ट संपादकीय सार दे।
3. लीड पैराग्राफ (5W1H: क्या, कब, कहाँ, कौन, क्यों, कैसे) और पूरे लेख (bodyParagraphs) को नए, प्रवाहपूर्ण, तटस्थ व विश्वसनीय देवनागरी समाचार लेखन में रीराइट करें।
4. मूल घटना के सभी तथ्य — स्थान, थाना, उम्र, नाम, धाराएं/अधिनियम, तारीख, समय, संख्याएं — 100% सटीक रखें। कोई भी मनगढ़ंत बात या काल्पनिक प्रशासनिक बयान न जोड़ें।
5. यदि खबर में कई स्पष्ट हिस्से हैं तभी बीच में छोटे स्वाभाविक उप-शीर्षक ("## उप-शीर्षक") जोड़ें; किसी वाक्य को बीच से न तोड़ें।
6. उपयुक्त हिंदी Tags, #Hashtags, SEO Title (अधिकतम 65 अक्षर) और Meta Description (अधिकतम 155 अक्षर) भी तैयार करें।
7. केवल मान्य JSON लौटायें।`;

      const rawMediaCandidates = (Array.isArray(item.mediaUrls) ? item.mediaUrls : item.imageUrl ? [item.imageUrl] : []).slice(0, 5);
      const taskPrompt = `लक्ष्य राज्य: ${safeStateName}
लक्ष्य जिला (यदि स्पष्ट हो): ${placeLabel}
मूल शीर्षक: ${cleanRawTitle}
मूल सारांश: ${cleanRawSummary}
स्रोत वेब पाठ (केवल समाचार तथ्य चुनें, कचरा/विज्ञापन/अन्य लिंक छोड़ें):
${sourceBodyForPrompt}

निकाली गई फ़ोटो संख्या: ${rawMediaCandidates.length}

कृपया ठीक इसी JSON संरचना में उत्तर दें:
{
  "headline": "रीराइट किया गया सटीक व प्रभावशाली देवनागरी शीर्षक (बिना अंतिम पूर्ण विराम)",
  "subheadline": "रीराइट की गई 1-2 पंक्ति की संपादकीय सब-हेडलाइन",
  "lead": "5W1H आधारित मौलिक लीड पैराग्राफ",
  "bodyParagraphs": ["रीराइट अनुच्छेद 1", "रीराइट अनुच्छेद 2 (या आवश्यक हो तो '## उप-शीर्षक' सहित)", "रीराइट अनुच्छेद 3"],
  "officialStatement": "यदि मूल खबर में किसी अधिकारी/पुलिस/प्रत्यक्षदर्शी का सीधा बयान हो तो यहाँ लिखें, अन्यथा null",
  "detectedDistrict": "मध्य प्रदेश का सटीक जिला नाम (हिंदी में, यदि राज्य स्तरीय हो तो खाली '')",
  "detectedCategory": "उपयुक्त श्रेणी (जैसे अपराध एवं कानून, राजनीति, कृषि एवं मंडी भाव, विकास व इंफ्रा, मध्य प्रदेश, खेल, मौसम व पर्यावरण)",
  "suggestedTags": ["टैग1", "टैग2", "टैग3", "टैग4", "टैग5"],
  "suggestedHashtags": ["#BreakingNewsWala", "#MPNews", "#MadhyaPradesh"],
  "seoTitle": "गूगल सर्च के लिए अनुकूलित हिंदी SEO शीर्षक (50-65 अक्षर)",
  "metaDescription": "गूगल सर्च व सोशल मीडिया के लिए सटीक मेटा विवरण (120-155 अक्षर)",
  "imageCaptions": ["प्रमुख फ़ोटो के लिए सटीक हिंदी कैप्शन"],
  "isExclusive": false
}`;

      const aiRes = await aiProviderPool.executePrompt({
        providerName: options.preferredProvider || null,
        promptCategory: 'NEWS_WRITER',
        systemPrompt,
        taskPrompt,
        temperature: 0.35,
        maxTokens: 3500,
        responseMimeType: 'application/json',
        userId: options.userId || 'usr-desk',
        userRole: options.userRole || 'EDITOR',
      });
      if (aiRes.provider !== 'mock') {
        const parsedJson = extractFirstJsonObject(aiRes.content);
        const resolvedHead = parsedJson?.headline || parsedJson?.title || '';
        const resolvedLead = parsedJson?.lead || parsedJson?.leadParagraph || '';
        const rawBodyArr = Array.isArray(parsedJson?.bodyParagraphs)
          ? parsedJson.bodyParagraphs
          : typeof parsedJson?.bodyParagraphs === 'string'
          ? parsedJson.bodyParagraphs.split(/\n{2,}/)
          : typeof parsedJson?.content === 'string'
          ? parsedJson.content.split(/\n{2,}/)
          : [];

        if (resolvedHead && (resolvedLead || rawBodyArr.length > 0)) {
          rewrittenTitle = stripLeadingNonePrefix(stripCompetitorAndNoise(resolvedHead, placeLabel).text)
            .replace(/[।.\s]+$/u, '');
          rewrittenSubheadline = stripLeadingNonePrefix(
            stripCompetitorAndNoise(parsedJson.subheadline || parsedJson.subHeadline || cleanRawSummary, placeLabel).text
          );
          const aiParas = rawBodyArr
            .map((p) => {
              const s = String(p || '').trim();
              if (s.startsWith('## ')) {
                return `## ${stripCompetitorAndNoise(s.slice(3), placeLabel).text}`;
              }
              return stripCompetitorAndNoise(s, placeLabel).text;
            })
            .filter(Boolean);
          const cleanLead = resolvedLead
            ? `**${placeLabel} (बीएनडब्ल्यू न्यूज़ डेस्क)।** ${stripCompetitorAndNoise(resolvedLead, placeLabel).text}`
            : '';
          rewrittenBody = [cleanLead, ...aiParas].filter(Boolean).join('\n\n');
          if (parsedJson.officialStatement && typeof parsedJson.officialStatement === 'string') {
            aiOfficialStatement = stripCompetitorAndNoise(parsedJson.officialStatement, placeLabel).text;
          }
          if (Array.isArray(parsedJson.suggestedTags) && parsedJson.suggestedTags.length > 0) {
            aiTags = parsedJson.suggestedTags.map((t) => stripLeadingNonePrefix(String(t)).trim()).filter(Boolean).slice(0, 7);
          }
          if (Array.isArray(parsedJson.suggestedHashtags) && parsedJson.suggestedHashtags.length > 0) {
            aiHashtags = parsedJson.suggestedHashtags
              .map((h) => String(h).trim())
              .filter(Boolean)
              .map((h) => (h.startsWith('#') ? h : `#${h}`))
              .slice(0, 6);
          }
          if (parsedJson.seoTitle && typeof parsedJson.seoTitle === 'string') {
            aiSeoTitle = stripLeadingNonePrefix(stripCompetitorAndNoise(parsedJson.seoTitle, placeLabel).text).slice(0, 75);
          }
          if (parsedJson.metaDescription && typeof parsedJson.metaDescription === 'string') {
            aiSeoDescription = stripLeadingNonePrefix(stripCompetitorAndNoise(parsedJson.metaDescription, placeLabel).text).slice(0, 165);
          }
          if (parsedJson.detectedCategory && typeof parsedJson.detectedCategory === 'string') {
            aiCategory = parsedJson.detectedCategory.trim();
          }
          if (parsedJson.detectedDistrict && typeof parsedJson.detectedDistrict === 'string') {
            aiDistrict = sanitizePlaceLabel(detectLocationFromText(parsedJson.detectedDistrict, ''));
          }
          if (Array.isArray(parsedJson.imageCaptions)) {
            aiImageCaptions = parsedJson.imageCaptions.map((c) => stripCompetitorAndNoise(c, placeLabel).text).filter(Boolean);
          }
          usedAiModel = true;
          usedProvider = aiRes.provider;
          usedModel = aiRes.model;
          aiFallbackReason = '';
        } else {
          aiFallbackReason = 'AI से अपूर्ण JSON प्रारूप प्राप्त हुआ';
        }
      } else {
        aiFallbackReason = 'सभी सक्रिय AI कुंजियाँ अनुपलब्ध या कोटा सीमा पर रहीं';
      }
    } catch (err) {
      aiFallbackReason = err?.message || 'AI रीराइट त्रुटि';
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[EditorialRewriter] AI pool rewrite fallback:', aiFallbackReason);
      }
    }
  }

  // Deterministic BNW Newsroom Paraphrasing Engine (runs cleanly offline or when LLM skipped)
  if (!rewrittenBody) {
    if (paragraphs.length === 0) {
      rewrittenBody = cleanRawSummary
        ? `**${placeLabel} (बीएनडब्ल्यू न्यूज़ डेस्क)।** ${paraphraseSentenceTone(cleanRawSummary)}`
        : cleanRawTitle;
    } else {
      let leadApplied = false;
      const paraphrasedParas = paragraphs.map((p) => {
        const trimmed = p.trim();
        if (trimmed.startsWith('## ')) {
          return `## ${paraphraseSentenceTone(trimmed.slice(3))}`;
        }
        if (trimmed.startsWith('> ')) {
          return `> ${paraphraseSentenceTone(trimmed.slice(2))}`;
        }
        let cleaned = trimmed.replace(/^HighLights\s+/i, '**प्रमुख बिंदु:** ').trim();
        cleaned = paraphraseSentenceTone(cleaned);
        if (!leadApplied) {
          leadApplied = true;
          const startsWithPlace = cleaned.startsWith(`${placeLabel}।`) || cleaned.startsWith(`${placeLabel}:`);
          const strippedPlace = startsWithPlace
            ? cleaned.replace(new RegExp(`^${placeLabel}[।:\\s]+`), '').trim()
            : cleaned;
          return `**${placeLabel} (बीएनडब्ल्यू न्यूज़ डेस्क)।** ${strippedPlace}`;
        }
        return cleaned;
      });
      rewrittenBody = paraphrasedParas.filter(Boolean).join('\n\n');
    }
  }

  // Per-article Photo Alignment (never using site logo or unrelated portal title captions)
  const rawMedia = Array.isArray(item.mediaUrls) ? item.mediaUrls : item.imageUrl ? [item.imageUrl] : [];
  const cleanMedia = [...new Set(rawMedia.filter((u) => typeof u === 'string' && u.startsWith('http')))].slice(0, 6);
  const featuredImage = cleanMedia[0] || '';
  const galleryImages = cleanMedia.slice(1, 5).map((url, idx) => ({
    id: `rss-gal-${Date.now()}-${idx}`,
    url,
    caption: `${rewrittenTitle.slice(0, 65)} — दृश्य ${idx + 2}`,
    credit: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    placement: idx === 0 ? 'MID_BODY' : 'END_GALLERY',
  }));

  // Auto-align secondary story photo cleanly inside body only when story has >= 3 real paragraphs and distinct photo
  if (
    options.skipInlineImageInjection !== true &&
    cleanMedia[1] &&
    cleanMedia[1] !== cleanMedia[0] &&
    rewrittenBody.split('\n\n').length >= 3 &&
    !rewrittenBody.includes('[INLINE_IMAGE:')
  ) {
    const parts = rewrittenBody.split('\n\n');
    const insertIdx = Math.max(2, Math.min(Math.floor(parts.length / 2), parts.length - 1));
    parts.splice(
      insertIdx,
      0,
      `[INLINE_IMAGE:${cleanMedia[1]}|${rewrittenTitle.slice(0, 70)}|MID_BODY|बीएनडब्ल्यू न्यूज़ डेस्क]`
    );
    rewrittenBody = parts.join('\n\n');
  }

  const finalEval = evaluateEditorialSignals({
    headline: rewrittenTitle,
    content: rewrittenBody,
    sourceText: cleanRawBody,
  });

  const cleanImageCaption = aiImageCaptions[0] || `${rewrittenTitle.slice(0, 85)} (${placeLabel})`;
  const summary = rewrittenSubheadline || cleanRawSummary.slice(0, 200) || rewrittenTitle;

  const isExplicitStateOnly =
    options.districtId === 'NONE' ||
    options.districtId === '' ||
    options.districtId === null ||
    (sanitizePlaceLabel(options.districtName) === '' && options.districtId === 'NONE');
  const isAutoDetectMode =
    options.districtId === 'AUTO' ||
    options.districtName === 'AUTO' ||
    (options.districtId === undefined && !safeOptDistrict);

  const detectedDistObj = resolveDistrictObjFromText(
    `${rewrittenTitle} ${rewrittenSubheadline} ${cleanRawBody}`
  );
  const resolvedCategory =
    !options.categoryName || options.categoryName === 'AUTO' || options.categoryName === 'मध्य प्रदेश'
      ? aiCategory || detectCategoryFromText(`${rewrittenTitle} ${cleanRawBody}`, item.category || 'मध्य प्रदेश')
      : aiCategory || item.category || options.categoryName;

  const normalizedDistrictId = isExplicitStateOnly
    ? null
    : isAutoDetectMode
    ? (detectedDistObj?.id || null)
    : (options.districtId || detectedDistObj?.id || null);
  const resolvedDistrictName = isExplicitStateOnly
    ? ''
    : (safeOptDistrict || aiDistrict || detectedDistObj?.nameHi || '');

  const fallbackSeo = buildFallbackSeoAndHashtags({
    headline: rewrittenTitle,
    subheadline: rewrittenSubheadline,
    placeLabel: resolvedDistrictName || safeStateName,
    category: resolvedCategory,
  });

  const resolvedTags = (aiTags && aiTags.length > 0)
    ? aiTags
    : (Array.isArray(item.tags) && item.tags.length > 0
      ? item.tags.map((t) => stripLeadingNonePrefix(String(t))).filter(Boolean)
      : [resolvedDistrictName || safeStateName, resolvedCategory || 'ताज़ा खबर']);

  return {
    ...item,
    title: rewrittenTitle,
    subheadline: rewrittenSubheadline,
    summary: summary.slice(0, 220),
    content: rewrittenBody,
    officialStatement: aiOfficialStatement || item.officialStatement || '',
    tags: resolvedTags,
    hashtags: aiHashtags || item.hashtags || fallbackSeo.hashtags,
    seoTitle: aiSeoTitle || item.seoTitle || fallbackSeo.seoTitle,
    seoDescription: aiSeoDescription || item.seoDescription || fallbackSeo.seoDescription,
    stateName: safeStateName,
    districtId: normalizedDistrictId,
    districtName: resolvedDistrictName,
    category: resolvedCategory,
    featuredImage,
    featuredImagePlacement: 'AFTER_HEADLINE',
    imageUrl: featuredImage,
    imageCaption: cleanImageCaption,
    imageCredit: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    galleryImages,
    mediaUrls: cleanMedia,
    authorName: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    authorRole: 'बीएनडब्ल्यू वायर व संपादकीय डेस्क',
    sourceName: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    sourceAttribution: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    isParaphrased: true,
    isAiAssisted: usedAiModel,
    aiRewriteStatus: usedAiModel ? 'AI_REWRITTEN' : 'FALLBACK_CLEANED',
    aiFallbackReason: aiFallbackReason || undefined,
    aiProvider: usedProvider,
    aiModel: usedModel,
    isExclusive: finalEval.isExclusive,
    exclusiveNote: finalEval.exclusiveNote,
    isInsufficientInfo: finalEval.isInsufficientInfo,
    insufficientInfoReason: finalEval.insufficientInfoReason,
    priority: finalEval.isExclusive ? 'HIGH' : item.priority || 'NORMAL',
  };
}

/**
 * Newsroom 1-Click Full Article AI Rewriter (used directly inside Review Queue Edit Desk).
 * Enriches thin body from sourceUrl (if safe & provided) and rewrites all columns cleanly.
 */
export async function rewriteArticleForNewsroom({
  headline = '',
  subheadline = '',
  content = '',
  sourceUrl = '',
  stateName = 'मध्य प्रदेश',
  districtName = '',
  districtId = undefined,
  categoryName = 'मध्य प्रदेश',
  preferredProvider = null,
  userId = 'usr-desk',
  userRole = 'EDITOR',
} = {}) {
  let workingTitle = stripLeadingNonePrefix(headline);
  let workingSub = stripLeadingNonePrefix(subheadline);
  let workingContent = String(content || '').replace(/\[INLINE_IMAGE:[^\]]+\]/g, '\n\n').trim();

  // If body is thin and sourceUrl is valid/safe, fetch clean article text from sourceUrl
  if (workingContent.length < 240 && sourceUrl && sourceUrl.startsWith('http')) {
    try {
      const ssrf = SsrfValidator.validateUrl(sourceUrl);
      if (ssrf.isSafe) {
        const res = await fetch(sourceUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; BreakingNewsWalaBot/1.0; +https://breakingnewswala.com)',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          },
          signal: AbortSignal.timeout(7000),
        });
        if (res.ok) {
          const html = await res.text();
          const cleanBody = SafeXmlParser.extractCleanArticleBodyFromHtml(html);
          if (cleanBody.length > workingContent.length) {
            workingContent = cleanBody;
          }
          if (!workingTitle || workingTitle.length < 10) {
            const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
            if (h1) workingTitle = SafeXmlParser.htmlToPlainText(h1).trim();
          }
        }
      }
    } catch {
      // Non-fatal: continue with existing article text
    }
  }

  const rewritten = await rewriteExtractedNewsItem(
    {
      title: workingTitle,
      subheadline: workingSub,
      summary: workingSub,
      content: workingContent,
      sourceUrl,
      category: categoryName,
    },
    {
      stateName: sanitizePlaceLabel(stateName) || 'मध्य प्रदेश',
      districtId,
      districtName: sanitizePlaceLabel(districtName),
      categoryName,
      preferredProvider,
      userId,
      userRole,
      skipInlineImageInjection: true,
      useAi: true,
    }
  );

  return {
    headline: rewritten.title,
    subheadline: rewritten.subheadline,
    content: rewritten.content,
    officialStatement: rewritten.officialStatement || '',
    tags: rewritten.tags || [],
    hashtags: rewritten.hashtags || ['#BreakingNewsWala', '#MPNews'],
    seoTitle: rewritten.seoTitle || rewritten.title.slice(0, 65),
    seoDescription: rewritten.seoDescription || rewritten.subheadline.slice(0, 155),
    stateName: rewritten.stateName,
    districtName: rewritten.districtName,
    categoryName: rewritten.category,
    isAiAssisted: rewritten.isAiAssisted,
    aiRewriteStatus: rewritten.aiRewriteStatus,
    aiFallbackReason: rewritten.aiFallbackReason,
    isExclusive: rewritten.isExclusive,
    exclusiveNote: rewritten.exclusiveNote,
    isInsufficientInfo: rewritten.isInsufficientInfo,
    insufficientInfoReason: rewritten.insufficientInfoReason,
    provider: rewritten.aiProvider || 'bnw_newsroom_editor',
    model: rewritten.aiModel || 'bnw-smart-extractor-v2',
  };
}
