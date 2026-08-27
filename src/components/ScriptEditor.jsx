import React, { useRef, useState } from 'react';
import { Plus, Upload, Download, MessageSquareText } from 'lucide-react';
import MessageItem from './MessageItem';
import { useToast } from './Toast';
import { downloadBlob } from '../utils/saveFile';

const MAX_IMPORT_FILE_BYTES = 25 * 1024 * 1024; // 25MB — a text-only script is tiny, but exports can now embed photo dataURLs

export default function ScriptEditor({ messages, setMessages, characters }) {
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);
  const fileInputRef = useRef(null);
  const toast = useToast();

  function addMessage() {
    if (characters.length === 0) {
      toast.error('Сначала добавьте хотя бы одного персонажа.');
      return;
    }
    const lastId = messages[messages.length - 1]?.characterId;
    const lastIdx = characters.findIndex((c) => c.id === lastId);
    const next = characters[(lastIdx + 1 + characters.length) % characters.length] || characters[0];
    setMessages([...messages, { id: crypto.randomUUID(), characterId: next.id, type: 'text', text: '', image: null }]);
  }

  function updateMessage(id, updated) {
    setMessages(messages.map((m) => (m.id === id ? updated : m)));
  }

  function deleteMessage(id) {
    setMessages(messages.filter((m) => m.id !== id));
  }

  function handleDrop() {
    if (dragIndex === null || overIndex === null || dragIndex === overIndex) {
      setDragIndex(null);
      setOverIndex(null);
      return;
    }
    const next = [...messages];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(overIndex, 0, moved);
    setMessages(next);
    setDragIndex(null);
    setOverIndex(null);
  }

  function exportJSON() {
    if (messages.length === 0) {
      toast.warning('Сценарий пуст — нечего экспортировать.');
      return;
    }
    try {
      const enriched = messages.map((m) => ({
        characterId: m.characterId,
        speakerName: characters.find((c) => c.id === m.characterId)?.name || '',
        type: m.type === 'image' ? 'image' : 'text',
        text: m.text || '',
        image: m.type === 'image' ? m.image || null : null,
      }));
      const payload = JSON.stringify({ messages: enriched }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      downloadBlob(blob, 'script.json');
      toast.success('Сценарий экспортирован в script.json');
    } catch (err) {
      console.error(err);
      toast.error('Не удалось экспортировать сценарий: ' + (err?.message || 'неизвестная ошибка'));
    }
  }

  function importJSON(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file next time
    if (!file) return;

    if (!file.type.includes('json') && !file.name.endsWith('.json')) {
      toast.error('Выберите файл в формате .json.');
      return;
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      toast.error('Файл сценария слишком большой (максимум 5МБ).');
      return;
    }
    if (characters.length === 0) {
      toast.error('Сначала добавьте хотя бы одного персонажа — иначе импортированный сценарий не к кому будет привязать.');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => toast.error('Не удалось прочитать файл.');
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : parsed?.messages;
        if (!Array.isArray(list)) throw new Error('Ожидался массив сообщений или объект { messages: [...] }.');

        let skipped = 0;
        const imported = list
          .map((m) => {
            if (!m || typeof m !== 'object') {
              skipped += 1;
              return null;
            }
            const isImage = m.type === 'image';
            const text = String(m.text ?? '').trim();
            const image = isImage && typeof m.image === 'string' && m.image.startsWith('data:image/') ? m.image : null;
            if (isImage ? !image : !text) {
              skipped += 1;
              return null;
            }
            const byId = characters.find((c) => c.id === m.characterId);
            const byName = characters.find((c) => c.name === m.speakerName);
            return {
              id: crypto.randomUUID(),
              characterId: (byId || byName || characters[0]).id,
              type: isImage ? 'image' : 'text',
              text: isImage ? '' : text,
              image,
            };
          })
          .filter(Boolean);

        if (imported.length === 0) {
          toast.error('Файл не содержит ни одного корректного сообщения.');
          return;
        }

        setMessages(imported);
        toast.success(`Импортировано сообщений: ${imported.length}${skipped ? ` (пропущено пустых/некорректных: ${skipped})` : ''}`);
      } catch (err) {
        console.error(err);
        toast.error('Не удалось прочитать JSON — проверьте формат файла.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-white/5 flex items-center gap-2">
        <MessageSquareText size={16} className="text-white/50" />
        <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wide flex-1">Сценарий диалога</h2>
        <button
          onClick={() => fileInputRef.current?.click()}
          title="Импорт JSON"
          className="text-white/50 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/5"
        >
          <Upload size={16} />
        </button>
        <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={importJSON} />
        <button
          onClick={exportJSON}
          title="Экспорт JSON"
          className="text-white/50 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/5"
        >
          <Download size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto thin-scroll p-4 space-y-2">
        {messages.map((m, i) => (
          <div
            key={m.id}
            onDragOver={(e) => {
              e.preventDefault();
              setOverIndex(i);
            }}
          >
            <MessageItem
              message={m}
              index={i}
              characters={characters}
              onUpdate={(updated) => updateMessage(m.id, updated)}
              onDelete={() => deleteMessage(m.id)}
              isDragging={dragIndex === i}
              dragHandlers={{
                onDragStart: () => setDragIndex(i),
                onDragEnd: handleDrop,
              }}
            />
          </div>
        ))}
        {messages.length === 0 && (
          <div className="text-center text-white/30 text-sm py-10">Сценарий пуст — добавьте первое сообщение</div>
        )}
      </div>

      <div className="p-4 border-t border-white/5">
        <button
          onClick={addMessage}
          disabled={characters.length === 0}
          className="w-full flex items-center justify-center gap-2 bg-accent hover:bg-accent/80 transition-colors rounded-xl py-2.5 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus size={16} /> Добавить сообщение
        </button>
      </div>
    </div>
  );
}
