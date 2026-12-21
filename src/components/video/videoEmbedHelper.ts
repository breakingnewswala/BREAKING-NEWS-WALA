import type { VideoPostPlatform } from '../../types';

export interface ParsedVideoUrl {
  isValid: boolean;
  platform: VideoPostPlatform;
  embedUrl: string;
  originalUrl: string;
  videoId?: string;
  autoThumbnailUrl?: string;
  errorMessage?: string;
}

export function extractYouTubeVideoId(url?: string): string {
  if (!url) return '';
  try {
    const urlObj = new URL(url.trim());
    const host = urlObj.hostname.toLowerCase();
    if (host.includes('youtu.be')) {
      return urlObj.pathname.replace(/^\/+/, '').split('/')[0] || '';
    }
    if (urlObj.pathname.includes('/shorts/')) {
      return urlObj.pathname.split('/shorts/')[1]?.split('/')[0] || '';
    }
    if (urlObj.pathname.includes('/embed/')) {
      return urlObj.pathname.split('/embed/')[1]?.split('/')[0] || '';
    }
    return urlObj.searchParams.get('v') || '';
  } catch {
    return '';
  }
}

export function getAutoVideoThumbnail(post: { platform?: string; url?: string; embedUrl?: string; thumbnailUrl?: string }): string {
  if (post.thumbnailUrl && String(post.thumbnailUrl).trim()) return String(post.thumbnailUrl).trim();
  const ytId = extractYouTubeVideoId(post.url) || extractYouTubeVideoId(post.embedUrl);
  if (ytId) return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  return '';
}

export function isDirectVideoUrl(url?: string): boolean {
  const clean = String(url || '').trim().toLowerCase().split('?')[0];
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.m3u8');
}

export function parseVideoUrl(inputUrl: string): ParsedVideoUrl {
  const clean = (inputUrl || '').trim();
  if (!clean) {
    return {
      isValid: false,
      platform: 'DIRECT',
      embedUrl: '',
      originalUrl: clean,
      errorMessage: 'कृपया एक वैध वीडियो लिंक (URL) दर्ज करें।',
    };
  }

  try {
    const urlObj = new URL(clean);
    const host = urlObj.hostname.toLowerCase();

    // 1. Facebook Video / Reel / Watch / Share
    if (host.includes('facebook.com') || host.includes('fb.watch') || host.includes('fb.com')) {
      const encoded = encodeURIComponent(clean);
      return {
        isValid: true,
        platform: 'FACEBOOK',
        embedUrl: `https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false&width=500`,
        originalUrl: clean,
      };
    }

    // 2. Instagram Reel / Post / TV
    if (host.includes('instagram.com') || host.includes('instagr.am')) {
      let basePath = urlObj.pathname.replace(/\/+$/, '');
      if (basePath.endsWith('/embed/captioned')) {
        basePath = basePath.replace('/embed/captioned', '');
      } else if (basePath.endsWith('/embed')) {
        basePath = basePath.replace('/embed', '');
      }
      // Normalize /reels/<id> -> /reel/<id> (Instagram's embed endpoint expects singular /reel/)
      basePath = basePath.replace(/^\/reels\//i, '/reel/');
      return {
        isValid: true,
        platform: 'INSTAGRAM',
        embedUrl: `https://www.instagram.com${basePath}/embed/captioned/`,
        originalUrl: clean,
      };
    }

    // 3. YouTube (Supports standard, youtu.be, embed, and Shorts)
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      const videoId = extractYouTubeVideoId(clean);
      if (videoId) {
        return {
          isValid: true,
          platform: 'YOUTUBE',
          videoId,
          autoThumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&rel=0`,
          originalUrl: clean,
        };
      }
    }

    // Direct MP4 / WebM / HLS URL
    if (isDirectVideoUrl(clean)) {
      return {
        isValid: true,
        platform: 'DIRECT',
        embedUrl: clean,
        originalUrl: clean,
      };
    }

    // Unsupported platform link
    return {
      isValid: false,
      platform: 'DIRECT',
      embedUrl: '',
      originalUrl: clean,
      errorMessage: 'केवल Facebook, Instagram एवं YouTube वीडियो लिंक समर्थित हैं।',
    };
  } catch {
    return {
      isValid: false,
      platform: 'DIRECT',
      embedUrl: '',
      originalUrl: clean,
      errorMessage: 'अमान्य URL प्रारूप। कृपया https:// से प्रारंभ होने वाला पूरा लिंक दर्ज करें।',
    };
  }
}
