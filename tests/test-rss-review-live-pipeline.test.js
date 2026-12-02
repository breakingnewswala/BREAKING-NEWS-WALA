/**
 * End-to-End Integration Test: Live RSS/Website Conversion -> Mandatory Review Queue ->
 * Editorial Edit (Tags, Hashtags, Gallery, Source Photo Extract) -> Live Home Feed Publication
 */

import test from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { handleApiRequest, signToken } from '../src/server/apiEngine.js';
import { FirestoreAdapter } from '../src/server/persistence/firestoreAdapter.js';

process.env.NODE_ENV = 'test';

function createHttpHarness() {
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
        json = text;
      }
      return { status: res.status, body: json };
    },
  };
}

function createMockFirestoreClient() {
  const dbStore = new Map();
  const getCol = (name) => {
    if (!dbStore.has(name)) dbStore.set(name, new Map());
    return dbStore.get(name);
  };

  return {
    _dbStore: dbStore,
    collection(colName) {
      return {
        doc(docId) {
          return {
            async set(data, opts) {
              const col = getCol(colName);
              const prev = opts?.merge && col.has(docId) ? col.get(docId) : {};
              col.set(docId, { ...prev, ...data, id: docId });
            },
            async get() {
              const col = getCol(colName);
              const val = col.get(docId);
              return {
                exists: Boolean(val),
                id: docId,
                data: () => val,
              };
            },
            async delete() {
              getCol(colName).delete(docId);
            },
          };
        },
        async get() {
          const col = getCol(colName);
          const docs = Array.from(col.entries()).map(([id, data]) => ({
            id,
            data: () => data,
          }));
          return {
            docs,
            forEach: (cb) => docs.forEach(cb),
          };
        },
      };
    },
  };
}

test('E2E Live RSS -> Review Queue -> Editorial Edit & Publish -> Home Feed Pipeline', async (t) => {
  const harness = createHttpHarness();
  await harness.start();
  const runId = Date.now();

  const adminToken = signToken({
    id: 'usr-admin-live',
    fullName: 'मुख्य संपादक (Master Admin)',
    role: 'MASTER_ADMIN',
    roles: ['MASTER_ADMIN', 'ADMIN', 'EDITOR'],
  });

  // Preserve original global fetch and intercept only external public test domain requests
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const strUrl = String(url);

    if (strUrl === 'https://mp-daily-wire.example.com/bhopal') {
      const html = `<!doctype html>
        <html>
          <head>
            <title>भोपाल एक्सप्रेस - लाइव समाचार</title>
            <link rel="alternate" type="application/rss+xml" href="/rss.xml" />
            <meta property="og:image" content="https://mp-daily-wire.example.com/uploads/hero-bhopal.jpg" />
          </head>
          <body><h1>भोपाल समाचार पोर्टल</h1></body>
        </html>`;
      return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
    }

    if (strUrl === 'https://mp-daily-wire.example.com/rss.xml') {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
          <channel>
            <title>भोपाल एक्सप्रेस ओरिजिनल RSS</title>
            <link>https://mp-daily-wire.example.com</link>
            <description>मध्य प्रदेश लाइव अपडेट्स</description>
            <item>
              <title>भोपाल: स्मार्ट सिटी प्रोजेक्ट के अंतर्गत सोलर कॉरिडोर का शुभारंभ</title>
              <link>https://mp-daily-wire.example.com/story-1</link>
              <guid>mp-story-guid-101-${runId}</guid>
              <description>राजधानी भोपाल में 12 किलोमीटर लंबे सोलर कॉरिडोर से स्ट्रीट लाइट्स को स्वच्छ ऊर्जा मिलेगी।</description>
              <content:encoded><![CDATA[<p>राजधानी भोपाल में स्मार्ट सिटी मिशन के तहत नया सोलर कॉरिडोर शुरू हो गया है।</p><img src="https://mp-daily-wire.example.com/uploads/inline-solar.jpg" />]]></content:encoded>
              <media:content url="https://mp-daily-wire.example.com/uploads/solar-cover.jpg" medium="image" />
              <pubDate>Wed, 02 Dec 2026 10:00:00 GMT</pubDate>
              <category>भोपाल</category>
              <category>विकास</category>
            </item>
            <item>
              <title>इंदौर: मेट्रो यात्री सुविधा हेतु ई-बस फीडर नेटवर्क तैयार</title>
              <link>https://mp-daily-wire.example.com/story-2</link>
              <guid>mp-story-guid-102-${runId}</guid>
              <description>इंदौर के प्रमुख चौराहों से मेट्रो स्टेशनों तक इलेक्ट्रिक बसें चलेंगी।</description>
              <enclosure url="https://mp-daily-wire.example.com/uploads/indore-ebus.jpg" type="image/jpeg" />
              <pubDate>Wed, 02 Dec 2026 09:30:00 GMT</pubDate>
            </item>
          </channel>
        </rss>`;
      return new Response(xml, { status: 200, headers: { 'content-type': 'application/rss+xml' } });
    }

    if (strUrl === 'https://mp-daily-wire.example.com/story-1') {
      const html = `<!doctype html>
        <html>
          <head>
            <title>सोलर कॉरिडोर विशेष रिपोर्ट</title>
            <meta property="og:image" content="https://mp-daily-wire.example.com/uploads/solar-cover.jpg" />
            <meta name="twitter:image" content="https://mp-daily-wire.example.com/uploads/solar-drone.jpg" />
          </head>
          <body>
            <img src="/uploads/gallery-panel.jpg" />
            <img src="https://mp-daily-wire.example.com/assets/logo.svg" />
          </body>
        </html>`;
      return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
    }

    return originalFetch(url, options);
  };

  t.after(async () => {
    globalThis.fetch = originalFetch;
    await harness.stop();
  });

  await t.test('1. Website URL -> Live RSS auto-discovery extracts original stories & media', async () => {
    const res = await harness.request(
      'POST',
      '/api/v1/rss/convert-url',
      { url: 'https://mp-daily-wire.example.com/bhopal', district: 'भोपाल', category: 'विकास' },
      { Authorization: `Bearer ${adminToken}` }
    );

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.feedUrl, 'https://mp-daily-wire.example.com/rss.xml');
    assert.strictEqual(res.body.data.articles.length, 2);
    assert.match(res.body.data.articles[0].title, /सोलर कॉरिडोर/);
    assert.strictEqual(res.body.data.articles[0].sourceUrl, 'https://mp-daily-wire.example.com/story-1');
    assert.ok(res.body.data.articles[0].mediaUrls.includes('https://mp-daily-wire.example.com/uploads/solar-cover.jpg'));
    assert.ok(res.body.data.articles[0].mediaUrls.includes('https://mp-daily-wire.example.com/uploads/inline-solar.jpg'));
  });

  await t.test('2. SSRF protection blocks internal IPs on convert-url & extract-source-photos', async () => {
    const blockedConvert = await harness.request(
      'POST',
      '/api/v1/rss/convert-url',
      { url: 'http://169.254.169.254/latest/meta-data' },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.strictEqual(blockedConvert.status, 400);

    const blockedPhotos = await harness.request(
      'POST',
      '/api/v1/rss/extract-source-photos',
      { url: 'http://127.0.0.1:8080/internal' },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.strictEqual(blockedPhotos.status, 400);
  });

  await t.test('3. Source Website Photo Extractor fetches real images from article URL', async () => {
    const res = await harness.request(
      'POST',
      '/api/v1/rss/extract-source-photos',
      { url: 'https://mp-daily-wire.example.com/story-1' },
      { Authorization: `Bearer ${adminToken}` }
    );

    assert.strictEqual(res.status, 200);
    const images = res.body.data.images;
    assert.ok(images.includes('https://mp-daily-wire.example.com/uploads/solar-cover.jpg'));
    assert.ok(images.includes('https://mp-daily-wire.example.com/uploads/solar-drone.jpg'));
    assert.ok(images.includes('https://mp-daily-wire.example.com/uploads/gallery-panel.jpg'));
    assert.ok(!images.some((u) => u.endsWith('.svg')), 'Should filter SVG logos/icons');
  });

  await t.test('4. RSS Source Sync -> Review Queue (PENDING_REVIEW) -> Editorial Cross-Check & Publish -> Home Feed', async () => {
    // a) Register live RSS source
    const srcRes = await harness.request(
      'POST',
      '/api/v1/rss/sources',
      {
        name: 'भोपाल एक्सप्रेस लाइव वायर',
        feedUrl: 'https://mp-daily-wire.example.com/rss.xml',
        publisherName: 'भोपाल एक्सप्रेस',
        publisherWebsite: 'https://mp-daily-wire.example.com',
        sourceCategory: 'विकास',
        geographicCoverage: 'भोपाल',
      },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.ok([200, 201].includes(srcRes.status));
    const sourceId = srcRes.body.data.id;

    // b) Live Sync source
    const syncRes = await harness.request(
      'POST',
      `/api/v1/rss/sources/${sourceId}/sync`,
      {},
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.strictEqual(syncRes.status, 200);
    assert.strictEqual(syncRes.body.data.importedCount, 2);

    // c) Fetch imported RSS items
    const itemsRes = await harness.request('GET', `/api/v1/rss/items?sourceId=${sourceId}`, null, {
      Authorization: `Bearer ${adminToken}`,
    });
    assert.strictEqual(itemsRes.status, 200);
    const targetItem = itemsRes.body.data.items.find((i) => i.originalUrl === 'https://mp-daily-wire.example.com/story-1');
    assert.ok(targetItem, 'Imported RSS item must preserve originalUrl');

    // d) Send RSS item to Review Queue (NEVER directly published!)
    const queueRes = await harness.request(
      'POST',
      `/api/v1/rss/items/${targetItem.id}/convert-to-draft`,
      { targetStatus: 'PENDING_REVIEW', sendToReviewQueue: true },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.ok([200, 201].includes(queueRes.status));
    const queuedArticle = queueRes.body.data.article;
    assert.strictEqual(queuedArticle.status, 'PENDING_REVIEW');
    assert.strictEqual(queuedArticle.sourceUrl, 'https://mp-daily-wire.example.com/story-1');
    assert.strictEqual(queuedArticle.featuredImage, 'https://mp-daily-wire.example.com/uploads/solar-cover.jpg');

    // Verify not yet on public Home Feed
    const publicBefore = await harness.request('GET', '/api/v1/articles?status=PUBLISHED&limit=200');
    assert.ok(!publicBefore.body.data.some((a) => a.id === queuedArticle.id));

    // e) Editor Cross-Check, Edit Headline/Tags/Hashtags/Gallery & Approve to Live Home Feed
    const approveRes = await harness.request(
      'POST',
      `/api/v1/articles/${queuedArticle.id}/review`,
      {
        action: 'approve',
        updatedTitle: 'भोपाल विशेष: स्मार्ट सिटी सोलर कॉरिडोर से हरित ऊर्जा क्रांति',
        updatedContent: 'भोपाल नगर निगम एवं स्मार्ट सिटी प्रशासन ने आज सोलर कॉरिडोर को जनता को समर्पित किया।',
        tags: ['भोपाल', 'सोलर कॉरिडोर', 'स्मार्ट सिटी'],
        hashtags: ['#BreakingNewsWala', '#BhopalNews', '#GreenMP'],
        featuredImage: 'https://mp-daily-wire.example.com/uploads/solar-cover.jpg',
        galleryImages: [
          {
            id: 'gal-1',
            url: 'https://mp-daily-wire.example.com/uploads/gallery-panel.jpg',
            caption: 'सोलर कॉरिडोर दृश्य',
            credit: 'भोपाल एक्सप्रेस',
          },
        ],
        isBreaking: true,
      },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.strictEqual(approveRes.status, 200);
    assert.strictEqual(approveRes.body.data.status, 'PUBLISHED');
    assert.deepStrictEqual(approveRes.body.data.hashtags, ['#BreakingNewsWala', '#BhopalNews', '#GreenMP']);
    assert.strictEqual(approveRes.body.data.galleryImages.length, 1);

    // f) Verify live Home Feed contains published article with full metadata
    const publicAfter = await harness.request('GET', '/api/v1/articles?status=PUBLISHED&limit=200');
    const publishedOnHome = publicAfter.body.data.find((a) => a.id === queuedArticle.id);
    assert.ok(publishedOnHome, 'Published article must appear immediately on Home Feed');
    assert.strictEqual(publishedOnHome.title, 'भोपाल विशेष: स्मार्ट सिटी सोलर कॉरिडोर से हरित ऊर्जा क्रांति');
    assert.strictEqual(publishedOnHome.featuredImage, 'https://mp-daily-wire.example.com/uploads/solar-cover.jpg');
    assert.deepStrictEqual(publishedOnHome.hashtags, ['#BreakingNewsWala', '#BhopalNews', '#GreenMP']);
    assert.strictEqual(publishedOnHome.galleryImages.length, 1);
  });

  await t.test('5. FirestoreAdapter writes & hydrates articles, tags, hashtags, gallery & RSS sources cleanly', async () => {
    const mockFirestore = createMockFirestoreClient();
    const writerAdapter = new FirestoreAdapter({ firestore: mockFirestore });

    const draft = await writerAdapter.createDraft(
      {
        title: 'Firestore टेस्ट समाचार',
        content: 'इंदौर और उज्जैन संभाग से महत्वपूर्ण विकास समाचार विवरण।',
        districtId: 'dist-indore',
        categoryId: 'cat-mp',
        featuredImage: 'https://mp-daily-wire.example.com/uploads/indore-ebus.jpg',
        sourceUrl: 'https://mp-daily-wire.example.com/story-2',
        sourceName: 'इंदौर वायर',
        tags: ['इंदौर', 'मेट्रो'],
        hashtags: ['#IndoreMetro', '#BreakingNewsWala'],
      },
      { id: 'usr-admin', fullName: 'मुख्य संपादक', roles: ['MASTER_ADMIN'] }
    );
    await writerAdapter.submitArticle(draft.id, 'usr-admin');
    const approved = await writerAdapter.reviewArticle(
      draft.id,
      'approve',
      {
        updatedTitle: 'Firestore संपादित समाचार',
        hashtags: ['#IndoreMetro', '#MPNews'],
        galleryImages: [{ id: 'fg1', url: 'https://mp-daily-wire.example.com/uploads/gallery-panel.jpg' }],
      },
      { id: 'usr-admin', fullName: 'मुख्य संपादक' }
    );
    assert.strictEqual(approved.status, 'PUBLISHED');

    await writerAdapter.saveRssSource({
      id: 'src-fs-test',
      name: 'Firestore RSS स्रोत',
      feedUrl: 'https://mp-daily-wire.example.com/rss.xml',
      publisherName: 'MP Wire',
      status: 'active',
      isAuthorized: true,
    });

    // Cold-start second FirestoreAdapter reading from the same mock Firestore store
    const readerAdapter = new FirestoreAdapter({ firestore: mockFirestore });
    const hydratedArticle = await readerAdapter.getArticleByIdOrSlug(draft.id);
    assert.ok(hydratedArticle, 'Fresh FirestoreAdapter must hydrate persisted article from Firestore');
    assert.strictEqual(hydratedArticle.title, 'Firestore संपादित समाचार');
    assert.strictEqual(hydratedArticle.sourceUrl, 'https://mp-daily-wire.example.com/story-2');
    assert.deepStrictEqual(hydratedArticle.hashtags, ['#IndoreMetro', '#MPNews']);
    assert.strictEqual(hydratedArticle.galleryImages.length, 1);

    const hydratedSource = await readerAdapter.getRssSourceById('src-fs-test');
    assert.ok(hydratedSource, 'Fresh FirestoreAdapter must hydrate RSS source from Firestore');
    assert.strictEqual(hydratedSource.name, 'Firestore RSS स्रोत');
  });
});
