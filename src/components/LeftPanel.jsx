import React, { useState } from 'react';
import { Users, Sliders } from 'lucide-react';
import CharacterPanel from './CharacterPanel';
import StyleSettings from './StyleSettings';

export default function LeftPanel({ characters, setCharacters, style, setStyle }) {
  const [tab, setTab] = useState('characters');

  return (
    <div className="h-full flex flex-col">
      <div className="flex border-b border-white/5 shrink-0">
        <button
          onClick={() => setTab('characters')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
            tab === 'characters' ? 'text-white border-b-2 border-accent' : 'text-white/40'
          }`}
        >
          <Users size={15} /> Персонажи
        </button>
        <button
          onClick={() => setTab('style')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
            tab === 'style' ? 'text-white border-b-2 border-accent' : 'text-white/40'
          }`}
        >
          <Sliders size={15} /> Оформление
        </button>
      </div>

      <div className="flex-1 overflow-y-auto thin-scroll p-4">
        {tab === 'characters' ? (
          <CharacterPanel characters={characters} setCharacters={setCharacters} />
        ) : (
          <StyleSettings style={style} setStyle={setStyle} />
        )}
      </div>
    </div>
  );
}
