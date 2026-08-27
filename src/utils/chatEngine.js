// Chat playback engine. Every new message enters from the BOTTOM of the
// frame and floats up into its row; every already-visible row glides
// upward by one slot to make room — from the very first message, not just
// once the window fills up. No typing indicator, no manual pauses, no
// voice-over — timing is fully automatic based on message length and the
// global speed coefficient.
//
// Row spacing is tight and derived directly from the bubble's fixed HEIGHT
// (width stays adaptive to each message's own text — see canvasDrawing.js):
// each row's height is exactly `blockHeight + ROW_GAP`, so bubbles sit
// close together instead of being spread evenly across the whole frame.
// How many messages fit on screen is therefore computed from that packed
// row height rather than a fixed per-orientation count.
import { ORIENTATIONS } from './constants';
import { drawBackground, drawMessageRow, computeBubbleBox } from './canvasDrawing';

const MARGIN = 30;
const ROW_GAP = 18; // px gap between consecutive message rows — the "closer together" spacing
const LERP = 0.18; // per-frame easing toward the target row position
const POP_DURATION = 320; // ms for the pop/fade-in of a freshly revealed message
const ENTER_OFFSET = 90; // px a message starts below its target row, so it visibly floats up from below the frame

/** How long (ms) a message stays on screen, based on the global speed coefficient. Text messages scale with length; image messages get a flat, comfortable viewing duration. */
export function computeDuration(message, speed = 1) {
  if (message.type === 'image') {
    return 2200 / (speed || 1);
  }
  const base = 900;
  const perChar = 42;
  const ms = base + (message.text?.length || 0) * perChar;
  return Math.min(6000, Math.max(1100, ms)) / (speed || 1);
}

function delay(ms, cancelRef) {
  return new Promise((resolve) => {
    const start = performance.now();
    function tick() {
      if (cancelRef?.current) return resolve();
      if (performance.now() - start >= ms) return resolve();
      requestAnimationFrame(tick);
    }
    tick();
  });
}

/**
 * Every bubble is the same fixed size (`computeBubbleBox`), so rows can be
 * packed tightly: row step = block height + a small constant gap. How many
 * rows actually fit in the frame is computed from that, rather than using
 * a fixed per-orientation count.
 */
function rowGeometry(style) {
  const orientation = ORIENTATIONS[style.orientation] || ORIENTATIONS.vertical;
  const { blockHeight } = computeBubbleBox(style, orientation.width);
  const rowStep = blockHeight + ROW_GAP;
  const availableHeight = orientation.height - MARGIN * 2;
  const visibleCount = Math.max(1, Math.floor((availableHeight + ROW_GAP) / rowStep));
  return { orientation, rowStep, rowTop: (row) => MARGIN + row * rowStep, visibleCount };
}

/**
 * Plays the full script onto `ctx`. Messages always enter from the bottom
 * slot and every earlier row shifts up by one to make room — this happens
 * from message #1 onward, so the chat always grows from the bottom, the
 * same way a real messenger does.
 *  - cancelRef: { current: boolean } — set true to stop playback early
 *  - onProgress(doneCount, total)
 */
export async function playScript({ ctx, messages, characters, style, avatarImages, messageImages, bgImage, cancelRef, onProgress }) {
  const { orientation, rowTop, visibleCount } = rowGeometry(style);
  let entries = []; // { message, character, row (target slot), y (animated px), popStart }
  let running = true;

  function render(now) {
    if (!running || cancelRef?.current) return;
    drawBackground(ctx, { bgColor: style.bgColor, bgImg: bgImage, width: orientation.width, height: orientation.height });

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, MARGIN - 10, orientation.width, orientation.height - MARGIN * 2 + 20);
    ctx.clip();

    for (const e of entries) {
      e.y += (rowTop(e.row) - e.y) * LERP;
      const pop = Math.min(1, (now - e.popStart) / POP_DURATION);
      drawMessageRow(ctx, {
        message: e.message,
        character: e.character,
        avatarImg: avatarImages[e.message.characterId] || null,
        messageImg: messageImages?.[e.message.id] || null,
        rowTop: e.y,
        style,
        canvasWidth: orientation.width,
        opacity: pop,
        scale: 0.82 + 0.18 * pop,
      });
    }
    ctx.restore();
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  for (let i = 0; i < messages.length; i++) {
    if (cancelRef?.current) break;
    const msg = messages[i];
    const character = characters[msg.characterId];
    if (!character) continue;

    const now = performance.now();

    // Every row present — including ones still animating in — glides up one
    // slot first; whatever falls above row 0 is dropped. The new message
    // always takes the bottom slot and floats up from below the frame.
    entries.forEach((e) => {
      e.row -= 1;
    });
    entries = entries.filter((e) => e.row > -1);

    const targetRow = visibleCount - 1;
    entries.push({
      message: msg,
      character,
      row: targetRow,
      y: rowTop(targetRow) + ENTER_OFFSET,
      popStart: now,
    });

    const duration = computeDuration(msg, style.speed);
    await delay(duration, cancelRef);
    onProgress?.(i + 1, messages.length);
  }

  running = false;
}

/** Draws a single non-animated frame — used for the idle/editing preview. Bottom-anchored, same as the live playback ends up. */
export function renderStaticFrame(ctx, { messages, characters, style, avatarImages, messageImages, bgImage }) {
  const { orientation, rowTop, visibleCount } = rowGeometry(style);
  drawBackground(ctx, { bgColor: style.bgColor, bgImg: bgImage, width: orientation.width, height: orientation.height });

  const { playable } = getPlayableMessages(messages, characters);
  const visible = playable.slice(-visibleCount);
  const startRow = visibleCount - visible.length;
  visible.forEach((msg, i) => {
    const character = characters[msg.characterId];
    if (!character) return;
    drawMessageRow(ctx, {
      message: msg,
      character,
      avatarImg: avatarImages[msg.characterId] || null,
      messageImg: messageImages?.[msg.id] || null,
      rowTop: rowTop(startRow + i),
      style,
      canvasWidth: orientation.width,
      opacity: 1,
      scale: 1,
    });
  });
}

export { ORIENTATIONS };

/**
 * Filters a script down to messages that can actually be rendered — a text
 * message needs non-empty text, an image message needs an attached image —
 * and the referenced character must still exist (a character can be
 * deleted while messages still point at its old id). Returns counts so the
 * caller can warn the user about what got skipped instead of silently
 * producing a shorter-than-expected video.
 */
export function getPlayableMessages(messages, characters) {
  let skippedNoCharacter = 0;
  let skippedEmpty = 0;
  const playable = messages.filter((m) => {
    if (!characters[m.characterId]) {
      skippedNoCharacter += 1;
      return false;
    }
    const ok = m.type === 'image' ? !!m.image : !!(m.text && m.text.trim());
    if (!ok) {
      skippedEmpty += 1;
      return false;
    }
    return true;
  });
  return { playable, skippedNoCharacter, skippedEmpty };
}
