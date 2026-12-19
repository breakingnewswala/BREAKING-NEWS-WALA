# Website URL → RSS Feed → Review Queue & Home Feed (BREAKING NEWS WALA Core Rule)

> Adapted from the Master Web-to-RSS Core Rule strictly for **BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)**.
> All converted stories respect BNW's **Mandatory Editorial Review Gate** (`PENDING_REVIEW` / `समीक्षा कतार`) before public Home Feed publishing.

## 1. End-to-End Pipeline
1. **Admin UI (`वेब फ़ीड प्रबंधन → स्टेप 2: RSS फ़ीड सेट करें`)**:
   - User provides: `Channel Name`, `Website/Category URL`, `State`, `District (optional)`, and `Category`.
   - Frontend calls `POST /api/v1/rss/convert-url` with `{ url, channelName, stateName, districtId, district, category }`.
   - On success (`feedUrl` returned):
     1. Immediately persists the returned `feedUrl` + `originalUrl` into Active RSS Sources (`createSource`).
     2. Clears input fields and triggers background live sync (`syncSource`).
     3. Dispatches `window.dispatchEvent(new CustomEvent('bnw_feed_refresh_needed'))` so Review Queue & Home Feed update without manual reload.
   - For a **single article URL**, use **Step 1 (`त्वरित वेब लिंक`)** instead of Step 2.

## 2. Security & Input Validation (`POST /api/v1/rss/convert-url`)
- **SSRF Protection** via `SsrfValidator.validateUrl(url)`: allows only `http:`/`https:`, blocks loopback, private IPv4/IPv6 ranges, cloud metadata (`169.254.169.254`), `.local`, `.internal`.
- **Reject Individual Article URLs** (`isIndividualArticleUrl`): blocks `/article/`, `/story/`, `/detail/`, `/YYYY/MM/DD/`, `.html`/`.cms`/`.amp`/`.php` slugs with 4+ digits or 3+ hyphens, and `article_id=`/`story_id=`/`news_id=`/`post_id=`.

## 3. Native RSS Auto-Discovery vs. Deep Web Scraping
1. **Native RSS First**: Fetch HTML (`10s` timeout), check `<link type="application/rss+xml|atom+xml">` plus `/rss.xml`, `/feed`, `/rss` (`4.5s` timeout). Adopt directly **only if reachable AND contains `>= 10` items** (`isNativeFeed: true`).
2. **Deep Fallback**: Extract articles from HTML (`RssManager.extractHtmlMetadataAndArticles`), probe same-origin news sitemaps (`/news-sitemap.xml`, `/sitemap-news.xml`, `/sitemap_news.xml`, `/news_sitemap.xml`, `4.5s` timeout) if `< 25` items.
3. **Deduplication & Freshness**: Deduplicate by canonical URL + 40-char title key; drop stale articles older than **72 hours**; sort last **24 hours** first; require `>= 2` articles.
4. **No Blocking AI Rewrites During Conversion**: URL→RSS conversion must return fast (`< 10s`). Full AI rewriting runs on-demand in `समीक्षा कतार` via **`AI रीराइट करें`** (`/api/v1/ai/newsroom-rewrite`, `45s` client timeout).

## 4. Dynamic RSS 2.0 XML Endpoint (`GET /api/v1/rss/web-feed?feedId=...`)
- Generates `feedId = wf_<timestamp>_<3-byte-hex>`.
- Outputs valid UTF-8 RSS 2.0 XML with `<title>`, `<link>`, `<guid isPermaLink="true">`, `<description><![CDATA[...]]></description>`, `<category>`, `<pubDate>`, `<enclosure url="..." type="image/jpeg" />`.
- Strictly per-article thumbnails (never borrow another article's image).
- Caches in-memory for **5 minutes** (`?refresh=1` forces re-scrape) and serves `Content-Type: application/rss+xml; charset=utf-8`.

## 5. In-Process Sync Resolution (No Self-HTTP Deadlock)
- When `RssManager.syncSource()` encounters a source whose `feedUrl` contains `/api/v1/rss/web-feed?feedId=...`, it calls `refreshGeneratedWebRssFeed(...)` **directly in-process** instead of making an HTTP call to itself.
- Deduplicates against existing queue/article URLs and titles; never bypasses `PENDING_REVIEW` editorial verification.
