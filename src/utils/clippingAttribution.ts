/**
 * ई-पेपर समाचार कटिंग डाउनलोड — दर्शक बनाम संवाददाता हेडर/फुटर नियम इंजन
 *
 * सख्त नियम:
 * 1. दर्शक / आम पाठक (Viewer / Public User): किसी भी खबर को डाउनलोड करने पर
 *    केवल फिक्स "दर्शक / ई-पेपर अंतिम" हेडर-फुटर (ब्रांड पहचान सहित) लागू होगा।
 * 2. संवाददाता (Reporter):
 *    - यदि खबर स्वयं उसी संवाददाता ने बनाई है -> संवाददाता का व्यक्तिगत हेडर-फुटर
 *      (नाम, पहचान बैज, फ़ोटो, जिला) लागू होगा।
 *    - यदि खबर किसी अन्य संवाददाता या डेस्क की है -> सामान्य "दर्शक / ई-पेपर अंतिम"
 *      फिक्स हेडर-फुटर लागू होगा।
 */

import type { EpaperHeaderTemplateDoc, WhatsAppBrandKey } from '../types';

export interface ClippingStoryOwnership {
  id?: string;
  authorId?: string;
  reporterId?: string;
  reporterName?: string;
  authorName?: string;
  reporterBadge?: string;
  reporterAvatar?: string;
  districtName?: string;
}

export interface ClippingDownloadingUser {
  id?: string;
  role?: string;
  fullName?: string;
  name?: string;
  badgeNumber?: string;
  avatarUrl?: string;
}

export interface ResolvedClippingAttribution {
  mode: 'REPORTER_OWN' | 'USER_FINAL';
  showReporterPersonalCard: boolean;
  reporterName: string;
  reporterBadge: string;
  reporterAvatar?: string;
  attributionLabel: string;
  selectedHeaderTemplate?: EpaperHeaderTemplateDoc;
  selectedFooterTemplate?: EpaperHeaderTemplateDoc;
}

const REPORTER_ROLES = new Set([
  'REPORTER',
  'FIELD_REPORTER',
  'STRINGER',
  'DISTRICT_REPORTER',
  'BUREAU_CHIEF',
]);

function normalizeId(val?: string | null): string {
  return String(val || '').trim().toLowerCase();
}

export function isReporterOwnedStory(
  story: ClippingStoryOwnership | null | undefined,
  user: ClippingDownloadingUser | null | undefined
): boolean {
  if (!story || !user) return false;
  const userId = normalizeId(user.id);
  const storyReporterId = normalizeId(story.reporterId);
  const storyAuthorId = normalizeId(story.authorId);

  if (userId && (userId === storyReporterId || userId === storyAuthorId)) {
    return true;
  }

  const userName = normalizeId(user.fullName || user.name);
  const storyAuthor = normalizeId(story.reporterName || story.authorName);
  if (userName && storyAuthor && userName.length >= 3 && userName === storyAuthor) {
    return true;
  }

  return false;
}

export function resolveClippingHeaderFooterAttribution(params: {
  story?: ClippingStoryOwnership | null;
  currentUser?: ClippingDownloadingUser | null;
  brand?: WhatsAppBrandKey;
  availableTemplates?: EpaperHeaderTemplateDoc[];
}): ResolvedClippingAttribution {
  const { story, currentUser, brand = 'KHABRIDAS', availableTemplates = [] } = params;
  const roleUpper = String(currentUser?.role || '').toUpperCase();
  const isReporterAccount = REPORTER_ROLES.has(roleUpper);
  const ownsStory = isReporterAccount && isReporterOwnedStory(story, currentUser);

  const pickTemplate = (kind: 'HEADER' | 'FOOTER', mode: 'REPORTER_OWN' | 'USER_FINAL') => {
    const candidates = availableTemplates.filter((t) => {
      const tKind = t.templateKind || (t.id.startsWith('ftr-') ? 'FOOTER' : 'HEADER');
      if (tKind !== kind || t.isActive === false) return false;
      const tBrand = t.brand || 'SHARED';
      return tBrand === brand || tBrand === 'SHARED';
    });
    return (
      candidates.find((t) => t.audienceType === mode) ||
      candidates.find((t) => t.targetPageRole === 'WHATSAPP') ||
      candidates.find((t) => t.isDefault) ||
      candidates[0]
    );
  };

  if (ownsStory && currentUser) {
    const displayName =
      currentUser.fullName ||
      currentUser.name ||
      story?.reporterName ||
      story?.authorName ||
      'अधिकृत संवाददाता';
    const badge =
      currentUser.badgeNumber ||
      story?.reporterBadge ||
      (brand === 'KHABRIDAS' ? 'खबरीदास प्रतिनिधि' : 'बीएनडब्ल्यू रिपोर्टर');

    return {
      mode: 'REPORTER_OWN',
      showReporterPersonalCard: true,
      reporterName: displayName,
      reporterBadge: badge,
      reporterAvatar: currentUser.avatarUrl || story?.reporterAvatar,
      attributionLabel: 'संवाददाता विशेष क्रेडिट',
      selectedHeaderTemplate: pickTemplate('HEADER', 'REPORTER_OWN'),
      selectedFooterTemplate: pickTemplate('FOOTER', 'REPORTER_OWN'),
    };
  }

  // Default fixed Viewer / E-Paper Final Brand Header & Footer
  const defaultDeskName =
    brand === 'KHABRIDAS' ? 'खबरीदास की कलम ब्यूरो' : 'ब्रेकिंग न्यूज़ वाला डेस्क';
  const defaultBadge =
    brand === 'KHABRIDAS' ? 'आधिकारिक साप्ताहिक संस्करण' : 'आधिकारिक डिजिटल संस्करण';

  return {
    mode: 'USER_FINAL',
    showReporterPersonalCard: false,
    reporterName: defaultDeskName,
    reporterBadge: defaultBadge,
    reporterAvatar: undefined,
    attributionLabel: 'आधिकारिक ई-पेपर कटिंग',
    selectedHeaderTemplate: pickTemplate('HEADER', 'USER_FINAL'),
    selectedFooterTemplate: pickTemplate('FOOTER', 'USER_FINAL'),
  };
}
