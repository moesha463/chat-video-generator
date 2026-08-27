import React, { useState } from 'react';
import { GripVertical, Trash2, AlertCircle, Type, Image as ImageIcon, X, Loader2 } from 'lucide-react';
import { fileToMessageImageDataURL } from '../utils/fileHelpers';
import { useToast } from './Toast';

// Keep in sync with BUBBLE_LINES/font-shrink behavior in canvasDrawing.js —
// this is just a rough character estimate to warn the user in the editor
// before they hit the point where text starts auto-shrinking/truncating.
const SOFT_WARN_LENGTH = 220;

export default function MessageItem({ message, index, characters, onUpdate, onDelete, dragHandlers, isDragging }) {
  const [uploading, setUploading] = useState(false);
  const toast = useToast();

  const speaker = characters.find((c) => c.id === message.characterId) || characters[0];
  const isImage = message.type === 'image';
  const text = message.text ?? '';
  const isEmpty = isImage ? !message.image : text.trim().length === 0;
  const isTooLong = !isImage && text.length > SOFT_WARN_LENGTH;

  function setType(type) {
    if (type === message.type) return;
    onUpdate({ ...message, type });
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    setUploading(true);
    try {
      const dataURL = await fileToMessageImageDataURL(file);
      onUpdate({ ...message, type: 'image', image: dataURL });
    } catch (err) {
      console.error(err);
      toast.error(err?.message || 'Не удалось загрузить изображение.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className={`bg-panel2 border rounded-xl p-3 flex gap-2 ${isDragging ? 'dragging' : ''} ${
        isEmpty ? 'border-amber-500/30' : 'border-white/5'
      }`}
      draggable
      {...dragHandlers}
    >
      <div className="flex flex-col items-center justify-center text-white/25 cursor-grab active:cursor-grabbing px-1">
        <GripVertical size={18} />
        <span className="text-[10px] mt-1">{index + 1}</span>
      </div>

      <div className="flex-1 space-y-2 min-w-0">
        <div className="flex items-center gap-2">
          <select
            value={speaker?.id || ''}
            onChange={(e) => onUpdate({ ...message, characterId: e.target.value })}
            className="text-xs rounded-lg border border-white/10 bg-panel px-2 py-1.5 outline-none"
            style={{ color: speaker?.bubbleColor }}
          >
            {characters.map((c) => (
              <option key={c.id} value={c.id} style={{ color: '#000' }}>
                {c.name || 'Без имени'}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg overflow-hidden border border-white/10 text-xs shrink-0">
            <button
              onClick={() => setType('text')}
              title="Текстовое сообщение"
              className={`flex items-center gap-1 px-2 py-1.5 transition-colors ${!isImage ? 'bg-accent text-white' : 'text-white/50 hover:text-white/80'}`}
            >
              <Type size={13} /> Текст
            </button>
            <button
              onClick={() => setType('image')}
              title="Сообщение с фото"
              className={`flex items-center gap-1 px-2 py-1.5 transition-colors ${isImage ? 'bg-accent text-white' : 'text-white/50 hover:text-white/80'}`}
            >
              <ImageIcon size={13} /> Фото
            </button>
          </div>

          <div className="flex-1" />
          {isEmpty && (
            <span title="Пустое сообщение будет пропущено при генерации" className="text-amber-400/80">
              <AlertCircle size={15} />
            </span>
          )}
          <button onClick={onDelete} title="Удалить" className="text-white/40 hover:text-red-400 transition-colors p-1">
            <Trash2 size={16} />
          </button>
        </div>

        {isImage ? (
          <div>
            {message.image ? (
              <div className="relative inline-block">
                <img src={message.image} alt="" className="max-h-32 rounded-lg border border-white/10 object-contain" />
                <button
                  onClick={() => onUpdate({ ...message, image: null })}
                  title="Убрать фото"
                  className="absolute -top-2 -right-2 bg-black/80 hover:bg-red-500/80 text-white rounded-full p-1 transition-colors"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <label
                className={`flex items-center justify-center gap-2 border border-dashed rounded-lg py-4 text-xs cursor-pointer transition-colors ${
                  isEmpty ? 'border-amber-500/40 text-amber-400/80 hover:border-amber-400' : 'border-white/15 text-white/50 hover:border-white/30'
                }`}
              >
                {uploading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Загрузка...
                  </>
                ) : (
                  <>
                    <ImageIcon size={14} /> Выбрать фото
                  </>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
              </label>
            )}
          </div>
        ) : (
          <textarea
            value={text}
            onChange={(e) => onUpdate({ ...message, text: e.target.value })}
            rows={2}
            className={`w-full bg-panel border rounded-lg px-3 py-2 text-sm outline-none resize-none ${
              isEmpty ? 'border-amber-500/40 focus:border-amber-400' : 'border-white/10 focus:border-accent'
            }`}
            placeholder="Текст сообщения..."
          />
        )}

        <div className="flex items-center justify-between text-[11px]">
          {isEmpty ? (
            <span className="text-amber-400/80">
              {isImage ? 'Без фото сообщение не попадёт в видео' : 'Пустое сообщение не попадёт в видео'}
            </span>
          ) : (
            <span />
          )}
          {!isImage && (
            <span className={isTooLong ? 'text-amber-400/80' : 'text-white/25'}>
              {text.length} символов{isTooLong ? ' — длинный текст будет обрезан в баббле' : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
