import { useEffect, useState } from 'react';
import { FONT_OPTIONS } from '../utils/constants';

/** Preloads every selectable bubble font at a representative size/weight so canvas text renders correctly on first paint. */
export function useFontsReady() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!('fonts' in document)) {
      setReady(true);
      return;
    }
    const loaders = FONT_OPTIONS.map((f) => document.fonts.load(`${f.weight} 48px ${f.stack}`).catch(() => {}));
    Promise.all(loaders).then(() => setReady(true));
  }, []);

  return ready;
}
