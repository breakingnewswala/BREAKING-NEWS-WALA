/**
 * Verification Suite: CSS/Boilerplate Stripping, Competitor-Free BNW Paraphrasing,
 * Exclusive & Insufficient-Info Signals, Article-Scoped Photo Alignment, and
 * Primary State + Secondary District ("NONE") Auto-Queue Workflow.
 */

import test from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { SafeXmlParser } from '../src/server/integrations/xmlParser.js';
import {
  rewriteExtractedNewsItem,
  evaluateEditorialSignals,
  stripCompetitorAndNoise,
} from '../src/server/ai/editorialRewriterAgent.js';
import { RssManager } from '../src/server/integrations/rssManager.js';
import { LocalJsonAdapter } from '../src/server/persistence/adapter.js';
import { handleApiRequest, setApiEngineAdapter, signToken } from '../src/server/apiEngine.js';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.NODE_ENV = 'test';

function createHttpHarness() {
  let server;
  let baseUrl;
  return {
    async start(customHandler) {
      server = http.createServer(async (req, res) => {
        if (customHandler) {
          return customHandler(req, res);
        }
        try {
          await handleApiRequest(req, res);
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, error: err.message }));
        }
      });
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      return baseUrl;
    },
    async stop() {
      if (server) {
        server.closeAllConnections?.();
        await new Promise((resolve) => server.close(resolve));
      }
    },
    async request(method, path, body = null, headers = {}) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = { raw: text };
      }
      return { status: res.status, body: json };
    },
  };
}

test('1. SafeXmlParser strips embedded CSS (.MyAccount, .preferredSources, @media) and nav/cookie chrome', () => {
  const pollutedHtml = `
    <html>
      <head>
        <style>
          .MyAccount_myAccount__K2qj .MyAccount_form__kL2Ik input[type=date]::-webkit-calendar-picker-indicator { background: rgba(0,0,0,0); }
          @media (max-width: 480px) { .mainArticle .preferredSources a { gap: 6px; padding: 8px; } }
        </style>
        <script>window.__NEXT_DATA__ = { secret: 1 };</script>
      </head>
      <body>
        <header>JAGRAN.COM ONLYMYHEALTH JAGRAN TV होम ताजा खबरें राज्य MP News In Hindi को पसंदीदा स्रोत बनाएं</header>
        <article>
          <h1>DAVV की टीम नेशनल टूर्नामेंट से बाहर, खिलाड़ी पर AI से फर्जी मार्कशीट बनाने का आरोप</h1>
          <figure>
            <img src="https://img.example.com/davv-main.jpg" alt="DAVV Campus" />
          </figure>
          <p>लोकेश सोलंकी, नईदुनिया, इंदौर। देवी अहिल्या यूनिवर्सिटी की फुटबॉल टीम में खेला फर्जी खिलाड़ी एआइ से मार्कशीट बना टीम में ली थी जगह, अब कॉलेजों पर जिम्मेदारी डाली जा रही है।</p>
          <p>राष्ट्रीय स्तर पर हुए यूनिवर्सिटी खेल से यूनिवर्सिटी की टीम को बाहर कर दिया गया है।</p>
          <h2>कोच भी नहीं थे साथ</h2>
          <p>मामले में शोर मचने के बाद सामने आया है कि कानपुर में राष्ट्रीय स्पर्धा खेलने गई टीम के साथ कोच भी नहीं पहुंचे। नईदुनिया प्रतिनिधि, ग्वालियर की तर्ज पर रिपोर्ट भेजी गई।</p>
          <blockquote>प्रकरण की जानकारी मिली है। इस मामले में विस्तृत रिपोर्ट मांगी जा रही है। कार्रवाई भी होगी। - प्रज्ज्वल खरे, कुलसचिव देवी अहिल्या विवि।</blockquote>
        </article>
        <aside class="sidebar">
          <img src="https://img.example.com/sidebar-promo-ad.jpg" alt="Ad Banner" />
          <p>Start Forex trading. Get a 100% Welcome Bonus</p>
        </aside>
        <footer>This website uses cookie or similar technologies to enhance your browsing experience. Privacy Policy OK</footer>
      </body>
    </html>
  `;

  const plain = SafeXmlParser.htmlToPlainText(pollutedHtml);
  const articleBody = SafeXmlParser.extractCleanArticleBodyFromHtml(pollutedHtml);
  const scopedImages = RssManager.extractHtmlImages(pollutedHtml, 'https://example.com/article', { scopeToArticle: true });

  assert(!plain.includes('MyAccount_'), 'Plain text must not contain CSS classes');
  assert(!plain.includes('preferredSources'), 'Plain text must not contain .preferredSources CSS');
  assert(!plain.includes('@media'), 'Plain text must not contain @media rules');
  assert(!plain.includes('__NEXT_DATA__'), 'Plain text must not contain script contents');
  assert(!plain.includes('Privacy Policy'), 'Plain text must strip cookie consent banner');

  assert(!articleBody.includes('MyAccount_'), 'Article body must not contain CSS');
  assert(articleBody.includes('देवी अहिल्या यूनिवर्सिटी'), 'Article body must preserve actual news facts');
  assert(articleBody.includes('## कोच भी नहीं थे साथ'), 'Subheading H2 should be preserved cleanly');
  assert(articleBody.includes('> प्रकरण की जानकारी मिली है'), 'Blockquote should be formatted cleanly');

  assert(scopedImages.includes('https://img.example.com/davv-main.jpg'), 'Scoped extraction must keep article image');
  assert(!scopedImages.includes('https://img.example.com/sidebar-promo-ad.jpg'), 'Scoped extraction must skip sidebar ad photo');
});

test('2. EditorialRewriter strips competitor names, rewrites copy cleanly, and preserves factual places', async () => {
  const dirtyBody = `
    .mainArticle .preferredSources a { gap: 6px; padding: 8px; }
    लोकेश सोलंकी, नईदुनिया, इंदौर। देवी अहिल्या यूनिवर्सिटी (DAVV) की फुटबॉल टीम में एक बाहरी युवक के AI से फर्जी मार्कशीट बनाकर खेलने का बड़ा खुलासा हुआ है।
    कानपुर में हुई राष्ट्रीय विश्वविद्यालय स्पर्धा से टीम को बाहर कर दिया गया है और विवाद के बाद मैदान पर मारपीट भी हुई।
    नईदुनिया प्रतिनिधि, ग्वालियर के अनुसार इस प्रकरण में प्राचार्य से भी जवाब तलब किया गया है।
    देवी अहिल्या विवि के कुलसचिव प्रज्ज्वल खरे ने कहा कि फर्जी मार्कशीट से खिलाड़ी भेजने पर संबंधित कॉलेज की जिम्मेदारी तय की जाएगी और सख्त कार्रवाई होगी।
  `;

  const rewritten = await rewriteExtractedNewsItem(
    {
      originalTitle: 'DAVV की टीम नेशनल टूर्नामेंट से बाहर: खिलाड़ी पर AI से फर्जी मार्कशीट बनाने का आरोप',
      originalSummary: 'नईदुनिया, इंदौर। देवी अहिल्या विवि खेल स्पर्धा में बड़ा फर्जीवाड़ा सामने आया है।',
      originalContent: dirtyBody,
      sourceName: 'MP News in Hindi (मध्य प्रदेश समाचार) - Nai Dunia',
      mediaUrls: [
        'https://img.example.com/davv-hero.jpg',
        'https://img.example.com/davv-second.jpg',
      ],
    },
    {
      stateName: 'मध्य प्रदेश',
      districtId: 'NONE',
      districtName: 'NONE',
      categoryName: 'मध्य प्रदेश',
    }
  );

  // Zero CSS / zero competitor channel signatures
  const combined = `${rewritten.title}\n${rewritten.subheadline}\n${rewritten.content}\n${rewritten.imageCaption}\n${rewritten.imageCredit}`;
  assert(!/preferredSources|\.mainArticle|MyAccount_|\{.*\}/i.test(combined), 'Must contain zero CSS syntax');
  assert(!/नईदुनिया|Nai Dunia|MP News in Hindi|Jagran|दैनिक भास्कर|लोकेश सोलंकी/i.test(combined), 'Must strip all competitor channel/reporter branding');

  // Clean BNW attribution & rewritten copy
  assert.strictEqual(rewritten.isParaphrased, true);
  assert.strictEqual(rewritten.sourceName, 'बीएनडब्ल्यू न्यूज़ डेस्क');
  assert.strictEqual(rewritten.imageCredit, 'बीएनडब्ल्यू न्यूज़ डेस्क');
  assert.strictEqual(rewritten.districtId, null, 'NONE secondary district should map to null districtId');
  assert.strictEqual(rewritten.districtName, '', 'NONE secondary district should leave districtName empty');
  assert.strictEqual(rewritten.stateName, 'मध्य प्रदेश');

  // Factual city preserved cleanly inside report
  assert(rewritten.content.includes('इंदौर') || rewritten.content.includes('ग्वालियर'), 'Factual cities must stay preserved');
  assert(rewritten.featuredImage === 'https://img.example.com/davv-hero.jpg');
  assert(rewritten.galleryImages.length === 1);
  assert(rewritten.content.includes('[INLINE_IMAGE:https://img.example.com/davv-second.jpg'), 'Secondary photo should align inline inside long copy');
});

test('3. evaluateEditorialSignals detects Exclusive scoops and Insufficient/Dummy articles', () => {
  const excl = evaluateEditorialSignals({
    headline: 'Exclusive खुलासा: सिंहस्थ निर्माण टेंडर में स्टिंग के दौरान करोड़ों की हेराफेरी बेनकाब',
    content: 'गोपनीय दस्तावेज़ और विशेष पड़ताल में बड़ा खुलासा हुआ है। जांच एजेंसी ने फाइलें जब्त कर ली हैं और मुख्य अभियंता से पूछताछ जारी है।'.repeat(3),
  });
  assert.strictEqual(excl.isExclusive, true);
  assert(/विशेष\s*(जांच|ध्यान|रिपोर्ट)/.test(excl.exclusiveNote), 'Exclusive note should warn editor to cross-check');

  const thin = evaluateEditorialSignals({
    headline: 'MP News in Hindi: Latest Updates',
    content: 'Coming soon. अधिक जानकारी के लिए पढ़ें।',
  });
  assert.strictEqual(thin.isInsufficientInfo, true);
  assert(thin.insufficientInfoReason.includes('अपर्याप्त जानकारी'), 'Thin article should be flagged with अपर्याप्त जानकारी');

  // Also test stripCompetitorAndNoise keeps clean place names
  const stripped = stripCompetitorAndNoise('नईदुनिया प्रतिनिधि, ग्वालियर: अस्पताल में नई सुविधा शुरू हुई।');
  assert(!stripped.text.includes('नईदुनिया'), 'Competitor title removed');
  assert(stripped.text.includes('ग्वालियर') || stripped.detectedPlace === 'ग्वालियर', 'City name ग्वालियर preserved');
});

test('4. API E2E: State-Only Source (district=NONE) + Auto-Review-Queue Sync + Clean Publish without Bhopal fallback', async () => {
  // Temporarily test rssManager + apiEngine persistence flow on state-only NONE district
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bnw-editorial-test-'));
  const tempDbPath = path.join(tempDir, 'db.json');
  const adapter = new LocalJsonAdapter(tempDbPath);
  await adapter.init();
  setApiEngineAdapter(adapter);

  const harness = createHttpHarness();
  await harness.start();
  const adminToken = signToken({
    id: 'usr-admin-test',
    email: 'admin@breakingnewswala.com',
    fullName: 'Test Master Admin',
    roles: ['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'REPORTER'],
  });
  const authHeaders = { Authorization: `Bearer ${adminToken}` };

  try {
    // 1. Create Draft with State=मध्य प्रदेश & District=NONE to verify adapter doesn't force dist-bhopal
    const createRes = await harness.request(
      'POST',
      '/api/v1/articles/drafts',
      {
        title: 'मध्य प्रदेश कैबिनेट बैठक में 5 प्रमुख सिंचाई योजनाओं को मिली मंजूरी',
        content: 'भोपाल मंत्रालय में आयोजित राज्य कैबिनेट की बैठक में प्रदेश के कई अंचलों के लिए 5 सिंचाई परियोजनाओं को स्वीकृति दी गई है।'.repeat(2),
        stateName: 'मध्य प्रदेश',
        districtId: 'NONE',
        districtName: 'NONE',
        categoryId: 'cat-mp',
        isExclusive: true,
        exclusiveNote: 'एक्सक्लूसिव नीतिगत जानकारी — विशेष क्रॉस-चेक करें।',
        isParaphrased: true,
      },
      authHeaders
    );

    assert([200, 201].includes(createRes.status), `Expected 200/201 creating draft, got ${createRes.status}`);
    const createdArt = createRes.body?.data?.article || createRes.body?.data || createRes.body?.article;
    assert(createdArt && createdArt.id, 'Created article must be returned');
    assert.strictEqual(createdArt.districtId, null, 'State-only NONE district must store null, NEVER dist-bhopal');
    assert.strictEqual(createdArt.districtName, '', 'State-only NONE district must store empty districtName, NEVER भोपाल');
    assert.strictEqual(createdArt.stateName, 'मध्य प्रदेश');
    assert.strictEqual(createdArt.isExclusive, true);

    // 2. Submit to PENDING_REVIEW then Approve & Publish via editorial review endpoint preserving State-Only (NONE)
    await harness.request('POST', `/api/v1/articles/${createdArt.id}/submit`, {}, authHeaders);
    const pubRes = await harness.request(
      'POST',
      `/api/v1/articles/${createdArt.id}/review`,
      {
        action: 'approve',
        stateName: 'मध्य प्रदेश',
        districtId: 'NONE',
        districtName: '',
        editedContent: createdArt.content,
      },
      authHeaders
    );
    assert.strictEqual(pubRes.status, 200);
    const published = pubRes.body?.data?.article || pubRes.body?.data || pubRes.body?.article;
    assert.strictEqual(published.status, 'PUBLISHED');
    assert.strictEqual(published.districtId, null, 'Published state-only article must preserve null districtId');
    assert.strictEqual(published.stateName, 'मध्य प्रदेश');

    // Verify public HTML metadata parser cleans CSS too
    const parsedMeta = RssManager.extractHtmlMetadataAndArticles(
      `<html><head><title>MP News</title><style>.preferredSources{display:flex}</style></head><body><p>जबलपुर में नया फ्लाईओवर शुरू।</p></body></html>`,
      'https://example.com/test'
    );
    const metaText = parsedMeta.articles.map((a) => `${a.title} ${a.summary} ${a.content}`).join(' ');
    assert(!metaText.includes('preferredSources'));
  } finally {
    await harness.stop();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
