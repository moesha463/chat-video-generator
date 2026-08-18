import { useEffect, useState } from 'react';

/** Loads a dataURL/URL into an HTMLImageElement, ready for ctx.drawImage. Returns null while loading or if src is falsy. */
export function useImage(src) {
  const [img, setImg] = useState(null);

  useEffect(() => {
    if (!src) {
      setImg(null);
      return;
    }
    const image = new Image();
    image.onload = () => setImg(image);
    image.src = src;
    return () => setImg(null);
  }, [src]);

  return img;
}

/**
 * Loads a map of { [id]: dataURL } into { [id]: HTMLImageElement|null }.
 * Used to preload every character's avatar for the canvas renderer.
 */
export function useImageMap(sourcesById) {
  const [images, setImages] = useState({});

  useEffect(() => {
    let cancelled = false;
    const entries = Object.entries(sourcesById || {});
    const next = {};
    let pending = entries.filter(([, src]) => src).length;

    if (pending === 0) {
      setImages({});
      return;
    }

    entries.forEach(([id, src]) => {
      if (!src) return;
      const image = new Image();
      image.onload = () => {
        if (cancelled) return;
        next[id] = image;
        pending -= 1;
        if (pending === 0) setImages({ ...next });
      };
      image.onerror = () => {
        pending -= 1;
        if (pending === 0) setImages({ ...next });
      };
      image.src = src;
    });

    return () => {
      cancelled = true;
    };
    // `sourcesById` is expected to be a memoized object from the caller (its
    // identity only changes when the underlying ids/avatars actually
    // change) — depending on the reference directly avoids re-serializing
    // potentially large base64 avatar strings on every render just to
    // build a dependency key.
  }, [sourcesById]); // eslint-disable-line react-hooks/exhaustive-deps

  return images;
}
