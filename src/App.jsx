import React, { useCallback, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import LeftPanel from './components/LeftPanel';
import ScriptEditor from './components/ScriptEditor';
import PreviewPlayer from './components/PreviewPlayer';
import { ToastProvider, useToast } from './components/Toast';
import { DEFAULT_CHARACTERS, DEFAULT_STYLE, defaultMessages } from './utils/constants';

function AppContent() {
  const [characters, setCharactersState] = useState(DEFAULT_CHARACTERS);
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [messages, setMessages] = useState(() => defaultMessages(DEFAULT_CHARACTERS));
  const toast = useToast();

  // A character can be deleted while messages still reference it. Rather than
  // leaving those messages silently orphaned (they'd just vanish from the
  // video with no explanation), reassign them to the first remaining
  // character and tell the user what happened.
  const setCharacters = useCallback(
    (next) => {
      setCharactersState((prev) => {
        const nextArr = typeof next === 'function' ? next(prev) : next;
        const nextIds = new Set(nextArr.map((c) => c.id));
        const removed = prev.filter((c) => !nextIds.has(c.id));

        if (removed.length > 0 && nextArr.length > 0) {
          const fallback = nextArr[0];
          const removedIds = new Set(removed.map((c) => c.id));
          let reassignedCount = 0;
          setMessages((msgs) =>
            msgs.map((m) => {
              if (removedIds.has(m.characterId)) {
                reassignedCount += 1;
                return { ...m, characterId: fallback.id };
              }
              return m;
            })
          );
          if (reassignedCount > 0) {
            const names = removed.map((c) => c.name || 'Без имени').join(', ');
            toast.info(
              `Персонаж «${names}» удалён — ${reassignedCount} ${
                reassignedCount === 1 ? 'сообщение переписано' : 'сообщений переписано'
              } на «${fallback.name || 'Без имени'}».`
            );
          }
        }

        return nextArr;
      });
    },
    [toast]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0b0b0d] text-white overflow-hidden">
      <header className="flex items-center gap-2 px-5 py-3 border-b border-white/5 shrink-0">
        <MessageCircle size={20} className="text-accent" />
        <h1 className="text-sm font-semibold tracking-wide">Chat Video Generator</h1>
        <span className="text-xs text-white/30">— фейковые переписки в Shorts/Reels</span>
      </header>

      <div className="flex-1 grid grid-cols-[300px_1fr_380px] min-h-0">
        <aside className="border-r border-white/5 min-h-0 bg-[#101012]">
          <LeftPanel characters={characters} setCharacters={setCharacters} style={style} setStyle={setStyle} />
        </aside>

        <main className="min-h-0 bg-[#0d0d0f]">
          <ScriptEditor messages={messages} setMessages={setMessages} characters={characters} />
        </main>

        <aside className="border-l border-white/5 min-h-0 bg-[#101012]">
          <PreviewPlayer messages={messages} characters={characters} style={style} />
        </aside>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}
