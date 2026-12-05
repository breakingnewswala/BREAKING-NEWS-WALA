/**
 * Comprehensive Verification Suite:
 * 1. Google Login as Master Login (Zero "मास्टर लॉगिन / Preview" buttons)
 * 2. Gemini AI 2.5 Activation & .env Loader
 * 3. Clean News Extraction (Drops "यह भी पढ़ें", ads, promos, double-dandas; keeps real facts & photos)
 * 4. Quick Web Link Import (RSS Management + New Story Desk Auto-Fill) without saving to RSS Sources
 * 5. Home Screen (MP 55 Districts Left Rail + Mixed Newspaper Layout) & Article Detail Markdown Renderer Audit
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SafeXmlParser } from '../src/server/integrations/xmlParser.js';
import { RssManager } from '../src/server/integrations/rssManager.js';
import { rewriteExtractedNewsItem } from '../src/server/ai/editorialRewriterAgent.js';
import { AI_MODELS, ProviderPoolManager } from '../src/server/ai/providerPool.js';
import { handleApiRequest, setApiEngineAdapter, signToken } from '../src/server/apiEngine.js';
import { setupIsolatedTestPersistence } from './testIsolationHelper.js';

process.env.NODE_ENV = 'test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function createHarness() {
  let server;
  let baseUrl;
  return {
    async start() {
      server = http.createServer(async (req, res) => {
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
    async request(method, reqPath, body = null, headers = {}) {
      const res = await fetch(`${baseUrl}${reqPath}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...headers },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      return { status: res.status, body: JSON.parse(text) };
    },
  };
}

test('1. Auth UI Audit: Master Login Preview buttons removed; Google Login unified', () => {
  const masthead = fs.readFileSync(path.join(ROOT_DIR, 'src/components/BnwMasthead.tsx'), 'utf8');
  const profile = fs.readFileSync(path.join(ROOT_DIR, 'src/screens/ProfileScreen.tsx'), 'utf8');
  const drawer = fs.readFileSync(path.join(ROOT_DIR, 'src/components/NavDrawer.tsx'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');

  assert.equal(masthead.includes('मास्टर लॉगिन'), false, 'BnwMasthead must not show मास्टर लॉगिन button');
  assert.equal(masthead.includes('Google लॉगिन'), false, 'BnwMasthead must not clutter top bar with Google लॉगिन button');
  assert.equal(masthead.includes('onQuickMasterLogin'), false, 'BnwMasthead must not reference onQuickMasterLogin');
  assert.ok(masthead.includes('hidden lg:flex'), 'Preserve desktop profile responsive class');

  assert.equal(profile.includes('मास्टर एडमिन लॉगिन (Preview)'), false, 'ProfileScreen must remove Preview Master Login button');
  assert.equal(profile.includes('handlePreviewMasterLogin'), false, 'ProfileScreen must remove handlePreviewMasterLogin');
  assert.ok(profile.includes('Google से लॉगिन करें') && profile.includes('handleGoogleSignIn'), 'ProfileScreen must show Google Sign-In');

  assert.equal(drawer.includes('onQuickMasterLogin'), false, 'NavDrawer must not contain onQuickMasterLogin');
  assert.equal(app.includes("apiClient.auth.login('master_admin')"), false, 'App must not trigger preview master_admin shortcut login');
});

test('2. Gemini AI Activation: Current Gemini 2.5 models, .env loader, and ProviderPool config', () => {
  assert.equal(AI_MODELS.GEMINI_FLASH, 'gemini-2.5-flash');
  assert.equal(AI_MODELS.GEMINI_PRO, 'gemini-2.5-pro');

  const pool = new ProviderPoolManager({ geminiKey: 'AIzaSyTestRealLengthKey1234567890' });
  const statuses = pool.getProvidersStatus();
  const gem = statuses.find((p) => p.id === 'gemini');
  assert.ok(gem && gem.configured && gem.status === 'active', 'Gemini provider must activate when key is provided');

  const serverSrc = fs.readFileSync(path.join(ROOT_DIR, 'server.js'), 'utf8');
  const apiEngineSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/server/apiEngine.js'), 'utf8');
  assert.ok(serverSrc.includes("envLoader.js"), 'server.js must load .env on startup');
  assert.ok(apiEngineSrc.includes("envLoader.js"), 'apiEngine.js must load .env on startup');
});

test('3. Clean News Extraction: Drops "यह भी पढ़ें", promo widgets, double-dandas, and keeps real Bhopal article + photo', async () => {
  const sampleHtml = `
    <html>
      <head>
        <meta property="og:image" content="https://img.naidunia.com/naidunia/ndnimg/03122026/03_12_2026-child_marriage_stopped__m.webp" />
        <meta property="og:description" content="भोपाल के बागसेवनिया थाना क्षेत्र में साढ़े 17 साल की नाबालिग का बाल विवाह कराने के मामले में पुलिस ने पति, मां और चाचा के खिलाफ प्रकरण दर्ज किया है।" />
      </head>
      <body>
        <header>नईदुनिया ई-पेपर वीडियो</header>
        <article>
          <h1>भोपाल: 3 महीने पहले कराई थी नाबालिग की शादी, पति पर दुष्कर्म का केस</h1>
          <figure><img src="https://img.naidunia.com/naidunia/ndnimg/03122026/03_12_2026-child_marriage_stopped__m.webp" alt="बाल विवाह बहिष्कार" /></figure>
          <p>भोपाल।। बागसेवनिया थाना क्षेत्र में साढ़े 17 साल की नाबालिग की शादी कराने के मामले में पुलिस ने तीन महीने बाद पति, मां और चाचा के खिलाफ केस दर्ज किया है। नाबालिग की शादी स्वजनों ने कराई थी। ,</p>
          <p>शादी के बाद से वह ससुराल में बंधनों के बीच रह रही थी।</p>
          <h2>परेशान होकर थाने में शिकायत</h2>
          <p>इस दौरान पति ने उसके साथ कई बार दुष्कर्म किया। परेशान होकर मंगलवार को उसने ससुराल पक्ष की नजरों से बचकर चाइल्ड हेल्पलाइन पर शिकायत कर दी। इसके बाद पुलिस और महिला एवं बाल विकास विभाग की टीम मौके पर पहुंची और नाबालिग को सुरक्षित बाहर निकाला।</p>
          <p>यह भी पढ़ें- भोपाल: 14 साल की नाबालिग को घर ले जाकर छेड़छाड़; शोर मचाकर भागी, पड़ोसी गिरफ्तार</p>
          <p>आज का ताजा मंडी भाव, गेहूं और सोयाबीन के रेट देखें</p>
          <h2>पति, मां और चाचा पर केस</h2>
          <p>पुलिस ने नाबालिग को बाल कल्याण समिति के सामने पेश किया। समिति ने उसे गौरवी संस्था में रखने के निर्देश दिए। इसके बाद बागसेवनिया पुलिस ने बुधवार रात पति के खिलाफ दुष्कर्म, पॉक्सो और बाल विवाह अधिनियम के तहत मामला दर्ज किया।</p>
          <p>वहीं नाबालिग की शादी कराने वाली मां और चाचा को भी बाल विवाह अधिनियम के तहत आरोपित बनाया गया है। आरोपितों को पुलिस ने हिरासत में लिया है।</p>
        </article>
        <aside>
          <img src="https://img.naidunia.com/ads/sidebar-ad.jpg" alt="Ad" />
          <p>खबरें और भी</p>
        </aside>
      </body>
    </html>
  `;

  const cleanBody = SafeXmlParser.extractCleanArticleBodyFromHtml(sampleHtml);
  const scopedImages = RssManager.extractHtmlImages(sampleHtml, 'https://www.naidunia.com/madhya-pradesh/bhopal-123.html', {
    scopeToArticle: true,
    allowBrandFallback: false,
  });

  assert.equal(cleanBody.includes('यह भी पढ़ें'), false, 'Must drop "यह भी पढ़ें" related link');
  assert.equal(cleanBody.includes('मंडी भाव'), false, 'Must drop unrelated mandi promo');
  assert.equal(cleanBody.includes('भोपाल।।'), false, 'Must clean double-danda dateline');
  assert.ok(cleanBody.includes('बागसेवनिया थाना क्षेत्र'), 'Must keep actual news content');
  assert.ok(cleanBody.includes('पॉक्सो और बाल विवाह अधिनियम'), 'Must keep full ending paragraphs');
  assert.ok(scopedImages.includes('https://img.naidunia.com/naidunia/ndnimg/03122026/03_12_2026-child_marriage_stopped__m.webp'));
  assert.equal(scopedImages.includes('https://img.naidunia.com/ads/sidebar-ad.jpg'), false, 'Must drop sidebar ad photo');

  const rewritten = await rewriteExtractedNewsItem(
    {
      title: 'भोपाल: 3 महीने पहले कराई थी नाबालिग की शादी, पति पर दुष्कर्म का केस',
      content: cleanBody,
      mediaUrls: scopedImages,
    },
    { stateName: 'मध्य प्रदेश', districtName: 'भोपाल', useAi: false }
  );

  assert.equal(rewritten.content.includes('## घटनाक्रम व जांच का पूरा ब्यौरा'), false, 'Must not inject artificial mid-sentence heading');
  assert.equal(rewritten.content.includes('यह भी पढ़ें'), false);
  assert.ok(rewritten.content.includes('गौरवी संस्था'));
  assert.ok(rewritten.featuredImage.includes('child_marriage_stopped'));
});

test('4. API E2E: /api/v1/rss/quick-extract blocks SSRF & extracts/queues without saving RSS source', async (t) => {
  const isolation = setupIsolatedTestPersistence({ prefix: 'quick_extract_' });
  setApiEngineAdapter(isolation.adapter);
  const harness = createHarness();
  await harness.start();

  t.after(async () => {
    await harness.stop();
    isolation.cleanup();
  });

  const adminToken = signToken({
    id: 'usr-master-test',
    identifier: 'riturajtomarorchha@gmail.com',
    roles: ['MASTER_ADMIN', 'ADMIN', 'EDITOR'],
  });
  const authHeaders = { Authorization: `Bearer ${adminToken}` };

  // 4a. SSRF block check
  const ssrfRes = await harness.request(
    'POST',
    '/api/v1/rss/quick-extract',
    { url: 'http://127.0.0.1:8080/secret' },
    authHeaders
  );
  assert.equal(ssrfRes.status, 400);
  assert.equal(ssrfRes.body.error.code, 'ERR_SSRF_BLOCKED');

  // 4b. Mock external article webpage via global.fetch interception for deterministic E2E test
  const originalFetch = global.fetch;
  global.fetch = async (url, init) => {
    if (String(url).startsWith('https://news.example.com/mp/bhopal-story')) {
      return new Response(
        `<html>
          <head>
            <meta property="og:image" content="https://cdn.example.com/news/photo1.jpg" />
            <meta property="og:description" content="भोपाल में प्रशासनिक समीक्षा बैठक में बड़े फैसले लिए गए।" />
          </head>
          <body>
            <article>
              <h1>भोपाल में जल संरक्षण व पेयजल आपूर्ति पर विशेष समीक्षा बैठक संपन्न</h1>
              <img src="https://cdn.example.com/news/photo1.jpg" />
              <img src="https://cdn.example.com/news/photo2.jpg" />
              <p>भोपाल। संभागायुक्त कार्यालय में गुरुवार को ग्रीष्मकालीन पेयजल व्यवस्था की विस्तृत समीक्षा की गई।</p>
              <p>बैठक में सभी 55 जिलों के जल संसाधन अधिकारियों को निर्देशित किया गया कि ग्रामीण क्षेत्रों में हैंडपंप संधारण तत्काल पूर्ण करें।</p>
              <p>यह भी पढ़ें- इंदौर में नई सड़क परियोजना शुरू</p>
            </article>
          </body>
        </html>`,
        { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }
      );
    }
    return originalFetch(url, init);
  };

  try {
    const beforeSources = await harness.request('GET', '/api/v1/rss/sources', null, authHeaders);
    const initialCount = (beforeSources.body.data || []).length;

    // Auto-fill mode (sendToReviewQueue: false)
    const autoFillRes = await harness.request(
      'POST',
      '/api/v1/rss/quick-extract',
      {
        url: 'https://news.example.com/mp/bhopal-story',
        stateName: 'मध्य प्रदेश',
        district: 'भोपाल',
        sendToReviewQueue: false,
      },
      authHeaders
    );
    assert.equal(autoFillRes.status, 200);
    assert.equal(autoFillRes.body.data.savedToRssSources, false);
    assert.equal(autoFillRes.body.data.article, null);
    assert.ok(autoFillRes.body.data.extracted.headline.includes('भोपाल'));
    assert.equal(autoFillRes.body.data.extracted.extractedImages.length, 2);
    assert.equal(autoFillRes.body.data.extracted.content.includes('यह भी पढ़ें'), false);

    // Quick Queue mode (sendToReviewQueue: true)
    const queueRes = await harness.request(
      'POST',
      '/api/v1/rss/quick-extract',
      {
        url: 'https://news.example.com/mp/bhopal-story',
        stateName: 'मध्य प्रदेश',
        district: 'भोपाल',
        sendToReviewQueue: true,
      },
      authHeaders
    );
    assert.equal(queueRes.status, 200);
    assert.equal(queueRes.body.data.savedToRssSources, false);
    assert.equal(queueRes.body.data.article.status, 'PENDING_REVIEW');

    // Confirm RSS Sources list was NOT modified
    const afterSources = await harness.request('GET', '/api/v1/rss/sources', null, authHeaders);
    assert.equal((afterSources.body.data || []).length, initialCount, 'Quick link must NOT save to RSS sources');
  } finally {
    global.fetch = originalFetch;
  }
});

test('5. UI Audit: HomeScreen MP Left Rail, ArticleDetailScreen Markdown Renderer, and Admin Quick Link Tools', () => {
  const home = fs.readFileSync(path.join(ROOT_DIR, 'src/screens/HomeScreen.tsx'), 'utf8');
  const article = fs.readFileSync(path.join(ROOT_DIR, 'src/screens/ArticleDetailScreen.tsx'), 'utf8');
  const rssDesk = fs.readFileSync(path.join(ROOT_DIR, 'src/components/admin/RssManagementDesk.tsx'), 'utf8');
  const newsroom = fs.readFileSync(path.join(ROOT_DIR, 'src/screens/NewsroomDeskScreen.tsx'), 'utf8');

  assert.ok(home.includes('MP 55 ज़िले') && home.includes('फटाफट खबरें'), 'HomeScreen includes left MP Districts rail and Fatafat headlines');
  assert.ok(home.includes('ताज़ा व प्रमुख बुलेटिन'), 'HomeScreen includes top ABP-style breaking bulletin panel');

  assert.ok(article.includes('renderInlineBold') && article.includes('खबरें और भी'), 'ArticleDetailScreen renders formatted markdown and 2-col related sidebar');
  assert.ok(article.includes("trimmed.startsWith('## ')"), 'ArticleDetailScreen converts ## headings cleanly');

  assert.ok(rssDesk.includes('त्वरित वेब लिंक') && rssDesk.includes('apiClient.rss.quickExtract'), 'RssManagementDesk includes Quick Web Link tool');
  assert.ok(newsroom.includes('handleAutoFillFromWebLink') && newsroom.includes('वेब लिंक से भरें'), 'NewsroomDeskScreen New Story Desk includes Web Link Auto-Fill');
});
