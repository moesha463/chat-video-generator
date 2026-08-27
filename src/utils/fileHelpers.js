// Reading user-provided image files always goes through here so we validate
// type/size once and never let a huge upload silently bloat memory (a 12MP
// photo saved raw as a dataURL can be 15-20MB of JS-heap string, multiplied
// by every character avatar + the background — that's the kind of thing
// that makes the tab crawl or crash on lower-end devices).
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8MB upload limit
const ACCEPTED_TYPE_PREFIX = 'image/';

class ImageFileError extends Error {}

function assertValidImageFile(file) {
  if (!file) throw new ImageFileError('Файл не выбран.');
  if (!file.type || !file.type.startsWith(ACCEPTED_TYPE_PREFIX)) {
    throw new ImageFileError('Можно загружать только изображения (PNG, JPG, WEBP и т.д.).');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new ImageFileError(`Файл слишком большой (${(file.size / (1024 * 1024)).toFixed(1)}МБ). Максимум — 8МБ.`);
  }
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new ImageFileError('Не удалось прочитать файл.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImageFileError('Не удалось декодировать изображение — файл повреждён или это не изображение.'));
    img.src = src;
  });
}

/** Reads a File into a dataURL, center-cropped to a square (so it renders as a clean circle avatar). Validates type/size first. */
export async function fileToSquareDataURL(file, size = 256) {
  assertValidImageFile(file);
  const raw = await readAsDataURL(file);
  const img = await loadImage(raw);

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ImageFileError('Canvas недоступен в этом браузере.');
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/png');
}

/**
 * Reads a File into a dataURL for use as the chat background, downscaled so
 * its longest side never exceeds `maxDim`. Full-resolution photos (4K+)
 * would otherwise be stored and redrawn every single animation frame at
 * full size for no visual benefit, since the canvas itself tops out at
 * 1920px. Re-encoded as JPEG to keep the resulting dataURL compact.
 */
export async function fileToBackgroundDataURL(file, maxDim = 1920) {
  assertValidImageFile(file);
  const raw = await readAsDataURL(file);
  const img = await loadImage(raw);

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ImageFileError('Canvas недоступен в этом браузере.');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.88);
}

/**
 * Reads a File into a dataURL for use as a chat message photo, downscaled
 * so its longest side never exceeds `maxDim`. Keeps PNG format (so
 * transparent stickers/memes stay transparent); everything else is
 * re-encoded as JPEG to keep the resulting dataURL compact.
 */
export async function fileToMessageImageDataURL(file, maxDim = 1280) {
  assertValidImageFile(file);
  const raw = await readAsDataURL(file);
  const img = await loadImage(raw);

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ImageFileError('Canvas недоступен в этом браузере.');
  ctx.drawImage(img, 0, 0, w, h);

  const isPng = file.type === 'image/png';
  return isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.88);
}

export { ImageFileError };
