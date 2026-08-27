import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Film, Loader2 } from 'lucide-react';
import { ORIENTATIONS } from '../utils/constants';
import { playScript, renderStaticFrame, getPlayableMessages } from '../utils/chatEngine';
import { recordVideo } from '../utils/videoExporter';
import { downloadBlob } from '../utils/saveFile';
import { useImageMap } from '../hooks/useImage';
import { useFontsReady } from '../hooks/useFontsReady';
import { useToast } from './Toast';

export default function PreviewPlayer({ messages, characters, style }) {
  const canvasRef = useRef(null);
  const cancelRef = useRef({ current: false });
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const fontsReady = useFontsReady();
  const toast = useToast();

  const orientation = ORIENTATIONS[style.orientation] || ORIENTATIONS.vertical;
  const charactersById = useMemo(() => Object.fromEntries(characters.map((c) => [c.id, c])), [characters]);
  const avatarSources = useMemo(() => Object.fromEntries(characters.map((c) => [c.id, c.avatar])), [characters]);
  const avatarImages = useImageMap(avatarSources);
  const bgSources = useMemo(() => ({ bg: style.bgImage }), [style.bgImage]);
  const bgImages = useImageMap(bgSources);
  const messageImageSources = useMemo(
    () => Object.fromEntries(messages.filter((m) => m.type === 'image' && m.image).map((m) => [m.id, m.image])),
    [messages]
  );
  const messageImages = useImageMap(messageImageSources);

  // Stop any in-flight animation/recording loop if this panel is ever unmounted mid-playback.
  useEffect(() => {
    return () => {
      cancelRef.current.current = true;
    };
  }, []);

  // Draw a static (non-animated) frame of the current script whenever settings change while not playing.
  useEffect(() => {
    if (isPlaying || isRecording) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = orientation.width;
    canvas.height = orientation.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      renderStaticFrame(ctx, { messages, characters: charactersById, style, avatarImages, messageImages, bgImage: bgImages.bg });
    } catch (err) {
      // A bad frame here would otherwise just be a silent blank canvas — surface it once via console
      // so it's debuggable, but don't spam a toast on every keystroke while editing.
      console.error('Preview render failed:', err);
    }
  }, [messages, characters, style, avatarImages, messageImages, bgImages, orientation.width, orientation.height, fontsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Validates the script and returns the playable subset, or null (with a toast explaining why) if nothing can be played. */
  function validateScript() {
    if (characters.length === 0) {
      toast.error('Добавьте хотя бы одного персонажа.');
      return null;
    }
    if (messages.length === 0) {
      toast.error('Добавьте хотя бы одно сообщение в сценарий.');
      return null;
    }
    const { playable, skippedNoCharacter, skippedEmpty } = getPlayableMessages(messages, charactersById);
    if (playable.length === 0) {
      toast.error('Нет сообщений, готовых к показу — проверьте, что текст/фото заполнены и персонаж не удалён.');
      return null;
    }
    if (skippedNoCharacter > 0) {
      toast.warning(`${skippedNoCharacter} сообщ. пропущено — персонаж был удалён.`);
    }
    if (skippedEmpty > 0) {
      toast.warning(`${skippedEmpty} пустых сообщений пропущено.`);
    }
    return playable;
  }

  async function handlePlay() {
    if (isPlaying) {
      cancelRef.current.current = true;
      setIsPlaying(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const playable = validateScript();
    if (!playable) return;

    canvas.width = orientation.width;
    canvas.height = orientation.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      toast.error('Не удалось получить контекст canvas для отрисовки.');
      return;
    }

    cancelRef.current = { current: false };
    setIsPlaying(true);
    try {
      await playScript({
        ctx,
        messages: playable,
        characters: charactersById,
        style,
        avatarImages,
        messageImages,
        bgImage: bgImages.bg,
        cancelRef: cancelRef.current,
      });
    } catch (err) {
      console.error(err);
      toast.error('Ошибка при воспроизведении предпросмотра: ' + (err?.message || 'неизвестная ошибка'));
    } finally {
      setIsPlaying(false);
    }
  }

  async function handleRecord() {
    if (isRecording || isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const playable = validateScript();
    if (!playable) return;

    canvas.width = orientation.width;
    canvas.height = orientation.height;
    cancelRef.current = { current: false };
    setIsRecording(true);
    setProgress(0);
    try {
      const { blob, mimeType } = await recordVideo({
        canvas,
        messages: playable,
        characters: charactersById,
        style,
        avatarImages,
        messageImages,
        bgImage: bgImages.bg,
        fps: 30,
        onProgress: setProgress,
        cancelRef: cancelRef.current,
      });
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      downloadBlob(blob, `chat-video.${ext}`);
      toast.success('Видео готово и сохранено на устройство.');
    } catch (err) {
      console.error(err);
      toast.error(err?.message || 'Не удалось записать видео. Рекомендуется Chrome/Edge последней версии.');
    } finally {
      setIsRecording(false);
    }
  }

  return (
    <div className="h-full flex flex-col p-4 gap-3">
      <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wide">Предпросмотр</h2>

      <div className="flex-1 flex items-center justify-center min-h-0">
        <div
          className="relative max-h-full max-w-full rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-black/50"
          style={{ aspectRatio: `${orientation.width} / ${orientation.height}`, height: '100%' }}
        >
          <canvas ref={canvasRef} width={orientation.width} height={orientation.height} className="w-full h-full object-cover bg-black" />
          {!fontsReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white/60 text-xs gap-2">
              <Loader2 size={14} className="animate-spin" /> Загрузка шрифтов...
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={handlePlay}
          disabled={isRecording}
          className="flex-1 flex items-center justify-center gap-2 bg-panel2 border border-white/10 hover:border-white/30 transition-colors rounded-xl py-2.5 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          {isPlaying ? 'Пауза' : 'Предпросмотр'}
        </button>
        <button
          onClick={handleRecord}
          disabled={isPlaying || isRecording}
          className="flex-1 flex items-center justify-center gap-2 bg-accent hover:bg-accent/80 transition-colors rounded-xl py-2.5 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isRecording ? <Loader2 size={16} className="animate-spin" /> : <Film size={16} />}
          {isRecording ? `${Math.round(progress * 100)}%` : 'Сгенерировать видео'}
        </button>
      </div>

      {isRecording && (
        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
          <div className="h-full bg-accent transition-all duration-150" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
    </div>
  );
}
