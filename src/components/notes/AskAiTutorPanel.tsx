import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Loader2, MessageSquareText, RotateCcw, Send, Sparkles } from 'lucide-react';
import { askAiAboutTopic } from '../../services/notesService';
import type { AiTutorMessage } from '../../types';

const STARTER_PROMPTS = [
  'Explain this concept more simply.',
  'Give me another example.',
  'Explain this diagram.',
  'Why are we using this formula?',
  'Solve this problem step by step.',
  'Give me a GATE-level question.',
  'Explain the difference between these two concepts.',
];

interface AskAiTutorPanelProps {
  paperCode: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  subtopicName?: string;
  noteContextSummary: string;
}

/** Lightweight safe Markdown-like renderer for textbook teacher replies (no raw HTML injection). */
const FormattedTutorText: React.FC<{ text: string }> = ({ text }) => {
  const blocks = useMemo(() => {
    const out: Array<{ kind: 'code' | 'heading' | 'list' | 'para'; content: string; items?: string[] }> = [];
    const segments = text.split(/(```[\s\S]*?```)/g);
    for (const seg of segments) {
      if (seg.startsWith('```') && seg.endsWith('```')) {
        const inner = seg.replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/\n?```$/, '');
        out.push({ kind: 'code', content: inner });
        continue;
      }
      const lines = seg.split('\n');
      let listBuf: string[] = [];
      const flushList = () => {
        if (listBuf.length > 0) {
          out.push({ kind: 'list', content: '', items: [...listBuf] });
          listBuf = [];
        }
      };
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
          flushList();
          continue;
        }
        if (/^#{1,4}\s+/.test(line)) {
          flushList();
          out.push({ kind: 'heading', content: line.replace(/^#{1,4}\s+/, '') });
        } else if (/^([-*]|\d+\.)\s+/.test(line)) {
          listBuf.push(line.replace(/^([-*]|\d+\.)\s+/, ''));
        } else {
          flushList();
          out.push({ kind: 'para', content: line });
        }
      }
      flushList();
    }
    return out;
  }, [text]);

  const renderInline = (line: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((p, idx) => {
      if (p.startsWith('**') && p.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-[#242234]">
            {p.slice(2, -2)}
          </strong>
        );
      }
      if (p.startsWith('`') && p.endsWith('`')) {
        return (
          <code key={idx} className="px-1.5 py-0.5 rounded bg-[#F0EBFA] text-[#5B3CA6] font-mono text-[12px]">
            {p.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={idx}>{p}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#3F3C4F]">
      {blocks.map((b, i) => {
        if (b.kind === 'heading') {
          return (
            <h4 key={i} className="font-display text-sm font-semibold text-[#242234] pt-1">
              {b.content}
            </h4>
          );
        }
        if (b.kind === 'code') {
          return (
            <pre
              key={i}
              className="p-3.5 rounded-xl bg-white border border-[#E6E1F2] font-mono text-xs text-[#242234] overflow-x-auto leading-relaxed"
            >
              {b.content}
            </pre>
          );
        }
        if (b.kind === 'list' && b.items) {
          return (
            <ul key={i} className="space-y-1.5 pl-4 list-disc marker:text-[#9275D8]">
              {b.items.map((item, j) => (
                <li key={j}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{renderInline(b.content)}</p>;
      })}
    </div>
  );
};

export const AskAiTutorPanel: React.FC<AskAiTutorPanelProps> = ({
  paperCode,
  subjectName,
  chapterName,
  topicName,
  subtopicName,
  noteContextSummary,
}) => {
  const [messages, setMessages] = useState<AiTutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lastFailedRef = useRef<string | null>(null);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    setError(null);
    lastFailedRef.current = null;
    const userMsg: AiTutorMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: question,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const answer = await askAiAboutTopic({
        paperCode,
        subjectName,
        chapterName,
        topicName,
        subtopicName,
        noteContextSummary,
        history: messages,
        question,
      });
      setMessages([
        ...nextHistory,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: answer,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      lastFailedRef.current = question;
      setError(err instanceof Error ? err.message : 'Unable to reach the AI tutor right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable in some environments
    }
  };

  return (
    <section
      id="sec-ask-ai"
      className="bg-white border border-[#D8CCF2] rounded-2xl p-6 space-y-4 scroll-mt-20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EDE7FA] text-[#6E4FBC] flex items-center justify-center shrink-0">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-[#242234]">
              Still confused? Ask AI.
            </h2>
            <p className="text-xs text-[#777486] mt-0.5">
              Ask any doubt about <span className="text-[#242234] font-medium">{topicName}</span>. Your tutor remembers this topic&apos;s notes and explains step by step.
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6E1F2] bg-[#F8F7FC] hover:bg-[#EDE7FA] text-xs font-medium text-[#4C495C]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear chat
          </button>
        )}
      </div>

      {/* Quick Prompt Starters */}
      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void sendQuestion(prompt)}
            className="px-3 py-1.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] hover:border-[#9275D8] hover:bg-[#F0EBFA] text-xs text-[#3F3C4F] hover:text-[#242234] transition-colors disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Conversation Thread */}
      {messages.length > 0 && (
        <div className="space-y-3 pt-2 max-h-[520px] overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-2xl p-4 ${
                msg.role === 'user'
                  ? 'bg-[#EDE7FA] text-[#242234] ml-6 sm:ml-14'
                  : 'bg-[#F8F7FC] border border-[#E6E1F2] mr-2 sm:mr-8'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6E4FBC]">
                  {msg.role === 'assistant' && <Sparkles className="w-3 h-3" />}
                  {msg.role === 'user' ? 'You' : 'GateZ Tutor'}
                </span>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(msg.id, msg.text)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#777486] hover:text-[#242234]"
                  >
                    {copiedId === msg.id ? (
                      <>
                        <Check className="w-3 h-3 text-[#1E8259]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                )}
              </div>
              {msg.role === 'user' ? (
                <p className="text-sm text-[#242234] leading-relaxed">{msg.text}</p>
              ) : (
                <FormattedTutorText text={msg.text} />
              )}
            </div>
          ))}

          {loading && (
            <div className="rounded-2xl p-4 bg-[#F8F7FC] border border-[#E6E1F2] mr-8 flex items-center gap-2 text-xs text-[#6E4FBC]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Preparing a step-by-step explanation...
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#C03E3E]">
          <span>{error}</span>
          {lastFailedRef.current && (
            <button
              type="button"
              onClick={() => void sendQuestion(lastFailedRef.current!)}
              className="px-3 py-1 rounded-lg bg-white border border-[#F5C6C6] font-medium hover:bg-[#FFF5F5]"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(input);
        }}
        className="flex flex-col sm:flex-row gap-2.5 pt-1"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask a question about ${topicName}...`}
          disabled={loading}
          className="flex-1 px-4 py-2.5 rounded-xl border border-[#E6E1F2] bg-[#FCFBFE] focus:bg-white focus:border-[#9275D8] focus:outline-none text-sm text-[#242234] placeholder:text-[#9691A7]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6E4FBC] hover:bg-[#5E3FA9] text-white text-sm font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Ask Tutor
        </button>
      </form>
    </section>
  );
};
