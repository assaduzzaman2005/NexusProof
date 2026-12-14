"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileSearch, X } from "lucide-react";
import { SUPPORTED_LANGUAGES, type Language } from "@/lib/i18n";
import { reportLocale } from "@/lib/reportLocale";
import type { ReportInput } from "@/lib/auditPdf";
import type { PDFDocumentProxy } from "pdfjs-dist";

export function ReportTools({
  onLanguage,
  ...input
}: ReportInput & { onLanguage: (lang: Language) => void }) {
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
      <button disabled={busy} onClick={() => prepare(true)}>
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
    canvas = useRef<HTMLCanvasElement>(null);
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
  useEffect(() => {
    if (!doc) return;
    let cancelled = false,
      render: import("pdfjs-dist").RenderTask | undefined;
    (async () => {
      const p = await doc.getPage(page);
      if (cancelled) return;
      const el = canvas.current!,
        vp = p.getViewport({ scale: 2.2 });
      el.width = vp.width;
      el.height = vp.height;
      render = p.render({ canvas: el, viewport: vp });
      await render.promise;
      el.parentElement?.scrollTo(0, 0);
    })().catch(() => {
      if (!cancelled) fail(true);
    });
    return () => {
      cancelled = true;
      render?.cancel();
    };
  }, [doc, page]);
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
      <div>
        {bad ? (
          <p role="alert">{t.previewError}</p>
        ) : !doc ? (
          <p role="status">{t.view}…</p>
        ) : (
          <canvas ref={canvas} style={{ width: scale * 100 + "%" }} />
        )}
      </div>
      <div>
        <button disabled={bad || page === 1} onClick={() => go(page - 1)}>
          {t.prevPage}
        </button>
        <span role="status" dir="ltr">
          {page} / {doc?.numPages ?? "…"}
        </span>
        <button
          disabled={bad || !doc || page === doc.numPages}
          onClick={() => go(page + 1)}
        >
          {t.nextPage}
        </button>
        <button
          aria-label={t.m.zoomOut}
          disabled={bad || !doc || scale <= 1}
          onClick={() => zoom(scale - 0.5)}
        >
          −
        </button>
        <button
          aria-label={t.m.zoomIn}
          disabled={bad || !doc || scale >= 3}
          onClick={() => zoom(scale + 0.5)}
        >
          +
        </button>
      </div>
    </dialog>
  );
}
