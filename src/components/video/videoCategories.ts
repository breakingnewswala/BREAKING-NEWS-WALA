export const DEFAULT_VIDEO_CATEGORIES = [
  'मध्य प्रदेश',
  'हेल्थ',
  'पॉलिटिकल पॉडकास्ट विद ऋतुराज',
  'ब्रेकिंग न्यूज़',
  'इंटरव्यू व ग्राउंड रिपोर्ट',
  'देश-दुनिया',
  'राजनीति',
  'अपराध',
  'व्यापार',
  'खेल व मनोरंजन',
  'धर्म-संस्कृति',
  'पर्यटन',
];

export const VIDEO_CATEGORIES_STORAGE_KEY = 'bnw_video_categories_v1';

export function loadStoredVideoCategories(): string[] {
  try {
    const raw = localStorage.getItem(VIDEO_CATEGORIES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set([
            ...DEFAULT_VIDEO_CATEGORIES,
            ...parsed.map((c) => String(c || '').trim()).filter(Boolean),
          ])
        );
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_VIDEO_CATEGORIES;
}
