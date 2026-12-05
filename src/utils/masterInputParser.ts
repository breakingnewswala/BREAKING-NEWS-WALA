export interface ParsedMasterInput {
  headline: string;
  subheadline: string;
  content: string;
  officialStatement: string;
  tags: string[];
  hashtags: string[];
  seoTitle: string;
  seoDescription: string;
  filledFields: string[];
}

function cleanFieldText(raw: string): string {
  return String(raw || '')
    .replace(/^\*{1,2}|\*{1,2}$/g, '')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .trim();
}

function normalizeTagList(raw: string | string[]): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : String(raw || '')
        .replace(/^[\[\(]|[\]\)]$/g, '')
        .split(/[,|;\n]+/);
  return Array.from(
    new Set(
      arr
        .map((t) => cleanFieldText(String(t)).replace(/^#+/, '').trim())
        .filter((t) => t.length >= 2 && t.length <= 45)
    )
  ).slice(0, 10);
}

function normalizeHashtagList(raw: string | string[]): string[] {
  const text = Array.isArray(raw) ? raw.join(' ') : String(raw || '');
  const hashMatches = text.match(/#[\p{L}\p{N}_]+/gu);
  if (hashMatches && hashMatches.length > 0) {
    return Array.from(new Set(hashMatches.map((h) => h.trim()))).slice(0, 10);
  }
  const tokens = text
    .split(/[\s,;|]+/)
    .map((t) => cleanFieldText(t).replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, ''))
    .filter((t) => t.length >= 2);
  return Array.from(new Set(tokens.map((t) => `#${t}`))).slice(0, 10);
}

function deriveSeoAndTagsIfMissing(result: {
  headline: string;
  subheadline: string;
  content: string;
  tags: string[];
  hashtags: string[];
  seoTitle: string;
  seoDescription: string;
}): ParsedMasterInput {
  const cleanHead = cleanFieldText(result.headline).replace(/[।.\s]+$/u, '');
  const cleanSub = cleanFieldText(result.subheadline);
  const cleanBody = String(result.content || '').trim();

  let hashtags = result.hashtags;
  if (hashtags.length === 0) {
    const inlineHashes = cleanBody.match(/#[\p{L}\p{N}_]+/gu) || [];
    hashtags = Array.from(new Set([...inlineHashes, '#BreakingNewsWala', '#MPNews', '#MadhyaPradesh'])).slice(0, 8);
  }

  let tags = result.tags;
  if (tags.length === 0) {
    const fromHash = hashtags
      .map((h) => h.replace(/^#/, ''))
      .filter((h) => !/^(BreakingNewsWala|MPNews)$/i.test(h));
    tags = Array.from(new Set([...fromHash, 'मध्य प्रदेश', 'ताज़ा खबर'])).slice(0, 7);
  }

  const seoTitle =
    cleanFieldText(result.seoTitle) ||
    (cleanHead ? `${cleanHead.slice(0, 58)} | Breaking News Wala`.slice(0, 68) : '');

  const firstBodyLine = cleanBody
    .replace(/[#>*_`]/g, ' ')
    .split(/\n+/)
    .map((s) => s.trim())
    .find((s) => s.length >= 20) || '';
  const seoDescription =
    cleanFieldText(result.seoDescription) ||
    (cleanSub || firstBodyLine || cleanHead).slice(0, 155);

  const filledFields: string[] = [];
  if (cleanHead) filledFields.push('मुख्य शीर्षक');
  if (cleanSub) filledFields.push('उप-शीर्षक');
  if (cleanBody) filledFields.push('कंटेंट बॉडी');
  if (tags.length > 0) filledFields.push('टैग्स');
  if (hashtags.length > 0) filledFields.push('हैशटैग्स');
  if (seoTitle) filledFields.push('SEO टाइटल');
  if (seoDescription) filledFields.push('मेटा विवरण');

  return {
    headline: cleanHead,
    subheadline: cleanSub,
    content: cleanBody,
    officialStatement: cleanFieldText(result.headline ? '' : ''),
    tags,
    hashtags,
    seoTitle,
    seoDescription,
    filledFields,
  };
}

type SectionKey =
  | 'headline'
  | 'subheadline'
  | 'content'
  | 'officialStatement'
  | 'tags'
  | 'hashtags'
  | 'seoTitle'
  | 'seoDescription';

const LABEL_PATTERNS: Array<{ key: SectionKey; regex: RegExp }> = [
  {
    key: 'subheadline',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:sub\s*[-]?\s*headline|subhead|standfirst|उप[\s\-]*शीर्षक|सब[\s\-]*हेडलाइन|सारांश)\s*[:：\-–—]\s*(.*)$/iu,
  },
  {
    key: 'seoTitle',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:seo\s*title|meta\s*title|एसईओ\s*(?:टाइटल|शीर्षक)|मेटा\s*(?:टाइटल|शीर्षक))\s*[:：\-–—]\s*(.*)$/iu,
  },
  {
    key: 'seoDescription',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:meta\s*description|seo\s*description|मेटा\s*(?:विवरण|डिस्क्रिप्शन)|एसईओ\s*(?:विवरण|डिस्क्रिप्शन))\s*[:：\-–—]\s*(.*)$/iu,
  },
  {
    key: 'officialStatement',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:official\s*statement|administrative\s*statement|official\s*quote|प्रशासनिक\s*(?:पक्ष|बयान)|अधिकृत\s*पक्ष|आधिकारिक\s*(?:बयान|पक्ष))\s*[:：\-–—]\s*(.*)$/iu,
  },
  {
    key: 'hashtags',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:hash\s*tags?|#?hashtags|हैश\s*टैग्स?|हैशटैग्स?)\s*[:：\-–—]\s*(.*)$/iu,
  },
  {
    key: 'tags',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:news\s*tags|tags|keywords|समाचार\s*टैग्स?|टैग्स?|कीवर्ड्स?)\s*[:：\-–—]\s*(.*)$/iu,
  },
  {
    key: 'content',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:content\s*body|news\s*body|article\s*body|full\s*(?:story|article|content)|body|content|संपादित\s*खबर(?:\s*विवरण)?|समाचार\s*विवरण|खबर\s*विवरण|मुख्य\s*खबर|पूरी\s*खबर|विवरण)\s*[:：\-–—]\s*(.*)$/iu,
  },
  {
    key: 'headline',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:main\s*headline|headline|news\s*title|title|संपादित\s*मुख्य\s*शीर्षक|मुख्य\s*शीर्षक|शीर्षक|हेडलाइन)\s*[:：\-–—]\s*(.*)$/iu,
  },
];

function matchLabelLine(line: string): { key: SectionKey; inlineValue: string } | null {
  const cleaned = line
    .trim()
    .replace(/^#{1,4}\s+/, '')
    .replace(/^\*\*|\*\*$/g, '')
    .replace(/\*\*/g, '')
    .trim();

  for (const { key, regex } of LABEL_PATTERNS) {
    const m = cleaned.match(regex);
    if (m) {
      return { key, inlineValue: (m[1] || '').trim() };
    }
  }
  return null;
}

/**
 * Parses a ChatGPT / editor news script pasted into the Newsroom Master Input box
 * and distributes Headline, Subheadline, Content Body, Official Statement, Tags,
 * Hashtags, SEO Title, and Meta Description into all corresponding fields.
 */
export function parseMasterNewsScript(rawScript: string): ParsedMasterInput {
  const raw = String(rawScript || '').trim();
  if (!raw) {
    return {
      headline: '',
      subheadline: '',
      content: '',
      officialStatement: '',
      tags: [],
      hashtags: [],
      seoTitle: '',
      seoDescription: '',
      filledFields: [],
    };
  }

  // 1. Try JSON payload if user pasted structured JSON from ChatGPT
  const jsonCandidate = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  if (jsonCandidate.startsWith('{') && jsonCandidate.endsWith('}')) {
    try {
      const obj = JSON.parse(jsonCandidate);
      const bodyStr = Array.isArray(obj.bodyParagraphs)
        ? [obj.leadParagraph || obj.lead || '', ...obj.bodyParagraphs].filter(Boolean).join('\n\n')
        : String(obj.content || obj.contentBody || obj.body || obj.fullContent || '');
      const officialStatement = cleanFieldText(obj.officialStatement || obj.statement || '');
      const base = deriveSeoAndTagsIfMissing({
        headline: String(obj.headline || obj.title || ''),
        subheadline: String(obj.subheadline || obj.subHeadline || obj.standfirst || obj.summary || ''),
        content: bodyStr,
        tags: normalizeTagList(obj.tags || obj.suggestedTags || obj.keywords || ''),
        hashtags: normalizeHashtagList(obj.hashtags || obj.suggestedHashtags || ''),
        seoTitle: String(obj.seoTitle || obj.metaTitle || ''),
        seoDescription: String(obj.seoDescription || obj.metaDescription || ''),
      });
      if (officialStatement && !base.filledFields.includes('प्रशासनिक पक्ष')) {
        base.filledFields.push('प्रशासनिक पक्ष');
      }
      return { ...base, officialStatement };
    } catch {
      // Fall through to structured / natural text parser
    }
  }

  // 2. Try Labeled Sections parser (Hindi / English / Markdown labels)
  const lines = raw.split(/\r?\n/);
  const buckets: Record<SectionKey, string[]> = {
    headline: [],
    subheadline: [],
    content: [],
    officialStatement: [],
    tags: [],
    hashtags: [],
    seoTitle: [],
    seoDescription: [],
  };

  let activeSection: SectionKey | null = null;
  let matchedLabelsCount = 0;

  for (const line of lines) {
    const labelHit = matchLabelLine(line);
    if (labelHit) {
      matchedLabelsCount++;
      activeSection = labelHit.key;
      if (labelHit.inlineValue) {
        buckets[activeSection].push(labelHit.inlineValue);
      }
      continue;
    }
    if (activeSection) {
      buckets[activeSection].push(line);
    }
  }

  if (matchedLabelsCount >= 2) {
    const headline = cleanFieldText(buckets.headline.join(' '));
    const subheadline = cleanFieldText(buckets.subheadline.join(' '));
    const content = buckets.content.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const officialStatement = cleanFieldText(buckets.officialStatement.join(' '));
    const tags = normalizeTagList(buckets.tags.join(', '));
    const hashtags = normalizeHashtagList(buckets.hashtags.join(' '));
    const seoTitle = cleanFieldText(buckets.seoTitle.join(' '));
    const seoDescription = cleanFieldText(buckets.seoDescription.join(' '));

    const derived = deriveSeoAndTagsIfMissing({
      headline,
      subheadline,
      content,
      tags,
      hashtags,
      seoTitle,
      seoDescription,
    });

    if (officialStatement) {
      derived.filledFields.push('प्रशासनिक पक्ष');
    }

    return {
      ...derived,
      officialStatement,
    };
  }

  // 3. Natural / Unlabeled ChatGPT Markdown Article fallback
  const nonEmptyBlocks = raw
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  // Extract trailing hashtag-only lines if present
  const bodyBlocks: string[] = [];
  const extractedHashtags: string[] = [];
  for (const block of nonEmptyBlocks) {
    const words = block.split(/\s+/).filter(Boolean);
    const hashWords = words.filter((w) => w.startsWith('#'));
    if (words.length > 0 && hashWords.length / words.length >= 0.6) {
      extractedHashtags.push(...hashWords);
    } else {
      bodyBlocks.push(block);
    }
  }

  let headline = '';
  let subheadline = '';
  const remainingBody: string[] = [];

  if (bodyBlocks.length >= 1) {
    const first = bodyBlocks[0].replace(/^#{1,3}\s+/, '').trim();
    const firstLines = first.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    headline = cleanFieldText(firstLines[0] || '');

    if (firstLines.length >= 2 && firstLines[1].length <= 220) {
      subheadline = cleanFieldText(firstLines[1].replace(/^#{1,4}\s+/, ''));
      if (firstLines.length > 2) {
        remainingBody.push(firstLines.slice(2).join('\n'));
      }
      remainingBody.push(...bodyBlocks.slice(1));
    } else if (bodyBlocks.length >= 3 && bodyBlocks[1].length <= 220 && !bodyBlocks[1].startsWith('## ')) {
      subheadline = cleanFieldText(bodyBlocks[1].replace(/^#{1,4}\s+/, ''));
      remainingBody.push(...bodyBlocks.slice(2));
    } else {
      remainingBody.push(...bodyBlocks.slice(1));
    }
  }

  const content = remainingBody.join('\n\n').trim() || raw;
  if (!subheadline && content) {
    subheadline = content.replace(/[#>*_`]/g, ' ').split(/[।?!]\s+/)[0]?.slice(0, 165).trim() || '';
  }

  const derived = deriveSeoAndTagsIfMissing({
    headline,
    subheadline,
    content,
    tags: [],
    hashtags: normalizeHashtagList(extractedHashtags),
    seoTitle: '',
    seoDescription: '',
  });

  return {
    ...derived,
    officialStatement: '',
  };
}

/**
 * Generates a ready-to-paste ChatGPT prompt containing the current story script
 * so the editor can paste ChatGPT's reply directly back into Master Input.
 */
export function buildChatGptPromptForArticle(article: {
  title?: string;
  subheadline?: string;
  content?: string;
  stateName?: string;
  districtName?: string;
  categoryName?: string;
}): string {
  const cleanBody = String(article.content || '')
    .replace(/\[INLINE_IMAGE:[^\]]+\]/g, '')
    .trim();

  return `नीचे दी गई खबर को "ब्रेकिंग न्यूज़ वाला (Breaking News Wala)" के लिए शुद्ध, निष्पक्ष और प्रभावशाली देवनागरी हिंदी पत्रकारिता शैली में पूरी तरह रीराइट करें। किसी भी अन्य अखबार/चैनल का नाम हटा दें और सभी तथ्य सटीक रखें।

उत्तर ठीक इसी फॉर्मेट में दें ताकि सीधे Master Input में पेस्ट हो सके:

Headline: (प्रभावशाली हिंदी मुख्य शीर्षक, अंत में पूर्ण विराम न लगाएं)
Subheadline: (1-2 पंक्ति का स्पष्ट उप-शीर्षक / सारांश)
Content Body:
(5W1H लीड पैराग्राफ और विस्तृत समाचार पैराग्राफ; आवश्यकतानुसार ## उप-शीर्षक उपयोग करें)
Official Statement: (यदि खबर में किसी अधिकारी/प्रशासन/प्रत्यक्षदर्शी का बयान हो तो लिखें, अन्यथा खाली छोड़ें)
Tags: (कॉमा से अलग 5-6 हिंदी टैग्स)
Hashtags: (#BreakingNewsWala #MPNews #MadhyaPradesh और संबंधित हैशटैग्स)
SEO Title: (गूगल सर्च के लिए 55-65 अक्षर का SEO टाइटल)
Meta Description: (120-155 अक्षर का मेटा विवरण)

--- मूल खबर स्क्रिप्ट ---
राज्य/जिला: ${article.stateName || 'मध्य प्रदेश'}${article.districtName ? ` • ${article.districtName}` : ''}
श्रेणी: ${article.categoryName || 'मध्य प्रदेश'}
शीर्षक: ${article.title || ''}
उप-शीर्षक: ${article.subheadline || ''}
विवरण:
${cleanBody}`;
}
