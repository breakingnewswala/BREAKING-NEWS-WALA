/**
 * Automated Verification Suite for Live Launch Upgrades:
 * 1. 100% Dummy Data Elimination in Non-Test Production Startup
 * 2. Multi-Article NaiDunia/HTML Category Extraction & Brand-Logo Filtering
 * 3. Photo Placement (Inline & Per-Position) Persistence across Holding/Review -> Live
 * 4. Quick Digital Edition (QUICK_DIGITAL) E-Paper Wizard Backend & Auto-Packing
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import http from 'node:http';

import { RssManager } from '../src/server/integrations/rssManager.js';
import { LocalJsonAdapter } from '../src/server/persistence/adapter.js';
import { FirestoreAdapter } from '../src/server/persistence/firestoreAdapter.js';
import { handleApiRequest, setApiEngineAdapter, signToken } from '../src/server/apiEngine.js';

function createHttpServer(adapter) {
  setApiEngineAdapter(adapter);
  const server = http.createServer(async (req, res) => {
    try {
      await handleApiRequest(req, res);
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
  });
  return {
    async start() {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      return `http://127.0.0.1:${server.address().port}`;
    },
    async stop() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('Live Launch Upgrades: Clean DB, NaiDunia Multi-Article Extraction, Photo Placement & Quick Digital E-Paper', async (t) => {
  await t.test('1. Non-test production LocalJsonAdapter & FirestoreAdapter contain ZERO dummy news/mock seeds', () => {
    const tmpFile = path.join(os.tmpdir(), `bnw-clean-prod-${Date.now()}.json`);
    const script = `
      import { LocalJsonAdapter } from './src/server/persistence/adapter.js';
      import { FirestoreAdapter } from './src/server/persistence/firestoreAdapter.js';
      const local = new LocalJsonAdapter(${JSON.stringify(tmpFile)});
      const fsAdp = new FirestoreAdapter();
      console.log(JSON.stringify({
        localArticles: local.data.articles.length,
        localReporters: local.data.reporters.length,
        localTickers: local.data.tickers.length,
        localAds: local.data.ads.length,
        localSources: local.data.newsSources.length,
        localMandi: local.data.mandiRates.length,
        localDistricts: local.data.districts.length,
        localUsers: local.data.users.length,
        fsArticles: fsAdp._collections.get('newsArticles').size,
        fsTickers: fsAdp._collections.get('tickers').size,
        fsDistricts: fsAdp._collections.get('districts').size,
      }));
    `;
    const env = { ...process.env, NODE_ENV: 'production' };
    delete env.NODE_TEST_CONTEXT;
    delete env.BNW_SEED_DEMO;
    const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: process.cwd(),
      env,
      encoding: 'utf8',
    });
    const lastLine = stdout.trim().split('\n').pop();
    const summary = JSON.parse(lastLine);
    assert.equal(summary.localArticles, 0, 'Production store must start with 0 dummy articles');
    assert.equal(summary.localReporters, 0, 'Production store must start with 0 dummy reporters');
    assert.equal(summary.localTickers, 0, 'Production store must start with 0 dummy tickers');
    assert.equal(summary.localAds, 0, 'Production store must start with 0 dummy ads');
    assert.equal(summary.localSources, 0, 'Production store must start with 0 dummy RSS sources');
    assert.equal(summary.localMandi, 0, 'Production store must start with 0 dummy mandi rates');
    assert.equal(summary.localDistricts, 55, '55 MP districts master data must remain intact');
    assert.ok(summary.localUsers >= 1, 'Auth users must remain intact');
    assert.equal(summary.fsArticles, 0, 'FirestoreAdapter baseline must have 0 dummy articles in production');
    assert.equal(summary.fsTickers, 0, 'FirestoreAdapter baseline must have 0 dummy tickers in production');
    assert.equal(summary.fsDistricts, 55, 'FirestoreAdapter must retain all 55 MP districts');
    try { fs.unlinkSync(tmpFile); } catch {}
  });

  await t.test('2. NaiDunia/HTML category extraction pulls multiple news articles & filters site logos', () => {
    const sampleNaiDuniaCategoryHtml = `
      <!doctype html>
      <html>
        <head>
          <title>MP News in Hindi (मध्य प्रदेश समाचार) - Nai Dunia</title>
          <meta property="og:image" content="https://www.naidunia.com/assets/images/site-logo-naidunia.png" />
          <meta property="og:description" content="Read latest MP News in Hindi" />
          <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "itemListElement": [
              {
                "@type": "ListItem",
                "position": 1,
                "url": "https://www.naidunia.com/madhya-pradesh/bhopal-cabinet-decision-on-farmers-wheat-bonus-8234101.html",
                "name": "भोपाल कैबिनेट का बड़ा फैसला: किसानों को गेहूं पर मिलेगा अतिरिक्त बोनस",
                "image": "https://img.naidunia.com/news/2026/12/bhopal-cabinet-wheat.jpg"
              }
            ]
          }
          </script>
        </head>
        <body>
          <header><img src="/assets/header-logo.png" alt="Naidunia Logo" /></header>
          <ul class="news-list">
            <li>
              <img data-src="https://img.naidunia.com/news/2026/12/indore-metro-trial.jpg" alt="इंदौर मेट्रो" />
              <h3><a href="/madhya-pradesh/indore-metro-yellow-line-speed-trial-successful-8234102.html">इंदौर मेट्रो येलो लाइन का 80 किमी रफ्तार पर सफल ट्रायल, जल्द दौड़ेगी ट्रेन</a></h3>
              <p>सुपर कॉरिडोर से गांधी नगर तक सभी सुरक्षा मानकों की जांच पूरी हो गई है।</p>
            </li>
            <li>
              <img data-original="https://img.naidunia.com/news/2026/12/ujjain-simhastha-prep.jpg" alt="उज्जैन सिंहस्थ" />
              <a href="/madhya-pradesh/ujjain-simhastha-kumbh-infrastructure-work-started-8234103.html">
                <h4>उज्जैन में सिंहस्थ तैयारियों को गति: क्षिप्रा नदी घाट विस्तार हेतु ₹450 करोड़ स्वीकृत</h4>
              </a>
              <p>संभागायुक्त ने जल संसाधन और नगर निगम अधिकारियों की समीक्षा बैठक ली।</p>
            </li>
            <li>
              <img src="https://img.naidunia.com/news/2026/12/gwalior-airport-terminal.jpg" alt="ग्वालियर एयरपोर्ट" />
              <a href="/madhya-pradesh/gwalior-rajmata-airport-new-flight-connectivity-8234104.html">
                <span>ग्वालियर एयरपोर्ट से नई दिल्ली और मुंबई के लिए अतिरिक्त दैनिक उड़ानें शुरू</span>
              </a>
            </li>
          </ul>
        </body>
      </html>
    `;

    const extracted = RssManager.extractHtmlMetadataAndArticles(
      sampleNaiDuniaCategoryHtml,
      'https://www.naidunia.com/madhya-pradesh',
      { district: 'भोपाल', category: 'मध्य प्रदेश' }
    );

    assert.ok(extracted.articles.length >= 4, `Expected >=4 category articles, got ${extracted.articles.length}`);
    assert.ok(
      !extracted.articles.some((a) => a.title.startsWith('MP News in Hindi')),
      'Must NOT fall back to single generic portal <title> card when category stories exist'
    );
    for (const art of extracted.articles) {
      assert.ok(!art.imageUrl.includes('site-logo') && !art.imageUrl.includes('header-logo'), 'Must filter brand logo images');
    }
    const indore = extracted.articles.find((a) => a.title.includes('इंदौर मेट्रो'));
    assert.ok(indore, 'Must extract Indore Metro story from list card anchor');
    assert.equal(indore.imageUrl, 'https://img.naidunia.com/news/2026/12/indore-metro-trial.jpg');
  });

  await t.test('3. Photo Placement & Holding-Story Photo Update + Quick Digital Edition Auto-Packing E2E', async () => {
    const tmpStore = path.join(os.tmpdir(), `bnw-e2e-wave24-${Date.now()}.json`);
    const adapter = new LocalJsonAdapter(tmpStore);
    const adminToken = signToken({
      id: 'usr-master-1',
      email: 'master@breakingnewswala.com',
      fullName: 'Master Admin',
      roles: ['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'REPORTER'],
    });
    const srv = createHttpServer(adapter);
    const baseUrl = await srv.start();

    try {
      const api = async (method, urlPath, body) => {
        const res = await fetch(`${baseUrl}${urlPath}`, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        return { status: res.status, json: await res.json() };
      };

      // A. Create draft & submit to pending queue
      const draftRes = await api('POST', '/api/v1/articles/drafts', {
        title: 'जबलपुर: नर्मदा महोत्सव हेतु नए घाट निर्माण का लोकार्पण',
        subheadline: 'संस्कारधानी में पर्यटन सुविधाओं का विस्तार, हजारों श्रद्धालु होंगे लाभान्वित',
        content: 'पहला पैराग्राफ: जबलपुर के ग्वारीघाट में भव्य सांस्कृतिक परिसर तैयार किया गया है।\n\n[INLINE_IMAGE:https://example.com/ghat-inline.jpg|नया निर्मित नर्मदा घाट दृश्य|AFTER_PARAGRAPH_1|बीएनडब्ल्यू ब्यूरो]\n\nदूसरा पैराग्राफ: स्थानीय व्यापारियों और नाविकों ने इस पहल का स्वागत किया है।',
        districtId: 'dist-jabalpur',
        categoryId: 'cat-mp',
      });
      assert.ok([200, 201].includes(draftRes.status));
      const artId = draftRes.json.data.id;

      // B. Update holding story photo & placement immediately (no need to finish edit first)
      const patchPhotoRes = await api('PATCH', `/api/v1/articles/drafts/${artId}`, {
        featuredImage: 'https://example.com/jabalpur-cover.jpg',
        featuredImagePlacement: 'AFTER_SUBHEADING',
        galleryImages: [
          {
            id: 'gal-1',
            url: 'https://example.com/gal-1.jpg',
            caption: 'संध्या आरती की तैयारी',
            credit: 'जबलपुर ब्यूरो',
            placement: 'AFTER_PARAGRAPH_2',
          },
        ],
      });
      assert.equal(patchPhotoRes.status, 200);
      assert.equal(patchPhotoRes.json.data.featuredImagePlacement, 'AFTER_SUBHEADING');
      assert.equal(patchPhotoRes.json.data.galleryImages[0].placement, 'AFTER_PARAGRAPH_2');

      // Submit & approve to PUBLISHED
      await api('POST', `/api/v1/articles/${artId}/submit`);
      const pubRes = await api('POST', `/api/v1/articles/${artId}/review`, {
        action: 'approve',
        featuredImagePlacement: 'AFTER_SUBHEADING',
        hashtags: ['#Jabalpur', '#BreakingNewsWala'],
      });
      assert.equal(pubRes.status, 200);
      assert.equal(pubRes.json.data.status, 'PUBLISHED');
      assert.equal(pubRes.json.data.featuredImagePlacement, 'AFTER_SUBHEADING');

      // C. Create QUICK_DIGITAL E-Paper edition and confirm auto-packed live story + 4 pages
      const qdRes = await api('POST', '/api/v1/epaper/editions', {
        title: 'जबलपुर क्विक डिजिटल ई-पेपर संस्करण',
        publicationDate: '2026-12-03',
        editionType: 'QUICK_DIGITAL',
        totalPages: 4,
        districtId: 'dist-jabalpur',
        districtName: 'जबलपुर',
        autoPopulatePublished: true,
      });
      assert.equal(qdRes.status, 201);
      const { edition, pages } = qdRes.json.data;
      assert.equal(edition.editionType, 'QUICK_DIGITAL');
      assert.equal(edition.totalPages, 4);
      assert.equal(pages.length, 4);
      assert.ok(pages[0].customHeaderConfig, 'Page 1 must receive FIRST_PAGE header template');
      assert.ok(pages[3].customFooterConfig, 'Last page must receive LAST_PAGE footer template');
      assert.ok(
        Array.isArray(pages[0].elements) && pages[0].elements.some((el) => el.elementType === 'STORY'),
        'Quick Digital Page 1 must auto-pack published stories into broadsheet STORY columns'
      );
    } finally {
      await srv.stop();
      try { fs.unlinkSync(tmpStore); } catch {}
    }
  });
});
