/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Client-Side Quality-Preserving Video Compressor (Canvas + MediaRecorder)
 * Downscales only when larger than 1280px (720p HD) and encodes cleanly with VP8/VP9/MP4
 * so field reporters can send crisp videos at a much smaller size without server load.
 */

export interface VideoCompressionResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  wasCompressed: boolean;
}

export async function compressVideoPreservingQuality(
  inputFile: File,
  maxDimension = 1280,
  targetVideoBitsPerSecond = 1_200_000
): Promise<VideoCompressionResult> {
  const originalBytes = inputFile.size;

  // Skip tiny files (< 1.5 MB) or environments without MediaRecorder / Canvas
  if (
    typeof document === 'undefined' ||
    typeof MediaRecorder === 'undefined' ||
    originalBytes < 1.5 * 1024 * 1024
  ) {
    return {
      file: inputFile,
      originalBytes,
      compressedBytes: originalBytes,
      wasCompressed: false,
    };
  }

  const candidateMime = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ].find((mime) => {
    try {
      return MediaRecorder.isTypeSupported(mime);
    } catch {
      return false;
    }
  });

  if (!candidateMime) {
    return {
      file: inputFile,
      originalBytes,
      compressedBytes: originalBytes,
      wasCompressed: false,
    };
  }

  const objectUrl = URL.createObjectURL(inputFile);

  try {
    const video = document.createElement('video');
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('video metadata timeout')), 8000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('video metadata failed'));
      };
    });

    // Skip very long clips (> 120s) to avoid slow real-time re-encoding on mobile phones
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.duration > 120) {
      return {
        file: inputFile,
        originalBytes,
        compressedBytes: originalBytes,
        wasCompressed: false,
      };
    }

    let width = video.videoWidth || 1280;
    let height = video.videoHeight || 720;
    if (width > maxDimension || height > maxDimension) {
      const scale = Math.min(maxDimension / width, maxDimension / height);
      width = Math.max(2, Math.round((width * scale) / 2) * 2);
      height = Math.max(2, Math.round((height * scale) / 2) * 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        file: inputFile,
        originalBytes,
        compressedBytes: originalBytes,
        wasCompressed: false,
      };
    }

    const canvasStream = canvas.captureStream(30);
    // Preserve audio track if the browser exposes captureStream on HTMLVideoElement
    try {
      const videoStream = (video as any).captureStream?.() || (video as any).mozCaptureStream?.();
      if (videoStream) {
        videoStream.getAudioTracks().forEach((track: MediaStreamTrack) => {
          canvasStream.addTrack(track);
        });
      }
    } catch {
      // Proceed silently with video track if audio capture unavailable
    }

    const recorder = new MediaRecorder(canvasStream, {
      mimeType: candidateMime,
      videoBitsPerSecond: targetVideoBitsPerSecond,
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const recordingDone = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: candidateMime.split(';')[0] }));
      recorder.onerror = () => reject(new Error('MediaRecorder failed'));
    });

    recorder.start(250);
    await video.play();

    let rafId = 0;
    const drawFrame = () => {
      if (video.paused || video.ended) return;
      ctx.drawImage(video, 0, 0, width, height);
      rafId = requestAnimationFrame(drawFrame);
    };
    rafId = requestAnimationFrame(drawFrame);

    await new Promise<void>((resolve) => {
      const safetyTimer = window.setTimeout(resolve, Math.min(video.duration * 1000 + 3000, 125_000));
      video.onended = () => {
        window.clearTimeout(safetyTimer);
        resolve();
      };
    });

    cancelAnimationFrame(rafId);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const compressedBlob = await recordingDone;
    canvasStream.getTracks().forEach((t) => t.stop());

    // Keep original if compressed version isn't actually smaller
    if (!compressedBlob.size || compressedBlob.size >= originalBytes * 0.95) {
      return {
        file: inputFile,
        originalBytes,
        compressedBytes: originalBytes,
        wasCompressed: false,
      };
    }

    const ext = candidateMime.includes('mp4') ? 'mp4' : 'webm';
    const baseName = inputFile.name.replace(/\.[^/.]+$/, '');
    const compressedFile = new File([compressedBlob], `${baseName}-compressed.${ext}`, {
      type: compressedBlob.type,
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: compressedFile.size,
      wasCompressed: true,
    };
  } catch {
    return {
      file: inputFile,
      originalBytes,
      compressedBytes: originalBytes,
      wasCompressed: false,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
