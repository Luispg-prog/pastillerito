import React, {useEffect, useRef, useState} from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {ChevronLeft, ChevronRight, Download} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  data: ArrayBuffer;
  fileName: string;
  zoom: number;
  rotation: number;
  onDownload: () => void;
}

export const PdfCanvasViewer: React.FC<PdfCanvasViewerProps> = ({
  data,
  fileName,
  zoom,
  rotation,
  onDownload,
}) => {
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<pdfjsLib.PDFDocumentLoadingTask | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const pageContainerRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setNumPages(0);
    setCurrentPage(1);

    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(data.slice(0)),
    });
    loadingTaskRef.current = loadingTask;

    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? `No se pudo renderizar el PDF (${err.message}).`
            : 'No se pudo abrir el documento PDF.'
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
      pdfDocRef.current = null;
    };
  }, [data]);

  useEffect(() => {
    let cancelled = false;
    const renderTasks: pdfjsLib.RenderTask[] = [];

    async function renderAllPages() {
      const doc = pdfDocRef.current;
      if (!doc || numPages === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const containerWidth = containerRef.current?.clientWidth
        ? Math.max(300, containerRef.current.clientWidth - 48)
        : 760;

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        if (cancelled) break;
        const canvas = canvasRefs.current.get(pageNum);
        if (!canvas) continue;

        const page = await doc.getPage(pageNum);
        if (cancelled) break;

        const unscaledViewport = page.getViewport({scale: 1, rotation});
        const fitScale = Math.min(1.6, containerWidth / unscaledViewport.width);
        const targetScale = fitScale * zoom;
        const viewport = page.getViewport({scale: targetScale, rotation});

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const task = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        renderTasks.push(task);

        try {
          await task.promise;
        } catch {
          // Ignore cancelled render tasks
        }
      }
    }

    renderAllPages();

    return () => {
      cancelled = true;
      for (const task of renderTasks) {
        try {
          task.cancel();
        } catch {
          // Ignore already completed render tasks
        }
      }
    };
  }, [numPages, zoom, rotation]);

  const scrollToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(numPages, pageNum));
    setCurrentPage(clamped);
    const el = pageContainerRefs.current.get(clamped);
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
        Renderizando páginas del PDF...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <p className="max-w-md text-sm font-semibold text-slate-800 dark:text-slate-200">
          {errorMsg}
        </p>
        <button
          type="button"
          onClick={onDownload}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Download className="h-4 w-4" />
          Descargar {fileName}
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex h-full flex-col">
      {numPages > 1 && (
        <div className="flex items-center justify-center gap-3 border-b border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => scrollToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 disabled:opacity-40 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            Página {currentPage} de {numPages}
          </span>
          <button
            type="button"
            onClick={() => scrollToPage(currentPage + 1)}
            disabled={currentPage >= numPages}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 disabled:opacity-40 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-auto bg-slate-200/70 p-4 sm:p-6 dark:bg-slate-950">
        <div className="mx-auto flex flex-col items-center gap-5">
          {Array.from({length: numPages}, (_, i) => i + 1).map((pageNum) => (
            <div
              key={pageNum}
              ref={(el) => {
                if (el) pageContainerRefs.current.set(pageNum, el);
                else pageContainerRefs.current.delete(pageNum);
              }}
              className="flex flex-col items-center"
            >
              <canvas
                ref={(el) => {
                  if (el) canvasRefs.current.set(pageNum, el);
                  else canvasRefs.current.delete(pageNum);
                }}
                className="rounded-lg bg-white shadow-md"
              />
              {numPages > 1 && (
                <span className="mt-2 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  Página {pageNum} / {numPages}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
