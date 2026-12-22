import React, { useEffect, useId, useState } from 'react';
import { Code2, Eye } from 'lucide-react';

let mermaidModulePromise: Promise<typeof import('mermaid').default> | null = null;
let mermaidInitialized = false;

async function getInitializedMermaid() {
  if (!mermaidModulePromise) {
    mermaidModulePromise = import('mermaid').then((mod) => mod.default);
  }
  const mermaid = await mermaidModulePromise;
  if (!mermaidInitialized) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: {
        fontFamily: '"DM Sans", system-ui, sans-serif',
        primaryColor: '#F0EBFA',
        primaryTextColor: '#242234',
        primaryBorderColor: '#9275D8',
        lineColor: '#6E4FBC',
        secondaryColor: '#F8F7FC',
        tertiaryColor: '#EAF6F0',
        edgeLabelBackground: '#FFFFFF',
        noteBkgColor: '#FDF4E7',
        noteTextColor: '#5E4115',
        noteBorderColor: '#E8C58E',
      },
    });
    mermaidInitialized = true;
  }
  return mermaid;
}

function sanitizeSvgMarkup(raw: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(raw, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg) return '';

  const blocked = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'link', 'meta', 'image'];
  for (const tag of blocked) {
    svg.querySelectorAll(tag).forEach((el) => el.remove());
  }

  const all = svg.querySelectorAll('*');
  all.forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on') || val.startsWith('javascript:') || val.startsWith('data:')) {
        el.removeAttribute(attr.name);
      }
    }
  });

  if (!svg.getAttribute('role')) svg.setAttribute('role', 'img');
  svg.style.maxWidth = '100%';
  svg.style.height = 'auto';
  return svg.outerHTML;
}

interface MermaidDiagramProps {
  title: string;
  caption?: string;
  type: 'mermaid' | 'svg' | 'ascii';
  code: string;
  walkthroughSteps?: string[];
}

export const MermaidDiagram: React.FC<MermaidDiagramProps> = React.memo(({
  title,
  caption,
  type,
  code,
  walkthroughSteps,
}) => {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [renderedSvg, setRenderedSvg] = useState<string>('');
  const [renderError, setRenderError] = useState<boolean>(false);
  const [showSource, setShowSource] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setRenderError(false);

    if (type === 'ascii') {
      setRenderedSvg('');
      return;
    }

    if (type === 'svg') {
      const safe = sanitizeSvgMarkup(code);
      if (safe) {
        setRenderedSvg(safe);
      } else {
        setRenderError(true);
      }
      return;
    }

    const renderMermaid = async () => {
      try {
        const mermaid = await getInitializedMermaid();
        const renderId = `gatez_mmd_${reactId}_${Date.now()}`;
        const { svg } = await mermaid.render(renderId, code);
        if (!cancelled) {
          setRenderedSvg(sanitizeSvgMarkup(svg));
        }
      } catch {
        if (!cancelled) {
          setRenderError(true);
          setRenderedSvg('');
        }
      }
    };

    void renderMermaid();
    return () => {
      cancelled = true;
    };
  }, [code, type, reactId]);

  const showCodeView = type === 'ascii' || showSource || renderError;

  return (
    <figure className="rounded-2xl border border-[#E6E1F2] bg-white overflow-hidden">
      <div className="px-5 py-3.5 bg-[#F8F7FC] border-b border-[#E6E1F2] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-semibold text-[#242234]">{title}</h4>
          {caption && <p className="text-xs text-[#777486] mt-0.5">{caption}</p>}
        </div>
        {type !== 'ascii' && !renderError && (
          <button
            type="button"
            onClick={() => setShowSource((s) => !s)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E6E1F2] bg-white hover:bg-[#F0EBFA] text-[11px] font-medium text-[#4C495C]"
          >
            {showSource ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
            {showSource ? 'View Diagram' : 'View Code'}
          </button>
        )}
      </div>

      <div className="p-5 bg-[#FCFBFE] overflow-x-auto">
        {!showCodeView && renderedSvg ? (
          <div
            className="flex justify-center min-w-[260px] [&_svg]:max-w-full [&_svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: renderedSvg }}
          />
        ) : !showCodeView && !renderedSvg ? (
          <div className="py-8 text-center text-xs text-[#777486]">Rendering diagram...</div>
        ) : (
          <div className="space-y-2">
            {renderError && type === 'mermaid' && (
              <p className="text-[11px] text-[#B86B14]">
                Showing structured blueprint view for this diagram.
              </p>
            )}
            <pre className="p-4 rounded-xl bg-white border border-[#E6E1F2] text-xs font-mono text-[#242234] leading-relaxed overflow-x-auto whitespace-pre">
              {code}
            </pre>
          </div>
        )}
      </div>

      {walkthroughSteps && walkthroughSteps.length > 0 && (
        <div className="px-5 py-3.5 bg-white border-t border-[#F0EDF8] space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E4FBC]">
            How to read this diagram
          </div>
          <ol className="space-y-1 text-xs text-[#3F3C4F]">
            {walkthroughSteps.map((step, i) => (
              <li key={i} className="flex gap-2 leading-relaxed">
                <span className="font-mono text-[#6E4FBC] shrink-0">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </figure>
  );
});

MermaidDiagram.displayName = 'MermaidDiagram';
