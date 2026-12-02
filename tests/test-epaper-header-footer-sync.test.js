/**
 * End-to-End Verification Suite for E-Paper Sync, Top Header Positioning,
 * First/Inner/Last Page Header & Footer Roles, Story/Cover Image Rendering,
 * Auto-Adjust Engine, Header/Footer Studio Persistence, and Edition List Hydration.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';

import { GraphicRenderer } from '../src/services/graphicRenderer.ts';
import { BROADSHEET_CONSTANTS, clampToBounds } from '../src/utils/epaperLayout.ts';
import { LayoutAssistantEngine } from '../src/server/ai/layoutAssistant.js';
import { LocalJsonAdapter, FirestoreAdapter } from '../src/server/persistence/adapter.js';
import { handleApiRequest, setApiEngineAdapter, signToken } from '../src/server/apiEngine.js';

function createMockCanvasContext() {
  const drawOps = [];
  return {
    drawOps,
    font: '12px sans-serif',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    clip() {},
    fill() {},
    stroke() {},
    translate() {},
    scale() {},
    rotate() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    quadraticCurveTo() {},
    setLineDash() {},
    fillRect(x, y, width, height) {
      drawOps.push({ op: 'fillRect', x, y, width, height, fillStyle: this.fillStyle });
    },
    strokeRect(x, y, width, height) {
      drawOps.push({ op: 'strokeRect', x, y, width, height, strokeStyle: this.strokeStyle });
    },
    rect(x, y, width, height) {
      drawOps.push({ op: 'rect', x, y, width, height });
    },
    fillText(text, x, y) {
      drawOps.push({ op: 'fillText', text: String(text), x, y, fillStyle: this.fillStyle, font: this.font });
    },
    drawImage(img, ...args) {
      drawOps.push({ op: 'drawImage', img, args });
    },
    measureText(text) {
      const m = /(\d+(\.\d+)?)px/.exec(this.font || '12px');
      const fontSize = m ? parseFloat(m[1]) : 12;
      return { width: Number((String(text).length * fontSize * 0.62).toFixed(2)) };
    },
  };
}

function createCanvas() {
  const ctx = createMockCanvasContext();
  return {
    width: 0,
    height: 0,
    ctx,
    getContext: () => ctx,
  };
}

test('E-Paper Sync & Header/Footer/Photo/AutoAdjust Verification Suite', async (t) => {
  await t.test('1. Page 1 Header sits at TOP band (y = 16 < MARGIN_TOP_PT), never pushed down to 113.38 pt', () => {
    const canvas = createCanvas();
    const page = {
      id: 'p1',
      pageNumber: 1,
      gridColumns: 8,
      elements: [
        {
          id: 'el-masthead-top',
          elementType: 'MASTHEAD',
          colSpan: 8,
          bounds: { x: 42.52, y: 16, width: 847.56, height: 88 },
          customHeadline: 'ब्रेकिंग न्यूज़ वाला',
        },
      ],
    };

    GraphicRenderer.renderBroadsheetPage(canvas, page, { scale: 1.0, totalPages: 12 });
    const topClip = canvas.ctx.drawOps.find(
      (op) => op.op === 'rect' && Math.abs(op.x - 42.52) < 0.1 && Math.abs(op.y - 16) < 0.1
    );
    assert.ok(topClip, 'MASTHEAD element must render at y=16 at the top of Page 1');

    // Also verify clampToBounds allows MASTHEAD/HEADER at y=16 and FOOTER at bottom
    const clampedHeader = clampToBounds({ x: 42.52, y: 16, width: 847.56, height: 88 }, 932.6, 1474.0, false, 'MASTHEAD');
    assert.equal(clampedHeader.y, 16);

    const clampedFooter = clampToBounds({ x: 42.52, y: 1406, width: 847.56, height: 52 }, 932.6, 1474.0, false, 'FOOTER');
    assert.equal(clampedFooter.y, 1406);
  });

  await t.test('2. Page-Role Distinct Headers & Footers render differently across First Page, Inner Pages, and Last Page', () => {
    const c1 = createCanvas();
    const cMid = createCanvas();
    const cLast = createCanvas();

    GraphicRenderer.renderBroadsheetPage(c1, { id: 'p1', pageNumber: 1, pageTitle: 'प्रथम पृष्ठ', gridColumns: 8, elements: [] }, { totalPages: 12 });
    GraphicRenderer.renderBroadsheetPage(cMid, { id: 'p6', pageNumber: 6, pageTitle: 'राष्ट्रीय समाचार', gridColumns: 8, elements: [] }, { totalPages: 12 });
    GraphicRenderer.renderBroadsheetPage(cLast, { id: 'p12', pageNumber: 12, pageTitle: 'अंतिम पृष्ठ / विशेष परिशिष्ट', gridColumns: 8, elements: [] }, { totalPages: 12 });

    const p1Texts = c1.ctx.drawOps.filter((o) => o.op === 'fillText').map((o) => o.text).join(' | ');
    const pMidTexts = cMid.ctx.drawOps.filter((o) => o.op === 'fillText').map((o) => o.text).join(' | ');
    const pLastTexts = cLast.ctx.drawOps.filter((o) => o.op === 'fillText').map((o) => o.text).join(' | ');

    assert.ok(p1Texts.includes('प्रथम पृष्ठ'), 'First page must render first-page footer identity');
    assert.ok(pMidTexts.includes('पृष्ठ 6 / 12') && pMidTexts.includes('राष्ट्रीय समाचार'), 'Inner page must render common running folio');
    assert.ok(pLastTexts.includes('समापन एवं विशेष परिशिष्ट') && pLastTexts.includes('स्वामी, मुद्रक एवं प्रकाशक'), 'Last page must render distinct closing header and legal imprint footer');
  });

  await t.test('3. STORY element renders photo box & caption cleanly when imageUrl is attached', async () => {
    const canvas = createCanvas();
    const page = {
      id: 'p-story-img',
      pageNumber: 1,
      gridColumns: 3,
      elements: [
        {
          id: 'el-story-cover',
          elementType: 'STORY',
          colSpan: 1,
          bounds: { x: 42.52, y: 128, width: 271, height: 340 },
          customHeadline: 'मध्य प्रदेश में समर्थन मूल्य पर गेहूं पंजीयन शुरू',
          byline: 'भोपाल | राजेश पटेल',
          customBodyText: 'खाद्य एवं नागरिक आपूर्ति विभाग ने जारी किए दिशा-निर्देश।',
          imageUrl: '/media/uploads/sample-cover.jpg',
          caption: 'भोपाल कृषि केंद्र की तस्वीर',
          objectFit: 'contain',
        },
      ],
    };

    GraphicRenderer.renderBroadsheetPage(canvas, page, { scale: 1.0, totalPages: 12 });
    const texts = canvas.ctx.drawOps.filter((o) => o.op === 'fillText').map((o) => o.text).join(' | ');
    assert.ok(texts.includes('फोटो लोड हो रहा है') || canvas.ctx.drawOps.some((o) => o.op === 'drawImage'), 'Story box must allocate & draw image area when imageUrl is set');
    assert.ok(texts.includes('भोपाल कृषि केंद्र की तस्वीर'), 'Story box must render image caption');

    // Verify compact 116pt-tall 1-col STORY box (like 271x116) ALSO renders its photo!
    const compactCanvas = createCanvas();
    const compactPage = {
      id: 'p1-compact',
      pageNumber: 1,
      gridColumns: 3,
      elements: [
        {
          id: 'el-compact-story',
          elementType: 'STORY',
          colSpan: 1,
          bounds: { x: 45, y: 128, width: 271, height: 116 },
          customHeadline: 'मध्य प्रदेश में समर्थन मूल्य पर गेहूं और चना उपार्जन हेतु 55 जिलों में पोर्टल पर पंजीयन शुरू',
          byline: 'भोपाल | राजेश पटेल',
          customBodyText: 'खाद्य एवं नागरिक आपूर्ति विभाग ने जारी किए दिशा-निर्देश। प्रदेश के 35 लाख से अधिक किसानों को लाभ।',
          imageUrl: '/media/uploads/sample-compact-cover.jpg',
        },
      ],
    };
    GraphicRenderer.renderBroadsheetPage(compactCanvas, compactPage, { scale: 1.0, totalPages: 12 });
    const compactTexts = compactCanvas.ctx.drawOps.filter((o) => o.op === 'fillText').map((o) => o.text).join(' | ');
    assert.ok(
      compactTexts.includes('लोडिंग') ||
        compactTexts.includes('फोटो लोड हो रहा है') ||
        compactCanvas.ctx.drawOps.some((o) => o.op === 'drawImage'),
      'Compact 116pt STORY box must also render attached photo slot instead of skipping it'
    );
    await GraphicRenderer.preloadPageImages(page);
  });

  await t.test('4. Auto-Adjust supports 1-8 columns, topHeaderBand=true places header at y=16, and API returns res.data.elements', async () => {
    const tmpFile = path.join(os.tmpdir(), `bnw-hf-test-${Date.now()}.json`);
    const adapter = new LocalJsonAdapter(tmpFile);

    try {
      setApiEngineAdapter(adapter);
      const result2Col = LayoutAssistantEngine.autoArrangeLayout({
        gridColumns: 2,
        pageType: 'FRONT_PAGE',
        hasMasthead: true,
        topHeaderBand: true,
        elements: [
          { id: 'h1', elementType: 'MASTHEAD', colSpan: 2, bounds: { width: 847.56, height: 88 } },
          { id: 's1', elementType: 'STORY', colSpan: 1, bounds: { width: 410, height: 240 } },
          { id: 's2', elementType: 'STORY', colSpan: 1, bounds: { width: 410, height: 240 } },
          { id: 'f1', elementType: 'FOOTER', colSpan: 2, bounds: { width: 847.56, height: 52 } },
        ],
      });

      assert.equal(result2Col.gridColumns, 2);
      const hdr = result2Col.elements.find((e) => e.elementType === 'MASTHEAD');
      const ftr = result2Col.elements.find((e) => e.elementType === 'FOOTER');
      assert.equal(hdr.bounds.y, 16);
      assert.ok(ftr.bounds.y > 1350, 'Footer should anchor near bottom edge');

      // Test API response contains both res.body.data.elements and res.body.elements
      const adminToken = signToken({ userId: 'usr-admin-1', id: 'usr-admin-1', role: 'MASTER_ADMIN', roles: ['MASTER_ADMIN'] });
      const mockReq = Readable.from([
        Buffer.from(JSON.stringify({
          gridColumns: 3,
          pageType: 'FRONT_PAGE',
          hasMasthead: true,
          topHeaderBand: true,
          elements: [{ id: 's1', elementType: 'STORY', bounds: { width: 270, height: 200 } }],
        })),
      ]);
      mockReq.url = '/api/v1/epaper/ai/auto-layout';
      mockReq.method = 'POST';
      mockReq.headers = {
        host: 'localhost',
        authorization: `Bearer ${adminToken}`,
      };
      let statusCode = 0;
      let rawBody = '';
      const mockRes = {
        setHeader() {},
        writeHead(code) { statusCode = code; },
        end(chunk) { rawBody = chunk ? chunk.toString() : ''; },
      };
      await handleApiRequest(mockReq, mockRes);
      const parsed = JSON.parse(rawBody);
      assert.equal(statusCode, 200);
      assert.equal(parsed.success, true);
      assert.ok(Array.isArray(parsed.data?.elements), 'apiClient expects res.data.elements');
      assert.ok(Array.isArray(parsed.elements), 'Legacy callers expect top-level res.elements');
      assert.equal(parsed.elements.find((e) => e.elementType === 'MASTHEAD')?.bounds?.y, 16);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  await t.test('5. Header & Footer Studio persistence + Edition Creation/Save Hydration (LocalJson + FirestoreAdapter)', async () => {
    const tmpFile = path.join(os.tmpdir(), `bnw-persist-test-${Date.now()}.json`);
    const localAdapter = new LocalJsonAdapter(tmpFile);

    try {
      // Save custom FOOTER template for LAST_PAGE
      const savedFooter = await localAdapter.saveEpaperHeaderTemplate({
        name: 'Custom Footer Night Edition',
        nameHi: 'रात्रि विशेषांक अंतिम पृष्ठ फुटर',
        type: 'CUSTOM',
        templateKind: 'FOOTER',
        targetPageRole: 'LAST_PAGE',
        heightPt: 56,
        backgroundColor: '#1E293B',
        hasTricolorRibbon: true,
        isDefault: true,
        elements: [],
      });
      assert.equal(savedFooter.templateKind, 'FOOTER');
      assert.equal(savedFooter.targetPageRole, 'LAST_PAGE');

      const footerList = await localAdapter.getEpaperHeaderTemplates({ templateKind: 'FOOTER', targetPageRole: 'LAST_PAGE' });
      assert.ok(footerList.some((f) => f.id === savedFooter.id), 'Saved footer must appear in filtered Studio query');

      // Create edition & verify role-assigned pages + visibility in list even when saved
      const created = await localAdapter.createEpaperEditionWithPages({
        title: 'भोपाल परीक्षण संस्करण',
        publicationDate: '2026-12-03',
        editionType: 'DAILY',
        districtId: 'dist-bhopal',
      });
      assert.equal(created.pages.length, 12);
      assert.equal(created.pages[0].customHeaderConfig?.targetPageRole, 'FIRST_PAGE');
      assert.equal(created.pages[5].headerTemplateId, 'hdr-minimal-03');
      assert.equal(created.pages[11].footerTemplateId, savedFooter.id);

      const listRes = await localAdapter.getEpaperEditions({ limit: 100 });
      assert.ok(listRes.editions.some((e) => e.id === created.edition.id), 'Created edition must appear in list');

      // Verify FirestoreAdapter hydration using a simulated cloud Firestore client
      const backingDocs = new Map();
      const mockFirestore = {
        collection(colName) {
          return {
            doc(docId) {
              return {
                async set(data) {
                  backingDocs.set(`${colName}/${docId}`, JSON.parse(JSON.stringify(data)));
                },
                async get() {
                  const d = backingDocs.get(`${colName}/${docId}`);
                  return { exists: Boolean(d), id: docId, data: () => d };
                },
                async delete() {
                  backingDocs.delete(`${colName}/${docId}`);
                },
              };
            },
            async get() {
              const prefix = `${colName}/`;
              const docs = [];
              for (const [k, v] of backingDocs.entries()) {
                if (k.startsWith(prefix)) {
                  docs.push({ id: k.slice(prefix.length), data: () => JSON.parse(JSON.stringify(v)) });
                }
              }
              return { docs };
            },
          };
        },
      };

      const writerFs = new FirestoreAdapter({ firestore: mockFirestore });
      const fsCreated = await writerFs.createEpaperEditionWithPages({
        title: 'क्लाउड परसिस्टेंस संस्करण',
        publicationDate: '2026-12-03',
        editionType: 'SPECIAL',
        totalPages: 4,
      });

      // Cold restart: fresh FirestoreAdapter instance reading from same Firestore backing store
      const readerFs = new FirestoreAdapter({ firestore: mockFirestore });
      const hydratedList = await readerFs.getEpaperEditions({ limit: 100 });
      assert.ok(
        hydratedList.editions.some((e) => e.id === fsCreated.edition.id),
        'Fresh FirestoreAdapter instance after restart MUST list previously created & saved E-Paper edition!'
      );
      const hydratedPages = await readerFs.getEpaperPagesByEditionId(fsCreated.edition.id);
      assert.equal(hydratedPages.length, 4, 'Fresh FirestoreAdapter instance MUST hydrate all saved edition pages');
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});
