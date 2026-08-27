// Exports the animated chat as a downloadable, seekable video file.
//
// No audio track anymore (voice-over was removed), which simplifies this a
// lot: we just capture the canvas itself, no tab-audio permission dialogs.
//
// Browsers record WebM/MP4 as a live stream and only finalize duration
// metadata in some cases, which can make the resulting file "un-seekable"
// (scrubbing does nothing, shows duration as 0:00 or Infinity) in some
// players. We fix that two ways:
//  - Prefer 'video/mp4' when the browser supports recording it directly
//    (Chrome/Edge do) — these come out seekable already.
//  - For the 'video/webm' fallback, patch the file's duration header after
//    recording with `fix-webm-duration`, which is the standard fix for this
//    well-known MediaRecorder limitation.
import fixWebmDuration from 'fix-webm-duration';
import { ORIENTATIONS } from './constants';
import { playScript } from './chatEngine';

function pickMimeType() {
  const candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const type of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

/** Throws a friendly, specific error if this browser can't record canvas video at all. */
export function assertRecordingSupported(canvas) {
  if (!canvas || typeof canvas.captureStream !== 'function') {
    throw new Error('Этот браузер не умеет записывать canvas в видео (нет canvas.captureStream). Попробуйте Chrome или Edge.');
  }
  if (typeof window.MediaRecorder === 'undefined') {
    throw new Error('Этот браузер не поддерживает MediaRecorder. Попробуйте Chrome или Edge.');
  }
}

/**
 * Records the full chat playback to a video file.
 * @returns {Promise<{blob: Blob, mimeType: string}>}
 */
export async function recordVideo({ canvas, messages, characters, style, avatarImages, messageImages, bgImage, fps = 30, onProgress, cancelRef }) {
  assertRecordingSupported(canvas);

  let stream;
  try {
    stream = canvas.captureStream(fps);
  } catch (err) {
    throw new Error('Не удалось запустить захват видео с canvas: ' + (err?.message || err));
  }

  const mimeType = pickMimeType();
  const isWebm = !mimeType || mimeType.includes('webm');

  let recorder;
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 8_000_000 } : undefined);
  } catch (err) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Браузер отказался начать запись: ' + (err?.message || err));
  }

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const recordingDone = new Promise((resolve, reject) => {
    recorder.onstop = resolve;
    recorder.onerror = (e) => reject(e?.error || new Error('Ошибка записи MediaRecorder'));
  });

  try {
    recorder.start(250);
    const startedAt = performance.now();

    const total = messages.length || 1;
    await playScript({
      ctx: canvas.getContext('2d'),
      messages,
      characters,
      style,
      avatarImages,
      messageImages,
      bgImage,
      cancelRef,
      onProgress: (done) => onProgress?.(done / total),
    });

    const durationMs = performance.now() - startedAt;
    if (recorder.state !== 'inactive') recorder.stop();
    await recordingDone;

    let blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    if (blob.size === 0) {
      throw new Error('Запись получилась пустой — ни одного кадра не было захвачено. Попробуйте ещё раз.');
    }
    if (isWebm) {
      try {
        blob = await fixWebmDuration(blob, durationMs, { logger: false });
      } catch (err) {
        console.warn('Could not patch WebM duration metadata; file will still play but scrubbing may be limited.', err);
      }
    }

    return { blob, mimeType: mimeType || 'video/webm' };
  } finally {
    // Always release the capture stream's track, whether we succeeded, threw, or were cancelled —
    // otherwise every "Generate video" click leaks one more live canvas-capture track.
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        /* already stopped/errored, nothing to do */
      }
    }
    stream.getTracks().forEach((t) => t.stop());
  }
}

export { ORIENTATIONS };
