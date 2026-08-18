import React, { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { makeCharacter } from '../utils/constants';
import { fileToSquareDataURL } from '../utils/fileHelpers';
import { useToast } from './Toast';

function CharacterCard({ character, onChange, onDelete, canDelete, expanded, onToggle }) {
  const [uploading, setUploading] = useState(false);
  const toast = useToast();

  async function handleAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    setUploading(true);
    try {
      const dataURL = await fileToSquareDataURL(file);
      onChange({ ...character, avatar: dataURL });
    } catch (err) {
      console.error(err);
      toast.error(err?.message || 'Не удалось загрузить аватар.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="bg-panel2 rounded-xl border border-white/5 overflow-hidden">
      <button onClick={onToggle} className="w-full flex items-center gap-3 p-3 text-left">
        <div
          className="w-9 h-9 rounded-full overflow-hidden shrink-0 flex items-center justify-center border border-white/10"
          style={{ backgroundColor: character.avatar ? 'transparent' : character.bubbleColor }}
        >
          {character.avatar ? (
            <img src={character.avatar} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-white text-xs font-bold">{character.name?.[0]?.toUpperCase() || '?'}</span>
          )}
        </div>
        <span className="flex-1 text-sm font-medium truncate">{character.name || 'Без имени'}</span>
        <span className="text-[10px] text-white/40 uppercase">{character.side === 'right' ? 'справа' : 'слева'}</span>
        {expanded ? <ChevronUp size={16} className="text-white/40" /> : <ChevronDown size={16} className="text-white/40" />}
      </button>

      {expanded && (
        <div className="p-3 pt-0 space-y-3">
          <div className="flex items-center gap-3">
            <label className="relative cursor-pointer group shrink-0">
              <div
                className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center border border-white/10"
                style={{ backgroundColor: character.avatar ? 'transparent' : character.bubbleColor }}
              >
                {uploading ? (
                  <Loader2 size={16} className="animate-spin text-white/70" />
                ) : character.avatar ? (
                  <img src={character.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-white text-sm font-bold">{character.name?.[0]?.toUpperCase() || '?'}</span>
                )}
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatar} disabled={uploading} />
              <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[9px] text-white transition-opacity">
                фото
              </div>
            </label>
            <input
              className="flex-1 bg-panel border border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-accent"
              value={character.name}
              onChange={(e) => onChange({ ...character, name: e.target.value })}
              placeholder="Имя"
            />
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs text-white/50">Цвет</label>
              <input
                type="color"
                value={character.bubbleColor}
                onChange={(e) => onChange({ ...character, bubbleColor: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer bg-transparent border border-white/10"
              />
            </div>

            <div className="flex-1 flex rounded-lg overflow-hidden border border-white/10 text-xs">
              <button
                onClick={() => onChange({ ...character, side: 'left' })}
                className={`flex-1 py-1.5 transition-colors ${character.side === 'left' ? 'bg-accent text-white' : 'text-white/50'}`}
              >
                Слева
              </button>
              <button
                onClick={() => onChange({ ...character, side: 'right' })}
                className={`flex-1 py-1.5 transition-colors ${character.side === 'right' ? 'bg-accent text-white' : 'text-white/50'}`}
              >
                Справа
              </button>
            </div>

            {canDelete && (
              <button onClick={onDelete} title="Удалить персонажа" className="text-white/40 hover:text-red-400 p-1">
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CharacterPanel({ characters, setCharacters }) {
  const [expandedId, setExpandedId] = useState(characters[0]?.id ?? null);

  function updateCharacter(id, updated) {
    setCharacters(characters.map((c) => (c.id === id ? updated : c)));
  }

  function deleteCharacter(id) {
    setCharacters(characters.filter((c) => c.id !== id));
  }

  function addCharacter() {
    const nextSide = characters.length % 2 === 0 ? 'left' : 'right';
    const palette = ['#3aa3f5', '#3ad64a', '#f5a83a', '#e05fd0', '#f24747', '#8a5cf5'];
    const c = makeCharacter({ name: `Персонаж ${characters.length + 1}`, side: nextSide, bubbleColor: palette[characters.length % palette.length] });
    setCharacters([...characters, c]);
    setExpandedId(c.id);
  }

  return (
    <div className="space-y-2">
      {characters.map((c) => (
        <CharacterCard
          key={c.id}
          character={c}
          onChange={(updated) => updateCharacter(c.id, updated)}
          onDelete={() => deleteCharacter(c.id)}
          canDelete={characters.length > 1}
          expanded={expandedId === c.id}
          onToggle={() => setExpandedId(expandedId === c.id ? null : c.id)}
        />
      ))}
      <button
        onClick={addCharacter}
        className="w-full flex items-center justify-center gap-2 border border-dashed border-white/15 hover:border-white/30 text-white/50 hover:text-white/80 transition-colors rounded-xl py-2 text-sm"
      >
        <Plus size={15} /> Добавить персонажа
      </button>
    </div>
  );
}
