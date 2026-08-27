// Two output formats. How many message rows are kept on screen at once is
// now computed dynamically (chatEngine.js's rowGeometry) from the fixed
// bubble size + row gap, not a fixed count here — bubbles are all the same
// size, so however many actually fit tightly is however many show up.
export const ORIENTATIONS = {
  vertical: { id: 'vertical', label: 'Вертикальный 9:16', width: 1080, height: 1920 },
  horizontal: { id: 'horizontal', label: 'Горизонтальный 16:9', width: 1920, height: 1080 },
};

// Meme-chat bubble look — thick black outline + bold display font, to match
// the reference screenshot style. One shared look; only fill colors are
// customizable per character.
export const BUBBLE_FONT = '"Anton", "Arial Black", sans-serif';

// Selectable fonts for message bubbles + name labels. `stack` is the actual
// CSS font-family passed to canvas; `weight` lets thinner display fonts
// still read well when bold isn't available.
export const FONT_OPTIONS = [
  { id: 'anton', label: 'Anton (плакатный)', stack: '"Anton", "Arial Black", sans-serif', weight: 400 },
  { id: 'bangers', label: 'Bangers (комикс)', stack: '"Bangers", "Arial Black", sans-serif', weight: 400 },
  { id: 'oswald', label: 'Oswald (узкий)', stack: '"Oswald", "Arial Narrow", sans-serif', weight: 700 },
  { id: 'comic', label: 'Comic Neue (мультяшный)', stack: '"Comic Neue", "Comic Sans MS", cursive', weight: 700 },
  { id: 'impact', label: 'Impact', stack: '"Impact", "Arial Black", sans-serif', weight: 400 },
  { id: 'inter', label: 'Inter (обычный)', stack: '"Inter", system-ui, sans-serif', weight: 800 },
];

export function makeCharacter(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    name: 'Имя',
    avatar: null,
    bubbleColor: '#3aa3f5',
    textColor: '#ffffff',
    side: 'left', // 'left' | 'right' — which side of the screen this person's messages sit on
    ...overrides,
  };
}

export const DEFAULT_CHARACTERS = [
  makeCharacter({ name: 'Curry', bubbleColor: '#3aa3f5', textColor: '#ffffff', side: 'left' }),
  makeCharacter({ name: 'Draymond', bubbleColor: '#3ad64a', textColor: '#ffffff', side: 'right' }),
];

export const DEFAULT_STYLE = {
  orientation: 'vertical',
  bgColor: '#2b2b33',
  bgImage: null,
  fontSize: 44,
  fontId: 'anton',
  textAlign: 'center', // 'left' | 'center' | 'right'
  textBorderWidth: 3, // px, 0 disables the outline entirely
  textBorderColor: '#000000',
  bubblePadX: 34, // px, horizontal inner padding of the bubble
  bubblePadY: 24, // px, vertical inner padding of the bubble
  speed: 1, // coefficient: 0.5x = messages stay longer / enter slower pace, 2x = faster pacing
};

/** `type` is 'text' (default) or 'image'. Text messages use `text`; image messages use `image` (a dataURL) and ignore `text`. */
export function makeMessage(characterId, text) {
  return { id: crypto.randomUUID(), characterId, type: 'text', text, image: null };
}

export function makeImageMessage(characterId, image) {
  return { id: crypto.randomUUID(), characterId, type: 'image', text: '', image };
}

export function defaultMessages(characters) {
  const [a, b] = characters;
  return [
    makeMessage(a.id, 'Guys'),
    makeMessage(a.id, 'Please tell me this is real'),
    makeMessage(b.id, 'What happened?'),
  ];
}
