// Pure canvas-drawing helpers for the "meme chat" visual style: bold
// outlined pill bubbles, circular avatars with a name label underneath,
// placed on the left or right depending on the character. A message is
// either text (rendered as a colored pill, see drawBubble) or a photo
// (rendered as a rounded-rect image, see drawImageBubble) — never both.
//
// Bubble HEIGHT is fixed — every message gets the same height (text
// bubbles are sized to comfortably fit BUBBLE_LINES lines at the
// configured font size; photo bubbles share that same fixed height), which
// is what lets chatEngine.js pack rows tightly together. Bubble WIDTH is
// adaptive: a text bubble hugs its own text (plus horizontal padding) up
// to a max cap, and a photo bubble is sized from the image's own aspect
// ratio at that same max cap, so short messages/portrait photos don't
// stretch across the whole frame. If a message's text doesn't fit within
// the width cap at the configured font size, the rendered font size
// automatically shrinks (down to MIN_FONT_SIZE) until it fits. Only if it
// still doesn't fit at the minimum size does the text get truncated with
// an ellipsis, as a last resort.
import { FONT_OPTIONS } from './constants';

const AVATAR_SIZE = 130;
const AVATAR_LABEL_GAP = 10;
const AVATAR_BLOCK_WIDTH = 190; // avatar + side padding reserved per row
const DEFAULT_PAD_X = 34;
const DEFAULT_PAD_Y = 24;
const LINE_HEIGHT_MULT = 1.18;
const OUTLINE_WIDTH_RATIO = 0.16; // bubble border thickness, relative to font size
const BUBBLE_LINES = 2; // every bubble is sized to hold exactly this many lines at the base font size
const MIN_FONT_SIZE = 16; // floor for the auto-shrink search
const FONT_STEP = 2; // px decrement per shrink attempt
const ELLIPSIS = '…';

function fontMeta(fontId) {
  return FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
}

function setBubbleFont(ctx, fontSize, fontId) {
  const meta = fontMeta(fontId);
  ctx.font = `${meta.weight} ${fontSize}px ${meta.stack}`;
}

/** Breaks a single "word" that alone is wider than maxWidth into hard chunks (long URLs, unbroken emoji strings, etc). */
function hardBreakWord(ctx, word, maxWidth) {
  const chunks = [];
  let current = '';
  for (const char of word) {
    const test = current + char;
    if (ctx.measureText(test).width > maxWidth && current) {
      chunks.push(current);
      current = char;
    } else {
      current = test;
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [word];
}

/** Word-wraps text to fit maxWidth, with NO line-count limit — used both directly and by the shrink-to-fit search below. */
function wrapTextUnbounded(ctx, text, maxWidth) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
      continue;
    }
    if (current) {
      lines.push(current);
      current = '';
    }
    if (ctx.measureText(word).width <= maxWidth) {
      current = word;
    } else {
      // The word alone is wider than the bubble (long URL/hashtag/emoji run) — hard-break it.
      const chunks = hardBreakWord(ctx, word, maxWidth);
      chunks.slice(0, -1).forEach((c) => lines.push(c));
      current = chunks[chunks.length - 1] || '';
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

/** Same as wrapTextUnbounded, but truncates to `maxLines` with a trailing ellipsis instead of overflowing. */
export function wrapText(ctx, text, maxWidth, maxLines) {
  const lines = wrapTextUnbounded(ctx, text, maxWidth);
  const cap = Math.max(1, maxLines);
  if (lines.length <= cap) return lines;

  const shown = lines.slice(0, cap);
  let last = shown[cap - 1];
  while (last.length > 0 && ctx.measureText(last + ELLIPSIS).width > maxWidth) {
    last = last.slice(0, -1);
  }
  shown[cap - 1] = (last || lines[cap - 1].slice(0, 1)) + ELLIPSIS;
  return shown;
}

/**
 * Pure numeric layout calc (no canvas measurement needed) — the fixed
 * HEIGHT every bubble in the video shares (so rows can be packed tightly),
 * plus the max width a bubble is allowed to grow to. Width itself is NOT
 * fixed — see drawBubble, which sizes each bubble to its own text (up to
 * this cap) so short messages don't stretch across the whole frame.
 */
export function computeBubbleBox(style, canvasWidth) {
  const padX = style.bubblePadX ?? DEFAULT_PAD_X;
  const padY = style.bubblePadY ?? DEFAULT_PAD_Y;
  const maxWidth = canvasWidth - AVATAR_BLOCK_WIDTH - 90;
  const lineHeight = style.fontSize * LINE_HEIGHT_MULT;
  const fixedHeight = BUBBLE_LINES * lineHeight + padY * 2;
  const avatarBlockHeight = AVATAR_SIZE + AVATAR_LABEL_GAP + 30;
  const blockHeight = Math.max(fixedHeight, avatarBlockHeight);
  return { maxWidth, fixedHeight, avatarBlockHeight, blockHeight, padX, padY };
}

/**
 * Finds the largest font size (base font size down to MIN_FONT_SIZE) at
 * which `text` wraps into at most BUBBLE_LINES lines within `innerWidth`.
 * Falls back to MIN_FONT_SIZE with an ellipsis-truncated line if even the
 * smallest size doesn't fit (extremely long messages).
 */
function fitTextToBubble(ctx, text, { innerWidth, baseFontSize, fontId }) {
  for (let fontSize = baseFontSize; fontSize >= MIN_FONT_SIZE; fontSize -= FONT_STEP) {
    setBubbleFont(ctx, fontSize, fontId);
    const lines = wrapTextUnbounded(ctx, text, innerWidth);
    if (lines.length <= BUBBLE_LINES) {
      return { fontSize, lines, lineHeight: fontSize * LINE_HEIGHT_MULT };
    }
  }
  setBubbleFont(ctx, MIN_FONT_SIZE, fontId);
  const lines = wrapText(ctx, text, innerWidth, BUBBLE_LINES);
  return { fontSize: MIN_FONT_SIZE, lines, lineHeight: MIN_FONT_SIZE * LINE_HEIGHT_MULT };
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Draws one pill-shaped, thick-outlined chat bubble. HEIGHT is fixed
 * (`box.fixedHeight`, same for every message, so rows pack tightly); WIDTH
 * is adaptive — sized to the message's own (possibly auto-shrunk) text plus
 * horizontal padding on each side, capped at `box.maxWidth` so it never
 * overflows the frame. This is what makes `bubblePadX` visible: it's the
 * breathing room around the actual text, not a fixed outer size.
 */
function drawBubble(ctx, { text, top, side, x, bubbleColor, textColor, canvasWidth, fontId, textAlign, textBorderWidth, textBorderColor, box }) {
  const { maxWidth, fixedHeight: height, padX } = box;

  const innerMaxWidth = maxWidth - padX * 2;
  const { fontSize, lines, lineHeight } = fitTextToBubble(ctx, text, { innerWidth: innerMaxWidth, baseFontSize: box.baseFontSize, fontId });

  // Size the bubble to the longest rendered line, not the wrap cap — a
  // short one-word message gets a short bubble, a message that needed the
  // full width still gets the full width. `setBubbleFont` already applied
  // the chosen fontSize via fitTextToBubble, so ctx.measureText below is
  // measuring at the right size.
  let longestLine = 0;
  for (const line of lines) longestLine = Math.max(longestLine, ctx.measureText(line).width);
  // A tiny minimum keeps very short texts ("Hi", "OK") from looking like a
  // squashed sliver rather than a proper pill.
  const minWidth = Math.min(maxWidth, height);
  const width = Math.min(maxWidth, Math.max(minWidth, longestLine + padX * 2));

  const bx = side === 'left' ? x : x - width;
  const radius = height / 2;
  const outline = Math.max(4, fontSize * OUTLINE_WIDTH_RATIO);

  ctx.save();
  ctx.fillStyle = bubbleColor;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = outline;
  ctx.lineJoin = 'round';
  roundedRectPath(ctx, bx + outline / 2, top + outline / 2, width - outline, height - outline, radius);
  ctx.fill();
  ctx.stroke();

  setBubbleFont(ctx, fontSize, fontId);
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  let anchorX;
  if (textAlign === 'left') {
    ctx.textAlign = 'left';
    anchorX = bx + padX;
  } else if (textAlign === 'right') {
    ctx.textAlign = 'right';
    anchorX = bx + width - padX;
  } else {
    ctx.textAlign = 'center';
    anchorX = bx + width / 2;
  }

  // The (possibly shrunk) text block is vertically centered inside the
  // fixed-height bubble, so a short one-line message sits in the middle of
  // the same box a two-line message fills edge-to-edge.
  const textBlockHeight = lines.length * lineHeight;
  const textTop = top + (height - textBlockHeight) / 2;

  lines.forEach((line, i) => {
    const ty = textTop + i * lineHeight;
    if (textBorderWidth > 0) {
      ctx.lineWidth = textBorderWidth;
      ctx.strokeStyle = textBorderColor || '#000000';
      ctx.strokeText(line, anchorX, ty);
    }
    ctx.fillStyle = textColor;
    ctx.fillText(line, anchorX, ty);
  });
  ctx.textAlign = 'left';
  ctx.restore();
}

/**
 * Draws a photo message: a rounded-rect (not a full pill — photos read
 * better with modest corners) image, cover-cropped to fill the box, with
 * the same thick black outline as text bubbles. HEIGHT is fixed (same as
 * text bubbles, so rows keep packing tightly); WIDTH comes from the
 * image's own aspect ratio, capped at `box.maxWidth`. While the image is
 * still loading (`img` is null), a plain placeholder square is drawn so
 * the layout doesn't collapse to zero width.
 */
function drawImageBubble(ctx, { img, top, side, x, box }) {
  const { maxWidth, fixedHeight: height } = box;
  const radius = Math.min(28, height * 0.16);
  const outline = 6;

  const minWidth = Math.min(maxWidth, height);
  const width = img && img.width && img.height ? Math.min(maxWidth, Math.max(minWidth, height * (img.width / img.height))) : height;

  const bx = side === 'left' ? x : x - width;

  ctx.save();
  roundedRectPath(ctx, bx + outline / 2, top + outline / 2, width - outline, height - outline, radius);
  ctx.save();
  ctx.clip();
  if (img) {
    // Cover-fit (crop overflow, no letterboxing) so the image always fills the box cleanly.
    const boxAspect = width / height;
    const imgAspect = img.width / img.height;
    let sx, sy, sw, sh;
    if (imgAspect > boxAspect) {
      sh = img.height;
      sw = sh * boxAspect;
      sx = (img.width - sw) / 2;
      sy = 0;
    } else {
      sw = img.width;
      sh = sw / boxAspect;
      sx = 0;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, bx, top, width, height);
  } else {
    ctx.fillStyle = '#3a3a42';
    ctx.fillRect(bx, top, width, height);
  }
  ctx.restore();

  roundedRectPath(ctx, bx + outline / 2, top + outline / 2, width - outline, height - outline, radius);
  ctx.lineWidth = outline;
  ctx.strokeStyle = '#000000';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  return width;
}

/** Draws the circular avatar (thick black ring) + bold caps name label below it. */
function drawAvatarBlock(ctx, { img, x, top, name, fallbackColor, fontId }) {
  const r = AVATAR_SIZE / 2;
  const cx = x + r;
  const cy = top + r;
  const meta = fontMeta(fontId);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  if (img) {
    ctx.drawImage(img, x, top, AVATAR_SIZE, AVATAR_SIZE);
  } else {
    ctx.fillStyle = fallbackColor || '#555';
    ctx.fillRect(x, top, AVATAR_SIZE, AVATAR_SIZE);
    ctx.fillStyle = '#fff';
    ctx.font = `${meta.weight} ${AVATAR_SIZE * 0.42}px ${meta.stack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name || '?').charAt(0).toUpperCase(), cx, cy + 2);
  }
  ctx.restore();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000000';
  ctx.stroke();
  ctx.restore();

  const label = (name || '').toUpperCase();
  ctx.save();
  ctx.font = `${meta.weight} 26px ${meta.stack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#000000';
  ctx.strokeText(label, cx, top + AVATAR_SIZE + AVATAR_LABEL_GAP);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, cx, top + AVATAR_SIZE + AVATAR_LABEL_GAP);
  ctx.restore();

  return AVATAR_SIZE + AVATAR_LABEL_GAP + 30;
}

/**
 * Draws one full message row (avatar+label on its side, bubble next to it).
 * Every bubble shares the same fixed HEIGHT (`computeBubbleBox`), but its
 * WIDTH adapts to its own content (text or photo). `rowTop` is the row's
 * animated top position (can be a float, can be outside the canvas while
 * entering/leaving — the caller clips). `opacity` (0..1) and `scale`
 * (around the row's own left/right edge) drive the pop-in appearance.
 */
export function drawMessageRow(ctx, { message, character, avatarImg, messageImg, rowTop, style, canvasWidth, opacity = 1, scale = 1 }) {
  const side = character.side === 'right' ? 'right' : 'left';
  const { fontId, textAlign, textBorderWidth, textBorderColor } = style;
  const box = { ...computeBubbleBox(style, canvasWidth), baseFontSize: style.fontSize };
  const { blockHeight, avatarBlockHeight } = box;
  const top = rowTop;
  const isImage = message.type === 'image';

  const margin = 40;

  ctx.save();
  ctx.globalAlpha = opacity;
  if (scale !== 1) {
    const cx = side === 'left' ? margin : canvasWidth - margin;
    const cy = top + blockHeight / 2;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }

  if (side === 'left') {
    const avatarX = margin;
    drawAvatarBlock(ctx, {
      img: avatarImg,
      x: avatarX,
      top: top + (blockHeight - avatarBlockHeight) / 2,
      name: character.name,
      fallbackColor: character.bubbleColor,
      fontId,
    });
    const bubbleTop = top + (blockHeight - box.fixedHeight) / 2;
    const bubbleX = avatarX + AVATAR_SIZE + 26;
    if (isImage) {
      drawImageBubble(ctx, { img: messageImg, top: bubbleTop, side: 'left', x: bubbleX, box });
    } else {
      drawBubble(ctx, {
        text: message.text,
        top: bubbleTop,
        side: 'left',
        x: bubbleX,
        bubbleColor: character.bubbleColor,
        textColor: character.textColor,
        canvasWidth,
        fontId,
        textAlign,
        textBorderWidth,
        textBorderColor,
        box,
      });
    }
  } else {
    const avatarX = canvasWidth - margin - AVATAR_SIZE;
    drawAvatarBlock(ctx, {
      img: avatarImg,
      x: avatarX,
      top: top + (blockHeight - avatarBlockHeight) / 2,
      name: character.name,
      fallbackColor: character.bubbleColor,
      fontId,
    });
    const bubbleTop = top + (blockHeight - box.fixedHeight) / 2;
    const bubbleX = avatarX - 26;
    if (isImage) {
      drawImageBubble(ctx, { img: messageImg, top: bubbleTop, side: 'right', x: bubbleX, box });
    } else {
      drawBubble(ctx, {
        text: message.text,
        top: bubbleTop,
        side: 'right',
        x: bubbleX,
        bubbleColor: character.bubbleColor,
        textColor: character.textColor,
        canvasWidth,
        fontId,
        textAlign,
        textBorderWidth,
        textBorderColor,
        box,
      });
    }
  }
  ctx.restore();
}

/** Fills the chat background: solid color or a cover-fit image. */
export function drawBackground(ctx, { bgColor, bgImg, width, height }) {
  ctx.fillStyle = bgColor || '#222226';
  ctx.fillRect(0, 0, width, height);
  if (bgImg) {
    const scale = Math.max(width / bgImg.width, height / bgImg.height);
    const w = bgImg.width * scale;
    const h = bgImg.height * scale;
    ctx.drawImage(bgImg, (width - w) / 2, (height - h) / 2, w, h);
  }
}
