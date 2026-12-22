import React, { useMemo, useState } from 'react';
import { Bookmark, Search, Trash2 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { BookmarkItemType } from '../types';

const TABS: ['all' | BookmarkItemType, string][] = [
  ['all', 'All Saved'],
  ['topic', 'Topics'],
  ['pyq', 'PYQs'],
  ['question', 'Questions'],
  ['formula', 'Formulas'],
  ['note', 'Notes'],
];

export const BookmarksView: React.FC = () => {
  const bookmarks = useAppStore((s) => s.bookmarks);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);
  const setRoute = useAppStore((s) => s.setRoute);
  const openTopic = useAppStore((s) => s.openTopic);
  const profile = useAppStore((s) => s.profile);

  const [tab, setTab] = useState<'all' | BookmarkItemType>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookmarks.filter((b) => {
      if (tab !== 'all' && b.itemType !== tab) return false;
      if (q && !b.title.toLowerCase().includes(q) && !(b.snippet || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [bookmarks, tab, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#242234]">Bookmarks</h1>
        <p className="text-sm text-[#777486] mt-1">
          Quick revision library for your saved topics, formulas, PYQs, and notes across GATE {profile?.paperCode || 'CS'}.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E6E1F2] rounded-xl overflow-x-auto">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === id ? 'bg-[#EDE7FA] text-[#242234]' : 'text-[#777486] hover:text-[#242234]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#777486] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bookmarks..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E6E1F2] bg-white text-xs text-[#242234] focus:outline-none focus:border-[#9275D8]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#EDE7FA] text-[#9275D8] flex items-center justify-center mx-auto mb-3">
            <Bookmark className="w-5 h-5" />
          </div>
          <h2 className="font-display text-base font-semibold text-[#242234]">No bookmarks found</h2>
          <p className="text-sm text-[#777486] mt-1">
            Bookmark topics, formulas, or PYQs while studying to build your personal revision sheet.
          </p>
          <button
            type="button"
            onClick={() => setRoute('subjects')}
            className="mt-4 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium"
          >
            Browse Subjects
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((bm) => (
            <div key={bm.id} className="bg-white border border-[#E6E1F2] rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#777486]">
                  <span className="capitalize">
                    {bm.itemType} · {bm.subjectName || `GATE ${bm.paperCode}`}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove bookmark"
                    onClick={() =>
                      toggleBookmark({
                        itemType: bm.itemType,
                        itemId: bm.itemId,
                        title: bm.title,
                      })
                    }
                    className="text-[#777486] hover:text-[#C03E3E] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="font-display text-[15px] font-semibold text-[#242234] mt-2 leading-snug">
                  {bm.title}
                </h3>
                {bm.snippet && (
                  <p className="text-xs text-[#4C495C] mt-2 leading-relaxed font-mono bg-[#F8F7FC] p-3 rounded-lg">
                    {bm.snippet}
                  </p>
                )}
              </div>

              {(bm.itemType === 'topic' || bm.itemType === 'note') && (
                <button
                  type="button"
                  onClick={() => {
                    const topicId = bm.itemType === 'note' ? bm.itemId.replace(/^note_/, '') : bm.itemId;
                    const subjGuess = topicId.split('_').slice(0, 2).join('_');
                    openTopic(subjGuess, topicId, { mode: 'notes' });
                  }}
                  className="mt-4 self-start text-xs font-medium text-[#9275D8] hover:text-[#6E4FBC]"
                >
                  Open topic notes
                </button>
              )}
              {bm.itemType === 'pyq' && (
                <button
                  type="button"
                  onClick={() => setRoute('pyqs')}
                  className="mt-4 self-start text-xs font-medium text-[#9275D8] hover:text-[#6E4FBC]"
                >
                  Open in PYQ library
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
