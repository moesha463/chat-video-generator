import React from 'react';
import { GripVertical, Trash2, AlertCircle } from 'lucide-react';

// Keep in sync with MAX_LINES in canvasDrawing.js — this is just a rough
// character estimate to warn the user in the editor before they hit the
// hard truncation that happens at render time.
const SOFT_WARN_LENGTH = 220;

export default function MessageItem({ message, index, characters, onUpdate, onDelete, dragHandlers, isDragging }) {
  const speaker = characters.find((c) => c.id === message.characterId) || characters[0];
  const text = message.text ?? '';
  const isEmpty = text.trim().length === 0;
  const isTooLong = text.length > SOFT_WARN_LENGTH;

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

        <textarea
          value={text}
          onChange={(e) => onUpdate({ ...message, text: e.target.value })}
          rows={2}
          className={`w-full bg-panel border rounded-lg px-3 py-2 text-sm outline-none resize-none ${
            isEmpty ? 'border-amber-500/40 focus:border-amber-400' : 'border-white/10 focus:border-accent'
          }`}
          placeholder="Текст сообщения..."
        />

        <div className="flex items-center justify-between text-[11px]">
          {isEmpty ? (
            <span className="text-amber-400/80">Пустое сообщение не попадёт в видео</span>
          ) : (
            <span />
          )}
          <span className={isTooLong ? 'text-amber-400/80' : 'text-white/25'}>
            {text.length} символов{isTooLong ? ' — длинный текст будет обрезан в баббле' : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
