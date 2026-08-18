import React, { useState } from 'react';
import { Image as ImageIcon, AlignLeft, AlignCenter, AlignRight, Loader2 } from 'lucide-react';
import { ORIENTATIONS, FONT_OPTIONS } from '../utils/constants';
import { fileToBackgroundDataURL } from '../utils/fileHelpers';
import { useToast } from './Toast';

export default function StyleSettings({ style, setStyle }) {
  const [uploadingBg, setUploadingBg] = useState(false);
  const toast = useToast();

  async function handleBgImage(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    setUploadingBg(true);
    try {
      const dataURL = await fileToBackgroundDataURL(file);
      setStyle({ ...style, bgImage: dataURL });
    } catch (err) {
      console.error(err);
      toast.error(err?.message || 'Не удалось загрузить фон.');
    } finally {
      setUploadingBg(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="text-xs text-white/50 block mb-2">Формат видео</label>
        <div className="grid grid-cols-2 gap-2">
          {Object.values(ORIENTATIONS).map((o) => (
            <button
              key={o.id}
              onClick={() => setStyle({ ...style, orientation: o.id })}
              className={`text-xs rounded-lg px-2 py-2.5 border transition-colors ${
                style.orientation === o.id ? 'border-accent bg-accent/20 text-white' : 'border-white/10 text-white/60 hover:border-white/30'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-xs text-white/50 block mb-1 flex items-center gap-1">
          <ImageIcon size={12} /> Фон чата
        </label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={style.bgColor || '#222226'}
            onChange={(e) => setStyle({ ...style, bgColor: e.target.value, bgImage: null })}
            className="w-8 h-8 rounded cursor-pointer bg-transparent border border-white/10"
          />
          <label className="flex-1 text-xs text-center bg-panel border border-white/10 rounded-lg px-2 py-2 cursor-pointer hover:border-white/30 flex items-center justify-center gap-1.5">
            {uploadingBg && <Loader2 size={12} className="animate-spin" />}
            {uploadingBg ? 'Загрузка...' : 'Загрузить картинку'}
            <input type="file" accept="image/*" className="hidden" onChange={handleBgImage} disabled={uploadingBg} />
          </label>
          {style.bgImage && (
            <button className="text-xs text-white/40 hover:text-white/80 px-2" onClick={() => setStyle({ ...style, bgImage: null })}>
              сброс
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-white/5 pt-4">
        <label className="text-xs text-white/50 block mb-2">Шрифт текста сообщений</label>
        <select
          value={style.fontId}
          onChange={(e) => setStyle({ ...style, fontId: e.target.value })}
          className="w-full bg-panel border border-white/10 rounded-lg px-2 py-2 text-xs outline-none"
        >
          {FONT_OPTIONS.map((f) => (
            <option key={f.id} value={f.id} style={{ color: '#000' }}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs text-white/50 block mb-1">Выравнивание текста в баббле</label>
        <div className="flex rounded-lg overflow-hidden border border-white/10">
          {[
            { id: 'left', Icon: AlignLeft },
            { id: 'center', Icon: AlignCenter },
            { id: 'right', Icon: AlignRight },
          ].map(({ id, Icon }) => (
            <button
              key={id}
              onClick={() => setStyle({ ...style, textAlign: id })}
              className={`flex-1 flex items-center justify-center py-2 transition-colors ${
                style.textAlign === id ? 'bg-accent text-white' : 'text-white/50 hover:text-white/80'
              }`}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-xs text-white/50 block mb-1">
          Обводка текста: {style.textBorderWidth === 0 ? 'выключена' : `${style.textBorderWidth}px`}
        </label>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={12}
            value={style.textBorderWidth}
            onChange={(e) => setStyle({ ...style, textBorderWidth: Number(e.target.value) })}
            className="flex-1 accent-accent"
          />
          <input
            type="color"
            value={style.textBorderColor}
            onChange={(e) => setStyle({ ...style, textBorderColor: e.target.value })}
            disabled={style.textBorderWidth === 0}
            className="w-8 h-8 rounded cursor-pointer bg-transparent border border-white/10 disabled:opacity-30"
          />
        </div>
      </div>

      <div className="border-t border-white/5 pt-4">
        <label className="text-xs text-white/50 block mb-1">Размер текста: {style.fontSize}px</label>
        <input
          type="range"
          min={28}
          max={64}
          value={style.fontSize}
          onChange={(e) => setStyle({ ...style, fontSize: Number(e.target.value) })}
          className="w-full accent-accent"
        />
      </div>

      <div>
        <label className="text-xs text-white/50 block mb-1">
          Размер баббла — паддинг по горизонтали: {style.bubblePadX}px
        </label>
        <input
          type="range"
          min={12}
          max={70}
          value={style.bubblePadX}
          onChange={(e) => setStyle({ ...style, bubblePadX: Number(e.target.value) })}
          className="w-full accent-accent"
        />
      </div>

      <div>
        <label className="text-xs text-white/50 block mb-1">
          Размер баббла — паддинг по вертикали: {style.bubblePadY}px
        </label>
        <input
          type="range"
          min={8}
          max={50}
          value={style.bubblePadY}
          onChange={(e) => setStyle({ ...style, bubblePadY: Number(e.target.value) })}
          className="w-full accent-accent"
        />
        <p className="text-[11px] text-white/35 mt-1">
          Все бабблы в видео имеют одинаковый размер — паддинг задаёт этот размер. Если сообщение не
          помещается по высоте, размер его текста автоматически уменьшается (а очень длинный текст
          аккуратно обрежется многоточием) — размер самого баббла при этом не меняется.
        </p>
      </div>

      <div className="border-t border-white/5 pt-4">
        <label className="text-xs text-white/50 block mb-1">
          Скорость всех сообщений (коэффициент): ×{style.speed.toFixed(1)}
        </label>
        <input
          type="range"
          min={0.3}
          max={3}
          step={0.1}
          value={style.speed}
          onChange={(e) => setStyle({ ...style, speed: Number(e.target.value) })}
          className="w-full accent-accent"
        />
        <p className="text-[11px] text-white/35 mt-1">
          Один коэффициент ускоряет/замедляет показ сразу всех сообщений. Базовое время каждого всё ещё
          зависит от длины текста — этот множитель просто масштабирует его.
        </p>
      </div>
    </div>
  );
}
