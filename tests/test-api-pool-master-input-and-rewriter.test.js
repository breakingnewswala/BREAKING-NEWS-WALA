import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ProviderPoolManager } from '../src/server/ai/providerPool.js';
import { rewriteExtractedNewsItem } from '../src/server/ai/editorialRewriterAgent.js';
import { FirestoreAdapter } from '../src/server/persistence/firestoreAdapter.js';
import { SafeXmlParser } from '../src/server/integrations/xmlParser.js';
import { handleApiRequest, setApiEngineAdapter, signToken } from '../src/server/apiEngine.js';
import { setupIsolatedTestPersistence } from './testIsolationHelper.js';
import { parseMasterNewsScript, buildChatGptPromptForArticle } from '../src/utils/masterInputParser.ts';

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

test('1. ProviderPoolManager: Multi-key automatic failover switches from failing Gemini key to backup OpenAI/Gemini key', async () => {
  const pool = new ProviderPoolManager({ geminiKey: 'AIzaSyPrimaryKeyForFailoverTest12345' });
  pool.upsertPoolEntry({
    id: 'prov-openai-backup',
    providerId: 'openai-backup',
    name: 'OpenAI Backup Key',
    providerType: 'openai',
    apiKey: 'sk-backup-openai-key-123456789012345',
    priority: 25,
    isEnabled: true,
    isPrimary: false,
  });

  const originalFetch = global.fetch;
  const calledUrls = [];
  global.fetch = async (url, init) => {
    const sUrl = String(url);
    calledUrls.push(sUrl);
    if (sUrl.includes('generativelanguage.googleapis.com')) {
      return new Response('Quota exceeded', { status: 429 });
    }
    if (sUrl.includes('api.openai.com')) {
      return new Response(
        JSON.stringify({
          model: 'gpt-4o-mini',
          choices: [{ message: { content: '{"headline":"भोपाल में नई पहल","subheadline":"विकास कार्यों को गति"}' } }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    return originalFetch(url, init);
  };

  try {
    const res = await pool.executePrompt({
      promptCategory: 'NEWS_WRITER',
      systemPrompt: 'Test system',
      taskPrompt: 'Test prompt',
    });

    assert.equal(res.provider, 'openai');
    assert.equal(res.providerEntryId, 'prov-openai-backup');
    assert.ok(Array.isArray(res.switchedFrom) && res.switchedFrom.length === 1);
    assert.equal(res.switchedFrom[0].id, 'prov-gemini');
    assert.ok(calledUrls.some((u) => u.includes('generativelanguage.googleapis.com')));
    assert.ok(calledUrls.some((u) => u.includes('api.openai.com')));

    const snap = pool.getPoolSnapshot();
    assert.equal(snap.totalConfiguredKeys, 2);
    assert.equal(snap.autoSwitchEnabled, true);
  } finally {
    global.fetch = originalFetch;
  }
});

test('2. API Pool HTTP E2E: Master Admin can add multiple keys & switch primary without credential leak', async (t) => {
  const isolation = setupIsolatedTestPersistence({ prefix: 'api_pool_multi_' });
  setApiEngineAdapter(isolation.adapter);
  const harness = createHarness();
  await harness.start();

  t.after(async () => {
    await harness.stop();
    isolation.cleanup();
  });

  const adminToken = signToken({
    id: 'usr-master-pool',
    identifier: 'riturajtomarorchha@gmail.com',
    roles: ['MASTER_ADMIN', 'ADMIN'],
  });
  const headers = { Authorization: `Bearer ${adminToken}` };

  const addRes1 = await harness.request(
    'POST',
    '/api/v1/api-pool/providers',
    {
      name: 'Gemini Backup Key 2',
      providerId: 'prov-gemini-backup-2',
      providerType: 'gemini',
      allowDuplicate: true,
      category: 'ai_services',
      apiKey: 'AIzaSySecondGeminiPoolKey9876543210',
    },
    headers
  );
  assert.equal(addRes1.status, 200);
  const newId = addRes1.body.data.id;
  assert.equal(addRes1.body.data.apiKey, undefined, 'Plaintext key must never leak');
  assert.ok(addRes1.body.data.maskedCredential.includes('...'));

  const addRes2 = await harness.request(
    'POST',
    '/api/v1/api-pool/providers',
    {
      name: 'Groq Fast Backup',
      providerId: 'prov-groq-backup',
      providerType: 'groq',
      allowDuplicate: true,
      category: 'ai_services',
      apiKey: 'gsk_test_groq_backup_key_1234567890',
    },
    headers
  );
  assert.equal(addRes2.status, 200);

  const primaryRes = await harness.request(
    'POST',
    `/api/v1/api-pool/providers/${encodeURIComponent(addRes2.body.data.id)}/primary`,
    {},
    headers
  );
  assert.equal(primaryRes.status, 200);
  assert.equal(primaryRes.body.data.isPrimary, true);

  const listRes = await harness.request('GET', '/api/v1/api-pool/providers', null, headers);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.data.providers.some((p) => p.id === newId));
  assert.ok(listRes.body.data.poolStatus.totalConfiguredKeys >= 2);
});

test('3. Newsroom Rewriter & NONE-Strip: Never outputs NONE: prefix & populates full fields via /api/v1/ai/newsroom-rewrite', async (t) => {
  const isolation = setupIsolatedTestPersistence({ prefix: 'newsroom_rewrite_' });
  setApiEngineAdapter(isolation.adapter);
  const harness = createHarness();
  await harness.start();

  t.after(async () => {
    await harness.stop();
    isolation.cleanup();
  });

  const rewritten = await rewriteExtractedNewsItem(
    {
      title: 'NONE: मध्य प्रदेश: MP BJP News: नारी वंदन व परिसीमन बिल का महत्व बताने 2 करोड़ महिलाओं तक पहुंचेगी पार्टी',
      summary: 'नारी शक्ति वंदन और परिसीमन विधेयक के महत्व की जानकारी देने भाजपा अभियान चलाएगी।',
      content: 'भोपाल।। भाजपा प्रदेश में नारी शक्ति वंदन और परिसीमन बिल के बारे में जागरूकता अभियान शुरू कर रही है। प्रदेश अध्यक्ष ने बताया कि पांच बड़े कार्यक्रम आयोजित किए जाएंगे।',
    },
    { stateName: 'मध्य प्रदेश', districtId: 'NONE', districtName: 'NONE', useAi: false }
  );

  assert.equal(rewritten.title.startsWith('NONE:'), false, 'Headline must never start with NONE:');
  assert.equal(rewritten.districtName, '', 'State-only districtName must stay empty');
  assert.ok(rewritten.seoTitle && rewritten.seoTitle.length > 5);
  assert.ok(Array.isArray(rewritten.hashtags) && rewritten.hashtags.length > 0);

  const editorToken = signToken({
    id: 'usr-editor-rewrite',
    roles: ['MASTER_ADMIN', 'EDITOR'],
  });
  const apiRes = await harness.request(
    'POST',
    '/api/v1/ai/newsroom-rewrite',
    {
      headline: 'NONE: इंदौर में स्वच्छता अभियान तेज',
      content: 'इंदौर में नगर निगम ने विशेष स्वच्छता अभियान की शुरुआत की है। महापौर ने अधिकारियों को निर्देश दिए।',
      stateName: 'मध्य प्रदेश',
      districtName: 'NONE',
      districtId: 'NONE',
      categoryName: 'मध्य प्रदेश',
    },
    { Authorization: `Bearer ${editorToken}` }
  );
  assert.equal(apiRes.status, 200);
  assert.equal(apiRes.body.data.headline.startsWith('NONE:'), false);
  assert.ok(apiRes.body.data.subheadline.length > 5);
  assert.ok(apiRes.body.data.content.length > 20);
  assert.ok(Array.isArray(apiRes.body.data.tags) && apiRes.body.data.tags.length > 0);
  assert.ok(Array.isArray(apiRes.body.data.hashtags) && apiRes.body.data.hashtags.length > 0);
  assert.ok(apiRes.body.data.seoTitle.length > 5);
  assert.ok(apiRes.body.data.seoDescription.length > 5);
});

test('4. Master Input Parser: Parses ChatGPT structured output, JSON output, and plain Markdown script into all columns', () => {
  const labeledScript = `
**Headline:** भोपाल में मेट्रो विस्तार के दूसरे चरण को मिली कैबिनेट की मंजूरी
**Subheadline:** 18 किलोमीटर नए कॉरिडोर से पुराने शहर और नए भोपाल की कनेक्टिविटी होगी आसान
**Content Body:**
**भोपाल (बीएनडब्ल्यू न्यूज़ डेस्क)।** राजधानी भोपाल में मेट्रो रेल परियोजना के दूसरे चरण को राज्य मंत्रिपरिषद ने हरी झंडी दे दी है।

## 8 नए स्टेशन होंगे तैयार
इस चरण में कुल 8 नए एलिवेटेड और अंडरग्राउंड स्टेशन बनाए जाएंगे जिससे यात्रियों का समय बचेगा।
**Official Statement:** नगरीय विकास मंत्री ने कहा कि निर्धारित समय सीमा के भीतर निर्माण कार्य पूर्ण किया जाएगा।
**Tags:** भोपाल मेट्रो, मध्य प्रदेश विकास, कैबिनेट फैसला, परिवहन
**Hashtags:** #BhopalMetro #MPNews #BreakingNewsWala
**SEO Title:** भोपाल मेट्रो फेज-2 को कैबिनेट की मंजूरी, बनेंगे 8 नए स्टेशन
**Meta Description:** मध्य प्रदेश कैबिनेट ने भोपाल मेट्रो के दूसरे चरण को स्वीकृति दी है। जानें नए रूट और स्टेशनों का पूरा विवरण।
`;

  const parsed = parseMasterNewsScript(labeledScript);
  assert.equal(parsed.headline, 'भोपाल में मेट्रो विस्तार के दूसरे चरण को मिली कैबिनेट की मंजूरी');
  assert.equal(parsed.subheadline, '18 किलोमीटर नए कॉरिडोर से पुराने शहर और नए भोपाल की कनेक्टिविटी होगी आसान');
  assert.ok(parsed.content.includes('## 8 नए स्टेशन होंगे तैयार'));
  assert.ok(parsed.officialStatement.includes('नगरीय विकास मंत्री'));
  assert.deepEqual(parsed.tags, ['भोपाल मेट्रो', 'मध्य प्रदेश विकास', 'कैबिनेट फैसला', 'परिवहन']);
  assert.deepEqual(parsed.hashtags, ['#BhopalMetro', '#MPNews', '#BreakingNewsWala']);
  assert.equal(parsed.seoTitle, 'भोपाल मेट्रो फेज-2 को कैबिनेट की मंजूरी, बनेंगे 8 नए स्टेशन');
  assert.ok(parsed.seoDescription.includes('भोपाल मेट्रो के दूसरे चरण'));

  const naturalScript = `# इंदौर: डिजिटल ई-पेपर व स्मार्ट ट्रैफिक प्रणाली का शुभारंभ

शहर के प्रमुख चौराहों पर एआई आधारित ट्रैफिक सिग्नल शुरू किए गए।

इंदौर में यातायात को सुगम बनाने के लिए नगर निगम और ट्रैफिक पुलिस ने नया कमांड सेंटर शुरू किया है।

इससे प्रमुख मार्गों पर जाम की समस्या में 40 प्रतिशत तक कमी आने की उम्मीद है।

#IndoreNews #SmartTraffic #BreakingNewsWala`;

  const parsedNatural = parseMasterNewsScript(naturalScript);
  assert.equal(parsedNatural.headline, 'इंदौर: डिजिटल ई-पेपर व स्मार्ट ट्रैफिक प्रणाली का शुभारंभ');
  assert.equal(parsedNatural.subheadline, 'शहर के प्रमुख चौराहों पर एआई आधारित ट्रैफिक सिग्नल शुरू किए गए।');
  assert.ok(parsedNatural.content.includes('कमांड सेंटर शुरू किया है'));
  assert.ok(parsedNatural.hashtags.includes('#IndoreNews'));
  assert.ok(parsedNatural.seoTitle.length > 5);
  assert.ok(parsedNatural.seoDescription.length > 5);

  const prompt = buildChatGptPromptForArticle({
    title: 'परीक्षण खबर',
    content: 'यह परीक्षण सामग्री है।',
    stateName: 'मध्य प्रदेश',
    districtName: 'भोपाल',
  });
  assert.ok(prompt.includes('Headline:') && prompt.includes('SEO Title:') && prompt.includes('Meta Description:'));
});

test('5. UI Audit: Newsroom AI Rewrite button, removed source-photo bar button, photo delete, Master Input, and clean Masthead', () => {
  const newsroom = fs.readFileSync(path.join(ROOT_DIR, 'src/screens/NewsroomDeskScreen.tsx'), 'utf8');
  const masthead = fs.readFileSync(path.join(ROOT_DIR, 'src/components/BnwMasthead.tsx'), 'utf8');
  const admin = fs.readFileSync(path.join(ROOT_DIR, 'src/screens/AdminControlScreen.tsx'), 'utf8');

  assert.equal(newsroom.includes('वेबसाइट से और फ़ोटो लाएं'), false, 'Top bar must remove वेबसाइट से और फ़ोटो लाएं button');
  assert.ok(newsroom.includes('AI से पूरी खबर रीराइट करें'), 'Top bar must include AI rewrite button');
  assert.ok(newsroom.includes('मास्टर इनपुट'), 'Editor must include Master Input box');
  assert.equal(newsroom.includes('(Unified Review Queue)'), false, 'Newsroom heading must not contain redundant English bracketed label');
  assert.ok(newsroom.includes('filterState') && newsroom.includes('filterAuthor'), 'Newsroom must support State and Reporter filtering');
  assert.ok(newsroom.includes('onUpdatePublishedArticle') && newsroom.includes('onMoveToDraft') && newsroom.includes('onDeleteArticle'), 'Newsroom must support re-editing, moving to draft, and deleting published articles');
  assert.ok(newsroom.includes('handleDeleteSourcePhoto'), 'Editor must support deleting extracted source photos');

  assert.equal(masthead.includes('मास्टर लॉगिन'), false);
  assert.equal(masthead.includes('Google लॉगिन'), false);
  assert.equal(masthead.includes('हेडर छिपाएं'), false, 'Masthead must remove header collapse toggle');
  assert.equal(masthead.includes('वीडियो (VIDEO)'), false, 'Masthead must clean English bracket from video tab');
  assert.ok(masthead.includes('if (!isAuthenticated) return null'), 'Masthead roleBadge must require authentication');

  assert.ok(admin.includes('handleSetPrimaryProvider'), 'Admin API Pool must support primary switching');
  assert.ok(admin.includes('AUTO-SWITCH ACTIVE'), 'Admin API Pool must show Auto-Switch pool status');
  assert.ok(admin.includes('प्रकाशित खबरें'), 'Admin nav must include Published News tab');

  assert.equal(admin.includes('कोर संचालन:'), false, 'Admin nav must remove prefix कोर संचालन heading');
  assert.equal(admin.includes('एकीकृत स्टूडियो:'), false, 'Admin nav must remove prefix एकीकृत स्टूडियो heading');
  assert.ok(admin.includes('lg:justify-center'), 'Admin nav rows must be centered on desktop');
  assert.equal(masthead.includes('<span>खोजें</span>'), false, 'Masthead must remove desktop search tab text');
  assert.ok(newsroom.includes('AI से पूरी खबर रीराइट करें'), 'Newsroom must include single primary AI rewrite button');
  assert.equal(newsroom.includes('AI से न्यूज़ रीराइट करें'), false, 'Newsroom must remove duplicate toolbar AI button');
  assert.ok(newsroom.includes('श्रेणी अनुसार:'), 'Newsroom must show category-wise breakdown pills');

  const videoFeed = fs.readFileSync(path.join(ROOT_DIR, 'src/components/video/PublicVideoFeedScreen.tsx'), 'utf8');
  assert.equal(videoFeed.includes('ब्रेकिंग न्यूज़ वाला • वीडियो व रील्स'), false, 'Video feed must remove duplicate masthead banner');
  assert.ok(videoFeed.includes('aspect-[9/16]') && videoFeed.includes('aspect-video') && videoFeed.includes('aspect-[4/5]'), 'Video feed must support 4:5, 16:9, and 9:16 cards');

  const footer = fs.readFileSync(path.join(ROOT_DIR, 'src/components/Footer.tsx'), 'utf8');
  const drawer = fs.readFileSync(path.join(ROOT_DIR, 'src/components/NavDrawer.tsx'), 'utf8');
  assert.ok(footer.includes('96698-02408') && footer.includes('0755-4141402'), 'Footer must list official updated phone numbers');
  assert.ok(drawer.includes('96698-02408') && drawer.includes('0755-4141402'), 'Menu drawer must list official updated phone numbers');

  const tazaFeed = fs.readFileSync(path.join(ROOT_DIR, 'src/components/taza/TazaFeedScreen.tsx'), 'utf8');
  assert.ok(tazaFeed.includes('डाउनलोड') && tazaFeed.includes('ई-पेपर'), 'Taza feed must showcase News Graphics downloads and E-Paper');
});

test('6. Master Input Hybrid ChatGPT Format: Fills bottom SEO Title, Meta Description, Tags & Hashtags when top lines are unlabeled', () => {
  const semiLabeled = `इंदौर में मेट्रो के व्यावसायिक संचालन की तैयारियां तेज

यात्रियों के लिए स्मार्ट कार्ड और मोबाइल क्यूआर टिकटिंग प्रणाली लागू की गई।

इंदौर (ब्रेकिंग न्यूज़ वाला)। शहर के सुपर कॉरिडोर पर मेट्रो रेल का ट्रायल रन सफलतापूर्वक पूरा कर लिया गया है। आगामी माह से आम यात्रियों के लिए नियमित सेवाएं प्रारंभ कर दी जाएंगी।

#IndoreMetro #MadhyaPradesh #BreakingNewsWala

SEO Title: इंदौर मेट्रो का संचालन जल्द, स्मार्ट क्यूआर टिकटिंग शुरू
Meta Description: इंदौर मेट्रो कॉरिडोर पर यात्रियों के लिए नई डिजिटल टिकटिंग सुविधा और संचालन की पूरी जानकारी पढ़ें।`;

  const parsed = parseMasterNewsScript(semiLabeled);
  assert.equal(parsed.headline, 'इंदौर में मेट्रो के व्यावसायिक संचालन की तैयारियां तेज');
  assert.equal(parsed.subheadline, 'यात्रियों के लिए स्मार्ट कार्ड और मोबाइल क्यूआर टिकटिंग प्रणाली लागू की गई।');
  assert.ok(parsed.content.includes('सुपर कॉरिडोर पर मेट्रो रेल'));
  assert.ok(parsed.hashtags.includes('#IndoreMetro') && parsed.hashtags.includes('#BreakingNewsWala'));
  assert.ok(parsed.tags.length > 0, 'Tags must auto-populate from hashtags/headline');
  assert.equal(parsed.seoTitle, 'इंदौर मेट्रो का संचालन जल्द, स्मार्ट क्यूआर टिकटिंग शुरू');
  assert.ok(parsed.seoDescription.includes('इंदौर मेट्रो कॉरिडोर'));
});

test('7. Published Article Lifecycle E2E & Reporter Fallback: Re-edit Live, Move to Draft, Delete, and rep-active Workspace', async (t) => {
  const isolation = setupIsolatedTestPersistence({ prefix: 'published_lifecycle_' });
  setApiEngineAdapter(isolation.adapter);
  const harness = createHarness();
  await harness.start();

  t.after(async () => {
    await harness.stop();
    isolation.cleanup();
  });

  const adminToken = signToken({
    id: 'usr-editor-lifecycle',
    roles: ['MASTER_ADMIN', 'ADMIN', 'EDITOR'],
  });
  const headers = { Authorization: `Bearer ${adminToken}` };

  // 1. Create -> Submit -> Publish article
  const draftRes = await harness.request(
    'POST',
    '/api/v1/articles/drafts',
    {
      title: 'भोपाल में डिजिटल न्यूज़ रूम का शुभारंभ',
      subheadline: 'मध्य प्रदेश के सभी 55 जिलों से सीधा जुड़ाव',
      content: 'भोपाल से राज्य स्तरीय समाचार प्रसारण केंद्र की आज शुरुआत हुई।',
      categoryId: 'cat-mp',
      districtId: 'dist-bhopal',
      authorName: 'राजेश पटेल',
      isBreaking: false,
    },
    headers
  );
  assert.equal(draftRes.status, 200);
  const artId = draftRes.body.data.id;

  const submitRes = await harness.request('POST', `/api/v1/articles/${encodeURIComponent(artId)}/submit`, {}, headers);
  assert.equal(submitRes.status, 200);

  const pubRes = await harness.request(
    'POST',
    `/api/v1/articles/${encodeURIComponent(artId)}/review`,
    { action: 'approve', updatedTitle: 'भोपाल में डिजिटल न्यूज़ रूम लाइव' },
    headers
  );
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.body.data.status, 'PUBLISHED');

  // 2. Re-edit published article live via action: 'update_published'
  const reeditRes = await harness.request(
    'POST',
    `/api/v1/articles/${encodeURIComponent(artId)}/review`,
    {
      action: 'update_published',
      updatedTitle: 'भोपाल में आधुनिक डिजिटल न्यूज़ रूम का भव्य शुभारंभ',
      authorName: 'सुरेश शर्मा',
      seoTitle: 'भोपाल डिजिटल न्यूज़ रूम अपडेट',
    },
    headers
  );
  assert.equal(reeditRes.status, 200);
  assert.equal(reeditRes.body.data.status, 'PUBLISHED');
  assert.equal(reeditRes.body.data.title, 'भोपाल में आधुनिक डिजिटल न्यूज़ रूम का भव्य शुभारंभ');
  assert.equal(reeditRes.body.data.authorName, 'सुरेश शर्मा');

  // 3. Move published article back to DRAFT
  const unpubRes = await harness.request(
    'POST',
    `/api/v1/articles/${encodeURIComponent(artId)}/review`,
    { action: 'move_to_draft', targetStatus: 'DRAFT' },
    headers
  );
  assert.equal(unpubRes.status, 200);
  assert.equal(unpubRes.body.data.status, 'DRAFT');

  // 4. Delete article permanently
  const delRes = await harness.request('DELETE', `/api/v1/articles/${encodeURIComponent(artId)}`, null, headers);
  assert.equal(delRes.status, 200);
  assert.equal(delRes.body.data.deleted, true);

  // 5. Verify rep-active reporter profile fallback resolves cleanly (fixes ERR_REPORTER_NOT_FOUND)
  const repRes = await harness.request('GET', '/api/v1/epaper/reporter/workspace?reporterId=rep-active', null, headers);
  assert.equal(repRes.status, 200);
  assert.equal(repRes.body.data.profile.id, 'rep-active');
});

test('8. Master Input Trailing Unlabeled SEO Title & Meta Description After Hashtags (Ater Fort Format)', () => {
  const aterScript = `# करोड़ों खर्च होने के बाद भी नहीं बदली अटेर किले की तस्वीर, 90 प्रतिशत हिस्सा अब भी जर्जर

भदावर राजवंश की ऐतिहासिक धरोहर सरकारी उपेक्षा का शिकार, ढाई करोड़ रुपये के संरक्षण कार्य के बावजूद रनवास चौक तक सीमित रही मरम्मत; घटती पर्यटक संख्या ने बढ़ाई चिंता

भिंड। भदावर राजवंश की ऐतिहासिक विरासत अटेर किला सरकारी उपेक्षा और रखरखाव के अभाव में धीरे-धीरे खंडहर में तब्दील होता जा रहा है।

**पांच करोड़ रुपये का बजट भी नहीं बदल सका तस्वीर**

अटेर किले के संरक्षण के लिए वर्ष 2018 में भी करीब पांच करोड़ रुपये का बजट स्वीकृत किया गया था।

#AterFort #Bhind #MadhyaPradesh #HistoricalHeritage #ASI #FortConservation #Tourism

अटेर किला बदहाल: ढाई करोड़ खर्च के बाद भी 90 प्रतिशत हिस्सा जर्जर, संरक्षण पर उठे सवाल

भिंड का ऐतिहासिक अटेर किला सरकारी उपेक्षा और रखरखाव के अभाव में जर्जर हो रहा है। ढाई करोड़ रुपये के मरम्मत कार्य के बावजूद अधिकांश हिस्सा बदहाल है।`;

  const parsed = parseMasterNewsScript(aterScript);
  assert.equal(parsed.headline, 'करोड़ों खर्च होने के बाद भी नहीं बदली अटेर किले की तस्वीर, 90 प्रतिशत हिस्सा अब भी जर्जर');
  assert.ok(parsed.subheadline.includes('भदावर राजवंश की ऐतिहासिक धरोहर'));
  assert.ok(parsed.hashtags.includes('#AterFort') && parsed.hashtags.includes('#Bhind'));
  assert.equal(parsed.seoTitle, 'अटेर किला बदहाल: ढाई करोड़ खर्च के बाद भी 90 प्रतिशत हिस्सा जर्जर, संरक्षण पर उठे सवाल');
  assert.equal(parsed.seoDescription, 'भिंड का ऐतिहासिक अटेर किला सरकारी उपेक्षा और रखरखाव के अभाव में जर्जर हो रहा है। ढाई करोड़ रुपये के मरम्मत कार्य के बावजूद अधिकांश हिस्सा बदहाल है।');
  assert.equal(parsed.content.includes('संरक्षण पर उठे सवाल'), false, 'Trailing SEO title must not remain inside body content');
});

test('9. FirestoreAdapter E2E Parity: getArticles returns items+articles, supports status=all, sanitizes undefined, and persists VideoPosts', async () => {
  const writtenDocs = new Map();
  const mockFirestore = {
    collection(name) {
      if (!writtenDocs.has(name)) writtenDocs.set(name, new Map());
      const colMap = writtenDocs.get(name);
      return {
        doc(id) {
          return {
            async set(data) {
              // Enforce strict Firestore rule: fail if ANY undefined property exists!
              const scan = (val) => {
                if (val === undefined) throw new Error('Cannot use "undefined" as a Firestore value');
                if (Array.isArray(val)) val.forEach(scan);
                else if (val && typeof val === 'object') Object.values(val).forEach(scan);
              };
              scan(data);
              colMap.set(id, data);
            },
            async delete() {
              colMap.delete(id);
            },
          };
        },
        async get() {
          return {
            docs: Array.from(colMap.entries()).map(([id, data]) => ({
              id,
              data: () => data,
            })),
          };
        },
      };
    },
  };

  const fsAdapter = new FirestoreAdapter({ firestore: mockFirestore });
  await fsAdapter.init();

  const draft = await fsAdapter.createDraft({
    title: 'भिंड समाचार: लाइव होम फीड सिंक टेस्ट',
    content: 'भिंड जिले में विकास कार्यों की समीक्षा बैठक आयोजित की गई।'.repeat(2),
    districtId: undefined,
    extraUndefinedField: undefined,
  });
  await fsAdapter.submitArticle(draft.id);
  const pub = await fsAdapter.reviewArticle(draft.id, 'approve', { updatedTitle: 'भिंड समाचार लाइव' }, { id: 'usr-1' });
  assert.equal(pub.status, 'PUBLISHED');

  // Rehydrate in fresh FirestoreAdapter instance simulating Ctrl+Shift+R hitting another Cloud Run container!
  const freshAdapter = new FirestoreAdapter({ customClient: mockFirestore });
  await freshAdapter.init();
  const pubRes = await freshAdapter.getArticles({ status: 'PUBLISHED', limit: 50 });
  assert.ok(Array.isArray(pubRes.items) && pubRes.items.some((a) => a.id === draft.id), 'getArticles must return items array');
  assert.ok(Array.isArray(pubRes.articles) && pubRes.articles.some((a) => a.id === draft.id), 'getArticles must preserve articles array');

  const allRes = await freshAdapter.getArticles({ status: 'all', limit: 50 });
  assert.ok(allRes.items.some((a) => a.id === draft.id), 'getArticles status=all must return all articles');

  // Video Posts persistence with aspectRatio & platform
  const savedVideo = await fsAdapter.saveVideoPost({
    title: 'इंदौर स्मार्ट सिटी रील',
    platform: 'INSTAGRAM',
    aspectRatio: '4:5',
    url: 'https://www.instagram.com/reel/TEST123/',
  });
  const freshVideos = await freshAdapter.getVideoPosts({ status: 'PUBLISHED' });
  assert.ok(freshVideos.some((v) => v.id === savedVideo.id && v.aspectRatio === '4:5' && v.platform === 'INSTAGRAM'));
});

test('10. HTML Ad/URL Stripping & Auto Location/Category Detection for RSS/Web Extraction', async () => {
  const dirtyHtml = `
    <html><body><article>
      <h1>डिंडौरी में पीएम आवास घोटाले में एफआईआर दर्ज</h1>
      <div class="advertisement-box"><p>Advertisement Buy Best Deals at https://ads.example.com/promo?utm_source=test</p></div>
      <ins class="adsbygoogle"><p>Sponsored Ad block here</p></ins>
      <p>डिंडौरी। नगर परिषद डिंडौरी में प्रधानमंत्री आवास योजना के तहत 37 लाख 80 हजार रुपये की वित्तीय अनियमितता के मामले में दो आरोपियों पर पुलिस ने एफआईआर दर्ज कर जांच शुरू कर दी है।</p>
      <p>यह भी पढ़ें: https://example.com/other-story.html पूरा पढ़ें</p>
    </article></body></html>`;
  const cleanBody = SafeXmlParser.extractCleanArticleBodyFromHtml(dirtyHtml);
  assert.equal(cleanBody.includes('Advertisement'), false);
  assert.equal(cleanBody.includes('ads.example.com'), false);
  assert.equal(cleanBody.includes('https://'), false);
  assert.ok(cleanBody.includes('डिंडौरी'));

  const autoRewritten = await rewriteExtractedNewsItem(
    {
      title: 'डिंडौरी: पीएम आवास घोटाले में पुलिस एफआईआर',
      content: cleanBody,
      sourceUrl: 'https://example.com/dindori-news',
    },
    {
      stateName: 'मध्य प्रदेश',
      districtId: 'AUTO',
      districtName: 'AUTO',
      categoryName: 'AUTO',
      useAi: false,
    }
  );
  assert.equal(autoRewritten.districtName, 'डिंडोरी');
  assert.equal(autoRewritten.districtId, 'dist-dindori');
  assert.equal(autoRewritten.category, 'अपराध एवं कानून');
});

test('11. Reporter Profile Nav, 2-Line Tabs, Compact RSS Desk, and Unlabeled Dateline Subheadline Fix', () => {
  const appTsx = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  const reporterScreen = fs.readFileSync(path.join(ROOT_DIR, 'src/screens/ReporterDeskScreen.tsx'), 'utf8');
  const rssDesk = fs.readFileSync(path.join(ROOT_DIR, 'src/components/admin/RssManagementDesk.tsx'), 'utf8');

  assert.ok(appTsx.includes("if (currentRole === 'REPORTER') {\n      navigateToTab('reporter');") || appTsx.includes("if (currentRole === 'REPORTER')"), 'Clicking profile in REPORTER mode must open reporter desk');
  assert.ok(reporterScreen.includes('flex-wrap') && reporterScreen.includes('<span>मेरी प्रोफ़ाइल</span>'), 'Reporter tabs must wrap to 2 lines and simplify profile label');
  assert.equal(reporterScreen.includes('मेरी प्रोफ़ाइल व कॉइन'), false, 'Reporter profile tab must remove coin count');
  assert.ok(rssDesk.includes('स्पॉट सिंक (सभी फ़ीड्स)') && rssDesk.includes('वायर व आरएसएस समाचार हेडलाइंस'), 'RSS desk must move sync into mode bar and show compact headline list');

  const unlabeledWithDateline = `## CM Mohan Yadav Gujarat Visit: मुख्यमंत्री डॉ. मोहन यादव ने गुजरात का किया दौरा

**भोपाल (बीएनडब्ल्यू न्यूज़ डेस्क)।** डिजिटल डेस्क, भोपाल। मुख्यमंत्री डॉ. मोहन यादव ने 5 दिसंबर को गुजरात के बनासकांठा जिले के प्रवास के दौरान भारत बोवाइन ब्रीडिंग एंड रिसर्च सेंटर का भ्रमण किया।

उन्होंने कहा कि पशुपालन में आधुनिक तकनीक से किसानों की आय बढ़ेगी।`;
  const parsed = parseMasterNewsScript(unlabeledWithDateline);
  assert.equal(parsed.headline.startsWith('CM Mohan Yadav'), false, 'English slug prefix must be stripped from Devanagari headline');
  assert.ok(parsed.subheadline.length > 18 && !parsed.subheadline.endsWith('बीएनडब्ल्यू न्यूज़ डेस्क)'), 'Subheadline must skip dateline prefix');
});
