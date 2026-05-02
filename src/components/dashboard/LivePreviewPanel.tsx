/**
 * LivePreviewPanel
 *
 * Centering strategy: the scroll container is always wider than the scaled
 * page. We set an explicit left offset = (containerWidth - scaledPageWidth) / 2
 * calculated via ResizeObserver, so the page is always perfectly centered
 * regardless of zoom level or container size.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import type { PrintPage, Settings } from '../../types';
import { printEngine } from '../../services/printEngine';

export interface LivePreviewPanelProps {
  pages: PrintPage[];
  scale?: number;
  labCode: number;
  testDate?: string;
  isLoading?: boolean;
  settings?: Settings | null;
}

const A4_W = 794;
const A4_H = 1123;
const DEFAULT_ZOOM = 0.45;
const PAD = 24; // padding around the page

export const LivePreviewPanel: React.FC<LivePreviewPanelProps> = ({
  pages,
  testDate,
  isLoading = false,
  settings: settingsProp,
}) => {
  /* settings */
  const [internalSettings, setInternalSettings] = useState<Settings | null>(null);
  const settings = settingsProp !== undefined ? settingsProp : internalSettings;
  useEffect(() => {
    if (settingsProp !== undefined) return;
    window.electronAPI?.database.getSettings().then(setInternalSettings);
  }, [settingsProp]);

  /* zoom */
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);

  /* container width — tracked by ResizeObserver */
  const [containerW, setContainerW] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      setContainerW(entries[0].contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* 
    The page wrapper sits inside the scroll container.
    We position it with an explicit left margin so it's always centered:
      leftOffset = max(PAD, (containerW - scaledPageW) / 2)
    This works at any zoom level and any container width.
  */
  const scaledPageW = A4_W * zoom;
  const leftOffset  = containerW > 0
    ? Math.max(PAD, (containerW - scaledPageW) / 2)
    : PAD;

  /* iframe */
  const iframeRef   = useRef<HTMLIFrameElement>(null);
  const loadedRef   = useRef(false);
  const pendingRef  = useRef('');
  const lastHeadRef = useRef('');

  const inject = useCallback((html: string) => {
    if (!iframeRef.current || !loadedRef.current) { pendingRef.current = html; return; }
    const doc = iframeRef.current.contentDocument;
    if (!doc) return;
    try {
      if (!html) { doc.body.innerHTML = ''; return; }
      const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? '';
      const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? '';
      if (head && head !== lastHeadRef.current) { doc.head.innerHTML = head; lastHeadRef.current = head; }
      doc.body.innerHTML = body;
      setTimeout(() => {
        const h = doc.documentElement.scrollHeight;
        if (h > 0 && iframeRef.current) iframeRef.current.style.height = h + 'px';
      }, 60);
    } catch (e) { console.error('inject', e); }
  }, []);

  const onLoad = useCallback(() => {
    loadedRef.current = true;
    if (pendingRef.current) { inject(pendingRef.current); pendingRef.current = ''; }
  }, [inject]);

  useEffect(() => {
    if (!settings) return;
    if (!pages.length) { inject(''); return; }
    try {
      const pp = pages.map(p => ({
        ...p,
        footer: { ...p.footer, printDate: testDate || new Date().toISOString() },
      }));
      inject(printEngine.generatePrintHTML(pp, settings.reportTheme));
    } catch (e) { console.error('gen', e); }
  }, [pages, settings, testDate, inject]);

  /* drag-to-pan */
  const drag = useRef({ active: false, x: 0, y: 0, sl: 0, st: 0 });
  const [cur, setCur] = useState<'grab' | 'grabbing'>('grab');

  const onMD = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0 || !scrollRef.current) return;
    drag.current = {
      active: true, x: e.clientX, y: e.clientY,
      sl: scrollRef.current.scrollLeft, st: scrollRef.current.scrollTop,
    };
    setCur('grabbing');
    e.preventDefault();
  }, []);

  const onMM = useCallback((e: React.MouseEvent) => {
    if (!drag.current.active || !scrollRef.current) return;
    scrollRef.current.scrollLeft = drag.current.sl - (e.clientX - drag.current.x);
    scrollRef.current.scrollTop  = drag.current.st - (e.clientY - drag.current.y);
  }, []);

  const onMU = useCallback(() => { drag.current.active = false; setCur('grab'); }, []);

  const onDoubleClick = useCallback(() => {
    setZoom(prev => prev === 1.0 ? DEFAULT_ZOOM : 1.0);
  }, []);

  const isEmpty = pages.length === 0;

  if (isLoading) return (
    <div className="h-full flex flex-col bg-gray-200">
      <div className="p-4 bg-white border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800">Live Preview</h2>
      </div>
      <div className="flex-1 flex items-center justify-center text-gray-500">Loading…</div>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-gray-200">

      {/* header */}
      <div className="px-4 py-3 bg-white border-b border-gray-200 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-base font-semibold text-gray-800">Live Preview</h2>
            <p className="text-xs text-gray-500">
              {isEmpty
                ? 'A4 Report Preview'
                : `${pages.length} page${pages.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          <span className="text-xs font-mono text-gray-400">{Math.round(zoom * 100)}%</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span>40%</span>
          <input
            type="range" min="0.4" max="1.2" step="0.05" value={zoom}
            onChange={e => setZoom(parseFloat(e.target.value))}
            className="flex-1 h-1 rounded-full appearance-none cursor-pointer"
            style={{ accentColor: '#3b82f6' }}
          />
          <span>120%</span>
        </div>
      </div>

      {/* body */}
      <div className="flex-1 relative overflow-hidden">

        {isEmpty && (
          <div className="absolute inset-0 z-10 bg-gray-200 flex items-center justify-center">
            <div className="text-center text-gray-500">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-sm">Select tests and enter data</p>
              <p className="text-xs mt-1">to see the report preview</p>
            </div>
          </div>
        )}

        <div
          ref={scrollRef}
          className="h-full overflow-auto bg-gray-200"
          style={{ cursor: cur }}
          onMouseDown={onMD}
          onMouseMove={onMM}
          onMouseUp={onMU}
          onMouseLeave={onMU}
          onDoubleClick={onDoubleClick}
        >
          {/*
            The page is positioned with an explicit left offset calculated from
            the real container width. This guarantees centering at any zoom.
            transformOrigin: 'top left' + explicit left offset = always centered.
          */}
          <div style={{
            paddingTop:    PAD + 'px',
            paddingBottom: PAD + 'px',
            paddingLeft:   leftOffset + 'px',
            paddingRight:  PAD + 'px',
            // Make the scroll content tall enough for the scaled page
            minHeight: (A4_H * zoom * Math.max(1, pages.length)) + PAD * 2 + 'px',
          }}>
            <div style={{
              width:           A4_W + 'px',
              height:          A4_H + 'px',
              transform:       `scale(${zoom})`,
              transformOrigin: 'top left',
              flexShrink:      0,
            }}>
              <iframe
                title="Live Print Preview"
                ref={iframeRef}
                srcDoc="<!DOCTYPE html><html><head></head><body></body></html>"
                style={{
                  width:           A4_W + 'px',
                  height:          A4_H + 'px',
                  border:          'none',
                  display:         'block',
                  backgroundColor: 'white',
                  pointerEvents:   'none',
                  boxShadow:       '0 2px 12px rgba(0,0,0,0.18)',
                }}
                onLoad={onLoad}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LivePreviewPanel;
