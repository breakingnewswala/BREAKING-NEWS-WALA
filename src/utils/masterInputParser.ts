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
  const expanded: string[] = [];
  for (const item of arr) {
    const cleaned = cleanFieldText(String(item)).trim();
    if (!cleaned) continue;
    // If a single comma-less chunk contains multiple #hashtags, split them cleanly into individual tags
    const hashParts = cleaned.match(/#[\p{L}\p{M}\p{N}_]+/gu);
    if (hashParts && hashParts.length > 1) {
      expanded.push(...hashParts.map((h) => h.replace(/^#+/, '')));
    } else {
      expanded.push(cleaned.replace(/^#+/, '').trim());
    }
  }
  return Array.from(
    new Set(expanded.map((t) => t.trim()).filter((t) => t.length >= 2 && t.length <= 50))
  ).slice(0, 15);
}

function normalizeHashtagList(raw: string | string[]): string[] {
  const text = Array.isArray(raw) ? raw.join(' ') : String(raw || '');
  const hashMatches = text.match(/#[\p{L}\p{M}\p{N}_]+/gu);
  if (hashMatches && hashMatches.length > 0) {
    return Array.from(new Set(hashMatches.map((h) => h.trim()))).slice(0, 15);
  }
  const tokens = text
    .split(/[\s,;|]+/)
    .map((t) => cleanFieldText(t).replace(/^#+/, '').replace(/[^\p{L}\p{M}\p{N}_]/gu, ''))
    .filter((t) => t.length >= 2);
  return Array.from(new Set(tokens.map((t) => `#${t}`))).slice(0, 15);
}

function deriveSeoAndTagsIfMissing(result: {
  headline: string;
  subheadline: string;
  content: string;
  officialStatement?: string;
  tags: string[];
  hashtags: string[];
  seoTitle: string;
  seoDescription: string;
}): ParsedMasterInput {
  const cleanHead = cleanFieldText(result.headline).replace(/[।.\s]+$/u, '');
  const cleanSub = cleanFieldText(result.subheadline);
  // Strip any leftover pure hashtag lines from content body defensively
  const cleanBody = String(result.content || '')
    .split(/\r?\n/)
    .filter((line) => !isPureHashtagLine(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const cleanOfficial = cleanFieldText(result.officialStatement || '');

  let hashtags = result.hashtags;
  if (hashtags.length === 0) {
    const inlineHashes = String(result.content || '').match(/#[\p{L}\p{M}\p{N}_]+/gu) || [];
    if (inlineHashes.length > 0) {
      hashtags = Array.from(new Set([...inlineHashes, '#BreakingNewsWala'])).slice(0, 15);
    } else if (result.tags.length > 0) {
      hashtags = Array.from(
        new Set([
          ...result.tags.map((t) => `#${t.replace(/\s+/g, '').replace(/[^\p{L}\p{M}\p{N}_]/gu, '')}`).filter((h) => h.length > 2),
          '#BreakingNewsWala',
        ])
      ).slice(0, 15);
    } else {
      hashtags = ['#BreakingNewsWala', '#MPNews', '#MadhyaPradesh'];
    }
  }

  let tags = result.tags;
  if (tags.length === 0) {
    const fromHash = hashtags
      .map((h) => h.replace(/^#/, '').trim())
      .filter((h) => h.length >= 2 && !/^(BreakingNewsWala|breakingnewswala)$/i.test(h));
    tags = Array.from(new Set(fromHash.length > 0 ? fromHash : ['मध्य प्रदेश', 'ताज़ा खबर'])).slice(0, 15);
  }

  const seoTitle =
    cleanFieldText(result.seoTitle) ||
    (cleanHead ? `${cleanHead.slice(0, 58)} | Breaking News Wala`.slice(0, 75) : '');

  const firstBodyLine = cleanBody
    .replace(/\[INLINE_IMAGE:[^\]]+\]/g, ' ')
    .replace(/[#>*_`]/g, ' ')
    .replace(/^\s*[\u0900-\u097F\s/()-]{2,45}\([^)]+\)\s*[।.]?\s*/u, '')
    .split(/\n+/)
    .map((s) => s.trim())
    .find((s) => s.length >= 20) || '';
  const seoDescription =
    cleanFieldText(result.seoDescription) ||
    (cleanSub || firstBodyLine || cleanHead).slice(0, 160);

  const filledFields: string[] = [];
  if (cleanHead) filledFields.push('मुख्य शीर्षक');
  if (cleanSub) filledFields.push('उप-शीर्षक');
  if (cleanBody) filledFields.push('कंटेंट बॉडी');
  if (cleanOfficial) filledFields.push('प्रशासनिक पक्ष');
  if (tags.length > 0) filledFields.push('टैग्स');
  if (hashtags.length > 0) filledFields.push('हैशटैग्स');
  if (seoTitle) filledFields.push('SEO टाइटल');
  if (seoDescription) filledFields.push('मेटा विवरण');

  return {
    headline: cleanHead,
    subheadline: cleanSub,
    content: cleanBody,
    officialStatement: cleanOfficial,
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

const LABEL_PATTERNS: Array<{ key: SectionKey; regex: RegExp; standaloneRegex?: RegExp }> = [
  {
    key: 'subheadline',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:sub\s*[-]?\s*headline|sub\s*[-]?\s*title|meta\s*sub\s*[-]?\s*title|subhead|standfirst|deck|उप[\s\-]*शीर्षक|सब[\s\-]*हेडलाइन|सब[\s\-]*टाइटल|मेटा\s*सब[\s\-]*टाइटल|सारांश)(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:sub\s*[-]?\s*headline|sub\s*[-]?\s*title|meta\s*sub\s*[-]?\s*title|subhead|standfirst|उप[\s\-]*शीर्षक|सब[\s\-]*हेडलाइन|सब[\s\-]*टाइटल|मेटा\s*सब[\s\-]*टाइटल)(?:\s*\([^)]*\))?$/iu,
  },
  {
    key: 'seoTitle',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:seo\s*title|meta\s*title|search\s*title|एसईओ\s*(?:टाइटल|शीर्षक)|मेटा\s*(?:टाइटल|शीर्षक))(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:seo\s*title|meta\s*title|एसईओ\s*(?:टाइटल|शीर्षक)|मेटा\s*(?:टाइटल|शीर्षक))(?:\s*\([^)]*\))?$/iu,
  },
  {
    key: 'seoDescription',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:meta\s*description|seo\s*description|meta\s*desc|मेटा\s*(?:विवरण|डिस्क्रिप्शन)|एसईओ\s*(?:विवरण|डिस्क्रिप्शन))(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:meta\s*description|seo\s*description|मेटा\s*(?:विवरण|डिस्क्रिप्शन)|एसईओ\s*(?:विवरण|डिस्क्रिप्शन))(?:\s*\([^)]*\))?$/iu,
  },
  {
    key: 'officialStatement',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:official\s*statement|administrative\s*statement|official\s*quote|प्रशासनिक\s*(?:पक्ष|बयान)|अधिकृत\s*पक्ष|आधिकारिक\s*(?:बयान|पक्ष))(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:official\s*statement|administrative\s*statement|प्रशासनिक\s*(?:पक्ष|बयान)|अधिकृत\s*पक्ष)$/iu,
  },
  {
    key: 'hashtags',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:hash\s*tags?|#?hashtags|हैश\s*टैग्स?|हैशटैग्स?)(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:hash\s*tags?|hashtags|हैश\s*टैग्स?|हैशटैग्स?)(?:\s*\([^)]*\))?$/iu,
  },
  {
    key: 'tags',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:news\s*tags|tags|keywords|समाचार\s*टैग्स?|टैग्स?|कीवर्ड्स?)(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:news\s*tags|tags|keywords|समाचार\s*टैग्स?|टैग्स?|कीवर्ड्स?)(?:\s*\([^)]*\))?$/iu,
  },
  {
    key: 'content',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:content\s*body|news\s*body|article\s*body|full\s*(?:story|article|content)|body|content|संपादित\s*खबर(?:\s*विवरण)?|समाचार\s*विवरण|खबर\s*विवरण|मुख्य\s*खबर|पूरी\s*खबर|विवरण)(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:content\s*body|news\s*body|article\s*body|body|content|संपादित\s*खबर(?:\s*विवरण)?|समाचार\s*विवरण|खबर\s*विवरण|पूरी\s*खबर)(?:\s*\([^)]*\))?$/iu,
  },
  {
    key: 'headline',
    regex: /^(?:[\p{Extended_Pictographic}\s#*•\-–—\d.]*)?(?:main\s*headline|headline|news\s*title|title|संपादित\s*मुख्य\s*शीर्षक|मुख्य\s*शीर्षक|शीर्षक|हेडलाइन)(?:\s*\([^)]*\))?\s*[:：\-–—]\s*(.*)$/iu,
    standaloneRegex: /^(?:main\s*headline|headline|मुख्य\s*शीर्षक|हेडलाइन)(?:\s*\([^)]*\))?$/iu,
  },
];

function matchLabelLine(line: string): { key: SectionKey; inlineValue: string } | null {
  const cleaned = line
    .trim()
    .replace(/^#{1,4}\s+/, '')
    .replace(/^\*\*|\*\*$/g, '')
    .replace(/\*\*/g, '')
    .replace(/^[\p{Extended_Pictographic}\s•\-–—\d.)]+/u, '')
    .trim();

  for (const { key, regex, standaloneRegex } of LABEL_PATTERNS) {
    const m = cleaned.match(regex);
    if (m) {
      return { key, inlineValue: (m[1] || '').trim() };
    }
    if (standaloneRegex && standaloneRegex.test(cleaned)) {
      return { key, inlineValue: '' };
    }
  }
  return null;
}

function isPureHashtagLine(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed || !trimmed.includes('#')) return null;
  // Ignore markdown headings like "## प्रमुख बिंदु"
  if (/^#{1,4}\s+[^#\s]/.test(trimmed)) return null;
  const words = trimmed
    .split(/[\s,|;]+/)
    .map((w) => w.replace(/[।.]+$/u, '').trim())
    .filter(Boolean);
  // IMPORTANT: Include \p{M} so Devanagari vowel signs / matras / virama stay intact!
  const hashWords = words.filter((w) => /^#[\p{L}\p{M}\p{N}_]+$/u.test(w));
  if (words.length > 0 && hashWords.length / words.length >= 0.6) {
    return hashWords;
  }
  return null;
}

function parseUnlabeledBlocks(rawText: string): {
  headline: string;
  subheadline: string;
  content: string;
  extractedHashtags: string[];
  extractedSeoTitle: string;
  extractedSeoDescription: string;
} {
  const nonEmptyBlocks = rawText
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const extractedHashtags: string[] = [];
  const processedBlocks: Array<{ text: string; isHashtagBlock: boolean }> = [];

  for (const block of nonEmptyBlocks) {
    if (block === '[[BNW_HASHTAG_BOUNDARY]]') {
      processedBlocks.push({ text: '', isHashtagBlock: true });
      continue;
    }
    const blockLines = block.split(/\r?\n/);
    const keptLines: string[] = [];
    let hadHashes = false;
    for (const bl of blockLines) {
      if (bl.trim() === '[[BNW_HASHTAG_BOUNDARY]]') {
        hadHashes = true;
        continue;
      }
      const pureHashes = isPureHashtagLine(bl);
      if (pureHashes) {
        hadHashes = true;
        extractedHashtags.push(...pureHashes);
      } else {
        keptLines.push(bl);
      }
    }
    const joined = keptLines.join('\n').trim();
    if (joined) {
      processedBlocks.push({ text: joined, isHashtagBlock: false });
      if (hadHashes) {
        processedBlocks.push({ text: '', isHashtagBlock: true });
      }
    } else if (hadHashes) {
      processedBlocks.push({ text: '', isHashtagBlock: true });
    }
  }

  let extractedSeoTitle = '';
  let extractedSeoDescription = '';

  // Detect unlabeled trailing SEO Title & Meta Description appearing right after trailing #hashtags
  let lastHashIdx = -1;
  for (let i = processedBlocks.length - 1; i >= 0; i--) {
    if (processedBlocks[i].isHashtagBlock) {
      lastHashIdx = i;
      break;
    }
  }

  let activeBlocks = processedBlocks.filter((b) => !b.isHashtagBlock).map((b) => b.text);
  if (lastHashIdx > 0) {
    const beforeBlocks = processedBlocks.slice(0, lastHashIdx).filter((b) => !b.isHashtagBlock).map((b) => b.text);
    const afterBlocks = processedBlocks.slice(lastHashIdx + 1).filter((b) => !b.isHashtagBlock).map((b) => b.text);
    if (beforeBlocks.length >= 2 && afterBlocks.length >= 1 && afterBlocks.length <= 2) {
      const allShortSingleParas = afterBlocks.every((b) => b.length <= 450 && !b.includes('\n\n'));
      if (allShortSingleParas) {
        if (afterBlocks.length === 2) {
          extractedSeoTitle = cleanFieldText(afterBlocks[0].replace(/^#{1,4}\s+/, ''));
          extractedSeoDescription = cleanFieldText(afterBlocks[1].replace(/^#{1,4}\s+/, ''));
        } else {
          const single = cleanFieldText(afterBlocks[0].replace(/^#{1,4}\s+/, ''));
          const singleLines = single.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          if (singleLines.length === 2) {
            extractedSeoTitle = cleanFieldText(singleLines[0].replace(/^#{1,4}\s+/, ''));
            extractedSeoDescription = cleanFieldText(singleLines[1].replace(/^#{1,4}\s+/, ''));
          } else if (single.length <= 125) {
            extractedSeoTitle = single;
          } else {
            extractedSeoDescription = single;
          }
        }
        activeBlocks = beforeBlocks;
      }
    }
  }

  const bodyBlocks = activeBlocks;
  let headline = '';
  let subheadline = '';
  const remainingBody: string[] = [];

  if (bodyBlocks.length >= 1) {
    const first = bodyBlocks[0]
      .replace(/^#{1,3}\s+/, '')
      .replace(/^[A-Za-z0-9\s\-]{5,60}:\s*(?=[\u0900-\u097F])/u, '')
      .trim();
    const firstLines = first.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    headline = cleanFieldText(firstLines[0] || '');

    if (firstLines.length >= 2 && firstLines[1].length <= 260) {
      subheadline = cleanFieldText(firstLines[1].replace(/^#{1,4}\s+/, ''));
      if (firstLines.length > 2) {
        remainingBody.push(firstLines.slice(2).join('\n'));
      }
      remainingBody.push(...bodyBlocks.slice(1));
    } else if (bodyBlocks.length >= 3 && bodyBlocks[1].length <= 260 && !bodyBlocks[1].startsWith('## ')) {
      subheadline = cleanFieldText(bodyBlocks[1].replace(/^#{1,4}\s+/, ''));
      remainingBody.push(...bodyBlocks.slice(2));
    } else if (bodyBlocks.length === 2 && bodyBlocks[1].length <= 260 && !bodyBlocks[1].startsWith('## ')) {
      subheadline = cleanFieldText(bodyBlocks[1].replace(/^#{1,4}\s+/, ''));
    } else {
      remainingBody.push(...bodyBlocks.slice(1));
    }
  }

  const content = remainingBody.join('\n\n').trim() || (bodyBlocks.length > 1 ? bodyBlocks.slice(1).join('\n\n').trim() : '');
  if (!subheadline && content) {
    const contentWithoutDateline = content
      .replace(/\[INLINE_IMAGE:[^\]]+\]/g, ' ')
      .replace(/[#>*_`]/g, ' ')
      .replace(/^\s*[\u0900-\u097F\s/()-]{2,45}\([^)]+\)\s*[।.]?\s*/u, '')
      .trim();
    subheadline = contentWithoutDateline.split(/[।?!]\s+/)[0]?.slice(0, 165).trim() || '';
  }

  return {
    headline,
    subheadline,
    content,
    extractedHashtags,
    extractedSeoTitle,
    extractedSeoDescription,
  };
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

  // 2. Unified Hybrid Parser (Handles full-labeled, semi-labeled ChatGPT pastes where SEO/Meta/Tags have labels at bottom, AND unlabeled natural scripts)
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

  const unlabeledPrefixLines: string[] = [];
  const standaloneHashtags: string[] = [];
  let activeSection: SectionKey | null = null;
  let matchedLabelsCount = 0;

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (/^[-_*]{3,}$/.test(trimmedLine)) {
      // Horizontal rule separates sections — stop trailing single-line label spillover
      if (activeSection && activeSection !== 'content') {
        activeSection = null;
      }
      continue;
    }

    const labelHit = matchLabelLine(line);
    if (labelHit) {
      matchedLabelsCount++;
      activeSection = labelHit.key;
      if (labelHit.inlineValue) {
        buckets[activeSection].push(labelHit.inlineValue);
      }
      continue;
    }

    const pureHashes = isPureHashtagLine(line);
    if (pureHashes) {
      standaloneHashtags.push(...pureHashes);
      if (!activeSection) {
        unlabeledPrefixLines.push('', '[[BNW_HASHTAG_BOUNDARY]]', '');
      }
      // Do not keep pure hashtag lines inside content / seoDescription
      continue;
    }

    if (activeSection) {
      // Single-line metadata labels (seoTitle, seoDescription, tags, hashtags) normally stay within 1-2 non-empty lines;
      // if a blank line separates them from remaining unlabeled text, stop absorbing unrelated lines.
      if (
        (activeSection === 'seoTitle' || activeSection === 'seoDescription' || activeSection === 'tags' || activeSection === 'hashtags') &&
        trimmedLine === '' &&
        buckets[activeSection].length > 0
      ) {
        activeSection = null;
      } else {
        buckets[activeSection].push(line);
      }
    } else {
      unlabeledPrefixLines.push(line);
    }
  }

  const fallbackParsed =
    unlabeledPrefixLines.some((l) => l.trim().length > 0)
      ? parseUnlabeledBlocks(unlabeledPrefixLines.join('\n'))
      : matchedLabelsCount === 0
      ? parseUnlabeledBlocks(raw)
      : {
          headline: '',
          subheadline: '',
          content: '',
          extractedHashtags: [],
          extractedSeoTitle: '',
          extractedSeoDescription: '',
        };

  const labeledContentRaw = buckets.content.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const officialStatement = cleanFieldText(buckets.officialStatement.join(' '));
  let inlineTrailingHashes: string[] = [];
  let inlineTrailingSeoTitle = '';
  let inlineTrailingSeoDesc = '';
  let labeledContent = labeledContentRaw;

  // Defensively strip any unlabeled hashtag block + trailing SEO Title / Meta Description inside labeled Content Body
  if (labeledContentRaw && labeledContentRaw.includes('#')) {
    const cLines = labeledContentRaw.split(/\r?\n/);
    let hashStart = -1;
    let hashEnd = -1;
    for (let i = cLines.length - 1; i >= 0; i--) {
      const pure = isPureHashtagLine(cLines[i]);
      if (pure) {
        inlineTrailingHashes = [...pure, ...inlineTrailingHashes];
        if (hashEnd === -1) hashEnd = i;
        hashStart = i;
      } else if (hashEnd !== -1 && cLines[i].trim() !== '') {
        break;
      }
    }
    if (hashStart > 0 && hashEnd >= hashStart) {
      const beforeText = cLines.slice(0, hashStart).join('\n').trim();
      const afterBlocks = cLines
        .slice(hashEnd + 1)
        .join('\n')
        .split(/\n{2,}/)
        .map((b) => b.trim())
        .filter(Boolean);
      if (afterBlocks.length >= 1 && afterBlocks.length <= 2 && afterBlocks.every((b) => b.length <= 450)) {
        if (afterBlocks.length === 2) {
          inlineTrailingSeoTitle = cleanFieldText(afterBlocks[0]);
          inlineTrailingSeoDesc = cleanFieldText(afterBlocks[1]);
        } else if (afterBlocks[0].length <= 125) {
          inlineTrailingSeoTitle = cleanFieldText(afterBlocks[0]);
        } else {
          inlineTrailingSeoDesc = cleanFieldText(afterBlocks[0]);
        }
        labeledContent = beforeText;
      } else {
        labeledContent = [beforeText, cLines.slice(hashEnd + 1).join('\n').trim()].filter(Boolean).join('\n\n');
      }
    }
  }

  const headline = cleanFieldText(buckets.headline.join(' ')) || fallbackParsed.headline;
  const subheadline = cleanFieldText(buckets.subheadline.join(' ')) || fallbackParsed.subheadline;
  const content = labeledContent || fallbackParsed.content || (!matchedLabelsCount ? raw : '');
  const tags = normalizeTagList(buckets.tags.join(', '));
  const hashtags = normalizeHashtagList([
    ...buckets.hashtags,
    ...standaloneHashtags,
    ...inlineTrailingHashes,
    ...fallbackParsed.extractedHashtags,
  ]);
  const seoTitle = cleanFieldText(buckets.seoTitle.join(' ')) || inlineTrailingSeoTitle || fallbackParsed.extractedSeoTitle;
  const seoDescription = cleanFieldText(buckets.seoDescription.join(' ')) || inlineTrailingSeoDesc || fallbackParsed.extractedSeoDescription;

  return deriveSeoAndTagsIfMissing({
    headline,
    subheadline,
    content,
    officialStatement,
    tags,
    hashtags,
    seoTitle,
    seoDescription,
  });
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

उत्तर ठीक इसी फॉर्मेट में दें (सभी लेबल अनिवार्य रूप से शामिल करें और हैशटैग/SEO को Content Body के अंदर न लिखें):

Headline: (प्रभावशाली हिंदी मुख्य शीर्षक, अंत में पूर्ण विराम न लगाएं)
Subheadline: (1-2 पंक्ति का स्पष्ट उप-शीर्षक / सारांश)
Content Body:
(5W1H लीड पैराग्राफ और विस्तृत समाचार पैराग्राफ; आवश्यकतानुसार ## उप-शीर्षक उपयोग करें। यहाँ कोई हैशटैग, SEO टाइटल या मेटा विवरण न डालें।)
Official Statement: (यदि खबर में किसी अधिकारी/प्रशासन/प्रत्यक्षदर्शी का बयान हो तो लिखें, अन्यथा खाली छोड़ें)
Tags: (कॉमा से अलग 6-10 सटीक हिंदी/अंग्रेज़ी टैग्स, बिना # चिह्न के — उदा. जबलपुर न्यूज़, फ्लाईओवर परियोजना, मध्य प्रदेश, PWD)
Hashtags: (स्पेस से अलग संबंधित हैशटैग्स # के साथ — उदा. #जबलपुरन्यूज़ #MadhyaPradesh #MPNews #BreakingNewsWala)
SEO Title: (गूगल सर्च के लिए 55-65 अक्षर का सटीक SEO टाइटल)
Meta Description: (गूगल सर्च व सोशल शेयरिंग के लिए 120-155 अक्षर का स्पष्ट मेटा विवरण)

--- मूल खबर स्क्रिप्ट ---
राज्य/जिला: ${article.stateName || 'मध्य प्रदेश'}${article.districtName ? ` • ${article.districtName}` : ''}
श्रेणी: ${article.categoryName || 'मध्य प्रदेश'}
शीर्षक: ${article.title || ''}
उप-शीर्षक: ${article.subheadline || ''}
विवरण:
${cleanBody}`;
}
