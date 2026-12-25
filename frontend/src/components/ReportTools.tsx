"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Download, FileSearch, X, ChevronUp, ChevronDown } from "lucide-react";
import { SUPPORTED_LANGUAGES, type Language } from "@/lib/i18n";
import { reportLocale } from "@/lib/reportLocale";
import type { ReportInput } from "@/lib/auditPdf";
import type { PDFDocumentProxy } from "pdfjs-dist";

export function ReportTools({
  onLanguage,
  onView,
  ...input
}: ReportInput & { onLanguage: (lang: Language) => void; onView?: () => void }) {
  const { bn, id } = input;
  const lang = input.lang ?? (bn ? "bn" : "en");
  const t = reportLocale(lang, input.data);
  const [file, setFile] = useState<Blob>();
  const [busy, working] = useState(false),
    [error, fail] = useState(false);
  const cached = useRef<{ key: string; pdf: Blob } | null>(null);
  const name = "NexusProof-" + id + "-" + lang + ".pdf";
  function download(pdf: Blob) {
    const link = document.createElement("a");
    link.download = name;
    link.href = URL.createObjectURL(pdf);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  async function prepare(preview: boolean) {
    working(true);
    fail(false);
    try {
      const key = name + input.data.hash;
      const pdf =
        cached.current?.key === key
          ? cached.current.pdf
          : await (await import("@/lib/auditPdf")).auditPdf(input);
      cached.current = { key, pdf };
      if (preview) setFile(pdf);
      else download(pdf);
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  return (
    <div className="report-tools">
      <label className="pdf-language">
        {t.locale}
        <select
          disabled={busy}
          value={lang}
          aria-label={t.locale}
          title={t.locale}
          onChange={(e) => onLanguage(e.target.value as Language)}
        >
          {SUPPORTED_LANGUAGES.map((x) => (
            <option key={x.code} value={x.code} lang={x.code}>
              {x.nativeName}
            </option>
          ))}
        </select>
      </label>
      <button disabled={busy} onClick={() => (onView ? onView() : prepare(true))}>
        <FileSearch size={17} />
        {t.view}
      </button>
      <button
        disabled={busy}
        className="desk-primary"
        onClick={() => prepare(false)}
      >
        <Download size={17} />
        {t.download}
      </button>
      {busy && <small role="status">{t.audit}…</small>}
      {error && (
        <small role="alert" lang={lang} dir="auto">
          {t.generationError}
        </small>
      )}
      {file &&
        createPortal(
          <PdfViewer
            file={file}
            lang={lang}
            t={t}
            name={name}
            close={() => setFile(undefined)}
          />,
          document.body,
        )}
    </div>
  );
}
function PdfViewer({
  file,
  lang,
  t,
  name,
  close,
}: {
  file: Blob;
  lang: Language;
  t: ReturnType<typeof reportLocale>;
  name: string;
  close: () => void;
}) {
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    reader = useRef<HTMLDivElement>(null);
  const [doc, set] = useState<PDFDocumentProxy>(),
    [page, go] = useState(1),
    [bad, fail] = useState(false),
    [scale, zoom] = useState(1);
  useEffect(() => {
    const box = dialog.current!;
    const url = URL.createObjectURL(file);
    downloadRef.current!.href = url;
    box.showModal();
    let disposed = false,
      task: import("pdfjs-dist").PDFDocumentLoadingTask | undefined;
    (async () => {
      const lib = await import("pdfjs-dist");
      lib.GlobalWorkerOptions.workerSrc = "/readers/pdf.worker.min.mjs";
      const data = await file.arrayBuffer();
      if (disposed) return;
      task = lib.getDocument({ data });
      const d = await task.promise;
      if (!disposed) set(d);
    })().catch(() => {
      if (!disposed) fail(true);
    });
    return () => {
      disposed = true;
      URL.revokeObjectURL(url);
      box.close();
      void task?.destroy();
    };
  }, [file]);
  function jump(number: number) {
    const box = reader.current;
    const sheet = box?.querySelector<HTMLElement>(`[data-sheet="${number}"]`);
    if (box && sheet)
      box.scrollTop +=
        sheet.getBoundingClientRect().top -
        box.getBoundingClientRect().top -
        12;
  }
  function resize(next: number) {
    const box = reader.current;
    if (!box) return;
    const center = (box.scrollTop + box.clientHeight / 2) / box.scrollHeight;
    flushSync(() => zoom(next));
    box.scrollTop = center * box.scrollHeight - box.clientHeight / 2;
  }
  const updatePage = useCallback(() => {
    const box = reader.current;
    if (!box || !doc) return;
    const first = box.querySelector<HTMLElement>("[data-sheet]");
    if (!first) return;
    const stride = first.offsetHeight + 16;
    const index = Math.floor((box.scrollTop + box.clientHeight / 2) / stride);
    go(Math.min(doc.numPages, index + 1));
  }, [doc]);
  useEffect(() => {
    if (!doc || !reader.current) return;
    const observer = new ResizeObserver(updatePage);
    observer.observe(reader.current);
    return () => observer.disconnect();
  }, [doc, updatePage]);
  return (
    <dialog
      className="pdf-reader"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      ref={dialog}
      aria-label={name}
      onCancel={close}
    >
      <div>
        <strong>{name}</strong>
        <a ref={downloadRef} download={name}>
          <Download size={17} />
          {t.download}
        </a>
        <button aria-label={t.closePreview} onClick={close}>
          <X size={17} />
        </button>
      </div>
      <div
        className="paper-scroll"
        ref={reader}
        onScroll={updatePage}
        tabIndex={0}
        aria-label={t.view}
      >
        {bad ? (
          <p role="alert">{t.previewError}</p>
        ) : !doc ? (
          <p role="status">{t.view}…</p>
        ) : (
          <section style={{ width: scale * 100 + "%" }}>
            {Array.from({ length: doc.numPages }, (_, i) => (
              <Sheet
                key={i}
                doc={doc}
                number={i + 1}
                label={t.m.page}
                error={t.previewError}
              />
            ))}
          </section>
        )}
      </div>
      <div>
        <button
          disabled={bad || page === 1}
          title={t.prevPage}
          aria-label={t.prevPage}
          onClick={() => jump(page - 1)}
        >
          <ChevronUp size={18} />
        </button>
        <span role="status" dir="ltr">
          {page} / {doc?.numPages ?? "…"}
        </span>
        <button
          disabled={bad || !doc || page === doc.numPages}
          title={t.nextPage}
          aria-label={t.nextPage}
          onClick={() => jump(page + 1)}
        >
          <ChevronDown size={18} />
        </button>
        <button
          title={t.m.zoomOut}
          aria-label={t.m.zoomOut}
          disabled={bad || !doc || scale <= 1}
          onClick={() => resize(scale - 0.5)}
        >
          −
        </button>
        <button
          title={t.m.zoomIn}
          aria-label={t.m.zoomIn}
          disabled={bad || !doc || scale >= 3}
          onClick={() => resize(scale + 0.5)}
        >
          +
        </button>
      </div>
    </dialog>
  );
}

// Reserve the A4 page box even when its bitmap is released far off screen.
function Sheet({
  doc,
  number,
  label,
  error,
}: {
  doc: PDFDocumentProxy;
  number: number;
  label: string;
  error: string;
}) {
  const sheet = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = sheet.current!;
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry.isIntersecting),
      { root: el.closest(".paper-scroll"), rootMargin: "120% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <article ref={sheet} data-sheet={number} aria-label={label + " " + number}>
      {near && <PageBitmap doc={doc} number={number} error={error} />}
    </article>
  );
}
function PageBitmap({
  doc,
  number,
  error,
}: {
  doc: PDFDocumentProxy;
  number: number;
  error: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [bad, fail] = useState(false);
  useEffect(() => {
    let cancelled = false,
      task: import("pdfjs-dist").RenderTask | undefined;
    const el = ref.current!;
    (async () => {
      const p = await doc.getPage(number);
      if (cancelled) return;
      const viewport = p.getViewport({ scale: 2.4 });
      el.width = viewport.width;
      el.height = viewport.height;
      task = p.render({ canvas: el, viewport });
      await task.promise;
    })().catch(() => {
      if (!cancelled) fail(true);
    });
    return () => {
      cancelled = true;
      task?.cancel();
      el.width = el.height = 0;
    };
  }, [doc, number]);
  return bad ? <p role="alert">{error}</p> : <canvas ref={ref} />;
}
