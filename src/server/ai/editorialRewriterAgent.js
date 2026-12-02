/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Editorial Newsroom Paraphraser, Channel-Name Stripper,
 * Exclusive / Insufficient-Info Auditor & Photo Alignment Agent
 */

import { aiProviderPool } from './providerPool.js';
import { SafeXmlParser } from '../integrations/xmlParser.js';
import { MP_55_DISTRICTS } from '../../shared/mpHyperlocalSeed.js';

const COMPETITOR_NAMES_REGEX =
  /(?:नई\s*दुनिया(?:\s*प्रतिनिधि|\s*ब्यूरो|\s*नेटवर्क)?|दैनिक\s*भास्कर(?:\s*संवाददाता|\s*ब्यूरो|\s*न्यूज़)?|पत्रिका(?:\s*न्यूज़\s*नेटवर्क|\s*संवाददाता)?|अमर\s*उजाला(?:\s*ब्यूरो)?|जागरण(?:\s*संवाददाता|\s*डॉटकॉम)?|नवभारत\s*टाइम्स|लाइव\s*हिंदुस्तान|एनडीटीवी|न्यूज़\s*18|आज\s*तक|एबीपी\s*न्यूज़|पीटीआई\s*भाषा|Nai\s*Dunia|NaiDunia|Dainik\s*Bhaskar|Jagran\.com|Jagran|Patrika|Amar\s*Ujala|Live\s*Hindustan|NDTV|News18|Aaj\s*Tak|ABP\s*News|Inextlive|Vishvas\s*News|Onlymyhealth|Her\s*Zindagi|Jagran\s*Josh|Jagran\s*TV)/gi;

export function detectLocationFromText(text = '', fallback = '') {
  if (!text) return fallback;
  const hay = String(text);
  for (const d of MP_55_DISTRICTS) {
    if (hay.includes(d.nameHi) || hay.toLowerCase().includes(d.nameEn.toLowerCase())) {
      return d.nameHi;
    }
  }
  return fallback;
}

/**
 * Strips third-party newspaper/channel names, reporter bylines, promo text, and raw CSS noise,
 * while extracting any mentioned city/place cleanly.
 */
export function stripCompetitorAndNoise(rawText = '', fallbackPlace = '') {
  if (!rawText) return { text: '', detectedPlace: fallbackPlace };
  let text = SafeXmlParser.stripCssAndStyleNoise(String(rawText));

  // Capture factual city/place from classic Hindi datelines like "नईदुनिया प्रतिनिधि, ग्वालियर।" or "लोकेश सोलंकी, नईदुनिया, इंदौर।"
  let detectedPlace = fallbackPlace;
  const datelineMatch = text.match(
    /(?:नई\s*दुनिया(?:\s*प्रतिनिधि)?|दैनिक\s*भास्कर|पत्रिका|जागरण|ब्यूरो)[,\s]+([\u0900-\u097F]{2,24})[।.:]?/i
  );
  if (datelineMatch?.[1]) {
    detectedPlace = detectLocationFromText(datelineMatch[1], datelineMatch[1].trim());
  } else {
    detectedPlace = detectLocationFromText(text, fallbackPlace);
  }

  // Remove "By X Edited By Y Publish Date: ... Updated Date: ..." headers
  text = text
    .replace(/\bBy\s+[^|\n]{2,50}?(?:Edited\s+By\s*:?\s*[^|\n]{2,50})?(?:Publish\s*Date\s*:[^\n)]*(?:\(IST\))?)?(?:Updated\s*Date\s*:[^\n)]*(?:\(IST\))?)?/gi, ' ')
    .replace(/(?:Publish|Updated)\s*Date\s*:\s*[^\n]{8,60}/gi, ' ')
    // Remove leading "लोकेश सोलंकी, नईदुनिया, इंदौर।" or "नईदुनिया प्रतिनिधि, ग्वालियर।"
    .replace(/(?:^|\n)\s*[\u0900-\u097F\s]{2,40}[,\s]+(?:नई\s*दुनिया(?:\s*प्रतिनिधि)?|दैनिक\s*भास्कर(?:\s*संवाददाता)?|पत्रिका|जागरण(?:\s*संवाददाता)?|अमर\s*उजाला)[,\s]*[\u0900-\u097F\s]{0,30}[।.:-]*/gim, '\n')
    .replace(/(?:नई\s*दुनिया\s*प्रतिनिधि|भास्कर\s*संवाददाता|पत्रिका\s*संवाददाता|जागरण\s*संवाददाता)[,\s\-:]*([\u0900-\u097F]{2,20})[।.:]*/gi, '$1। ')
    // Remove promo & app CTA lines
    .replace(/को\s*पसंदीदा\s*स्रोत\s*बनाएं/gi, ' ')
    .replace(/Move\s+to\s+Naidunia\s+APP/gi, ' ')
    .replace(/\(सांकेतिक\s*तस्वीर\)/gi, '')
    // Strip all competitor publication mentions cleanly
    .replace(COMPETITOR_NAMES_REGEX, '')
    .replace(/\s*[-–—|•:]\s*(?:MP News in Hindi|Latest Hindi News|मध्य प्रदेश समाचार).*$/gim, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text, detectedPlace };
}

function splitCleanParagraphs(bodyText = '') {
  const rawChunks = String(bodyText || '')
    .split(/\n{2,}|\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18 && !SafeXmlParser.isCssOrBoilerplateLine(s));

  // If blob has zero newlines but multiple Hindi sentences ("। "), segment into 2-3 sentence readable paragraphs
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
  // Fresh Devanagari newsroom paraphrasing replacements (fact-preserving tone shift)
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
  let { text } = stripCompetitorAndNoise(rawTitle, placeLabel);
  text = text
    .replace(/[।.\s!?,;:\-]+$/u, '')
    .replace(/\s*[-–—|]\s*[^-–—|]{2,35}$/, (suffix) =>
      /news|hindi|samachar|mp|india/i.test(suffix) ? '' : suffix
    )
    .trim();

  if (!text || text.length < 8) {
    return `${placeLabel || 'मध्य प्रदेश'}: प्रमुख घटनाक्रम व प्रशासनिक हलचल पर ताज़ा रिपोर्ट`;
  }

  // Transform wording into crisp active BNW headline voice
  text = paraphraseSentenceTone(text)
    .replace(/\bकी टीम\b/g, 'दल')
    .replace(/\bबनाने का आरोप\b/g, 'तैयार करने के गंभीर आरोप')
    .replace(/\bसे बाहर,/g, 'से निष्कासित;')
    .trim();

  const effectivePlace = detectLocationFromText(text, placeLabel);
  if (effectivePlace && !text.startsWith(effectivePlace) && !text.includes(`${effectivePlace}:`)) {
    text = `${effectivePlace}: ${text}`;
  }
  return text.replace(/[।.\s!?,;:\-]+$/u, '').slice(0, 175).trim();
}

export function paraphraseSubheadline(rawSub = '', leadPara = '', placeLabel = '') {
  const { text: cleanSub } = stripCompetitorAndNoise(rawSub || leadPara, placeLabel);
  const firstSentence = cleanSub.split(/[।?!]\s+/)[0]?.trim() || '';
  if (firstSentence.length >= 24) {
    const rewritten = paraphraseSentenceTone(firstSentence);
    return rewritten.slice(0, 170);
  }
  return `${placeLabel || 'मध्य प्रदेश'} से ताज़ा घटनाक्रम का संपादकीय सारांश व आधिकारिक अपडेट`;
}

export function evaluateEditorialSignals({ headline = '', content = '', sourceText = '' }) {
  const combined = `${headline} ${content} ${sourceText}`;
  const cleanWords = String(content || '')
    .replace(/\[INLINE_IMAGE:[^\]]+\]/g, ' ')
    .replace(/[#>*_`]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const wordCount = cleanWords.length;

  // Detect insufficient / dummy / thin stub article
  const normHead = headline.toLowerCase().replace(/[^\u0900-\u097Fa-z0-9]/gi, '');
  const normBody = content.toLowerCase().replace(/[^\u0900-\u097Fa-z0-9]/gi, '');
  const bodyEqualsHeadline = normHead.length > 10 && normBody.length > 0 && (normBody === normHead || normBody.length < normHead.length + 25);

  const isInsufficientInfo = wordCount < 45 || bodyEqualsHeadline;
  const insufficientInfoReason = isInsufficientInfo
    ? `अपर्याप्त जानकारी है (${wordCount} शब्द): मूल स्रोत में पूरी खबर या पर्याप्त तथ्य उपलब्ध नहीं हैं। पब्लिश करने से पहले रिपोर्टर/स्रोत से पूर्ण विवरण जोड़ें।`
    : '';

  // Detect exclusive / investigative scoop requiring special editorial attention before live publish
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

/**
 * Rewrites, cleans, audits, and photo-aligns a scraped RSS / web-link article for Breaking News Wala.
 */
export async function rewriteExtractedNewsItem(item = {}, options = {}) {
  const fallbackPlace =
    options.districtName && options.districtName !== 'NONE'
      ? options.districtName
      : options.stateName || 'मध्य प्रदेश';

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

  const placeLabel =
    options.districtName && options.districtName !== 'NONE'
      ? options.districtName
      : bodyPlace || titlePlace || options.stateName || 'मध्य प्रदेश';

  const paragraphs = splitCleanParagraphs(cleanRawBody);
  const baseEval = evaluateEditorialSignals({
    headline: cleanRawTitle,
    content: paragraphs.join('\n\n') || cleanRawSummary,
    sourceText: cleanRawBody,
  });

  let rewrittenTitle = paraphraseHeadline(cleanRawTitle, placeLabel);
  let rewrittenSubheadline = paraphraseSubheadline(cleanRawSummary, paragraphs[0] || '', placeLabel);
  let rewrittenBody = '';
  let usedAiModel = false;

  // Attempt live LLM paraphrasing when an active external AI provider key is configured
  const providerStatus = aiProviderPool.getProvidersStatus();
  const hasRealAi =
    options.useAi !== false &&
    providerStatus.some((p) => p.id !== 'mock' && p.configured && p.status === 'active');

  if (hasRealAi && !baseEval.isInsufficientInfo && paragraphs.length > 0) {
    try {
      const systemPrompt = `आप "ब्रेकिंग न्यूज़ वाला (Breaking News Wala)" के वरिष्ठ मुख्य संपादक हैं।
नियम:
1. हेडलाइन, सब-हेडलाइन और पूरी खबर को 100% पैराफ्रेज़ (नए शब्दों, नई समाचार शैली व टोन में रीराइट) करें।
2. किसी भी बाहरी अखबार/चैनल या प्रतिनिधि का नाम (जैसे नईदुनिया, दैनिक भास्कर, जागरण, पत्रिका, प्रतिनिधि आदि) बिल्कुल न रखें; किंतु घटना का शहर/जिला व वास्तविक तथ्य, नाम, तारीखें, आंकड़े और बयान 100% सही रखें।
3. कोई मनगढ़ंत तथ्य न जोड़ें। यदि खबर संदिग्ध/एक्सक्लूसिव है तो स्पष्ट बताएं।
4. केवल मान्य JSON लौटायें।`;

      const taskPrompt = `स्थान: ${placeLabel} (${options.stateName || 'मध्य प्रदेश'})
मूल शीर्षक: ${cleanRawTitle}
मूल विवरण:
${paragraphs.slice(0, 10).join('\n\n')}

JSON आउटपुट:
{
  "headline": "नई प्रभावशाली देवनागरी हेडलाइन (बिना पूर्ण विराम)",
  "subheadline": "नई संपादकीय सब-हेडलाइन",
  "lead": "5W1H आधारित नया लीड पैराग्राफ",
  "bodyParagraphs": ["पैराफ्रेज़ किया गया अनुच्छेद 1", "अनुच्छेद 2", "आधिकारिक पक्ष व कार्रवाई"],
  "isExclusive": true/false
}`;

      const aiRes = await aiProviderPool.executePrompt({
        promptCategory: 'NEWS_WRITER',
        systemPrompt,
        taskPrompt,
        temperature: 0.35,
        maxTokens: 1600,
        userId: options.userId || 'usr-desk',
        userRole: options.userRole || 'EDITOR',
      });
      const parsedJson = JSON.parse(
        String(aiRes.content || '')
          .replace(/```json\n?/g, '')
          .replace(/```\n?/g, '')
          .trim()
      );
      if (parsedJson?.headline && parsedJson?.lead) {
        rewrittenTitle = stripCompetitorAndNoise(parsedJson.headline, placeLabel).text.replace(/[।.\s]+$/u, '');
        rewrittenSubheadline = stripCompetitorAndNoise(parsedJson.subheadline || cleanRawSummary, placeLabel).text;
        const aiParas = Array.isArray(parsedJson.bodyParagraphs)
          ? parsedJson.bodyParagraphs.map((p) => stripCompetitorAndNoise(p, placeLabel).text).filter(Boolean)
          : [];
        rewrittenBody = [
          `**${placeLabel} (बीएनडब्ल्यू न्यूज़ डेस्क)।** ${stripCompetitorAndNoise(parsedJson.lead, placeLabel).text}`,
          ...aiParas,
        ]
          .filter(Boolean)
          .join('\n\n');
        usedAiModel = true;
      }
    } catch {
      // Fall back deterministically below
    }
  }

  // Deterministic BNW Newsroom Paraphrasing Engine (always runs cleanly offline or when LLM skipped)
  if (!rewrittenBody) {
    if (paragraphs.length === 0) {
      rewrittenBody = cleanRawSummary
        ? `**${placeLabel} (बीएनडब्ल्यू न्यूज़ डेस्क)।** ${paraphraseSentenceTone(cleanRawSummary)}`
        : cleanRawTitle;
    } else {
      const paraphrasedParas = paragraphs.map((p, idx) => {
        // Strip leading "HighLights ..." label into bullet point
        let cleaned = p
          .replace(/^HighLights\s+/i, '**प्रमुख बिंदु:** ')
          .trim();
        cleaned = paraphraseSentenceTone(cleaned);
        if (idx === 0) {
          return `**${placeLabel} (बीएनडब्ल्यू न्यूज़ डेस्क)।** ${cleaned}`;
        }
        return cleaned;
      });

      // Add subtle BNW section divider for longer reports (> 3 paragraphs) for crisp newsroom presentation
      if (paraphrasedParas.length >= 4) {
        const splitAt = Math.min(2, paraphrasedParas.length - 1);
        const lastPara = paraphrasedParas[paraphrasedParas.length - 1];
        const hasStatementCue = /(कहा|बताया|रिपोर्ट|कार्रवाई|आदेश|कुलसचिव|अधिकारी)/i.test(lastPara);
        const structured = [
          paraphrasedParas[0],
          paraphrasedParas[1],
          '## घटनाक्रम व जांच का पूरा ब्यौरा',
          ...paraphrasedParas.slice(splitAt, hasStatementCue ? -1 : undefined),
        ];
        if (hasStatementCue) {
          structured.push('## आधिकारिक पक्ष एवं आगामी कार्रवाई');
          structured.push(`> ${lastPara}`);
        }
        rewrittenBody = structured.filter(Boolean).join('\n\n');
      } else {
        rewrittenBody = paraphrasedParas.join('\n\n');
      }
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

  // Auto-align secondary story photo cleanly inside body if story has multiple paragraphs & 2+ article images
  if (cleanMedia[1] && rewrittenBody.split('\n\n').length >= 3 && !rewrittenBody.includes('[INLINE_IMAGE:')) {
    const parts = rewrittenBody.split('\n\n');
    const insertIdx = Math.min(2, parts.length);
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

  const cleanImageCaption = `${rewrittenTitle.slice(0, 85)} (${placeLabel})`;
  const summary = rewrittenSubheadline || cleanRawSummary.slice(0, 200) || rewrittenTitle;

  const normalizedDistrictId =
    options.districtId === 'NONE' || options.districtId === '' || options.districtId === null
      ? null
      : options.districtId || undefined;
  const normalizedDistrictName =
    normalizedDistrictId === null
      ? ''
      : options.districtName && options.districtName !== 'NONE'
      ? options.districtName
      : '';

  return {
    ...item,
    title: rewrittenTitle,
    subheadline: rewrittenSubheadline,
    summary: summary.slice(0, 220),
    content: rewrittenBody,
    stateName: options.stateName || item.stateName || 'मध्य प्रदेश',
    districtId: normalizedDistrictId,
    districtName: normalizedDistrictName,
    category: item.category || options.categoryName || 'मध्य प्रदेश',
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
    isExclusive: finalEval.isExclusive,
    exclusiveNote: finalEval.exclusiveNote,
    isInsufficientInfo: finalEval.isInsufficientInfo,
    insufficientInfoReason: finalEval.insufficientInfoReason,
    priority: finalEval.isExclusive ? 'HIGH' : item.priority || 'NORMAL',
  };
}
