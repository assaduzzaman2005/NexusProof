"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileSearch, X } from "lucide-react";
import type { ReportInput } from "@/lib/auditPdf";
import type { PDFDocumentProxy } from "pdfjs-dist";

export function ReportTools(input: ReportInput) {
  const { bn, id } = input;
  const [reportBn, setReportBn] = useState(bn);
  const [file, setFile] = useState<Blob>();
  const [busy, working] = useState(false),
    [error, fail] = useState(false);
  const cached = useRef<{ key: string; pdf: Blob } | null>(null);
  const name = "NexusProof-" + id + "-" + (reportBn ? "bn" : "en") + ".pdf";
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
          : await (
              await import("@/lib/auditPdf")
            ).auditPdf({ ...input, bn: reportBn });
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
        {bn ? "PDF ভাষা" : "PDF"}
        <select
          disabled={busy}
          value={reportBn ? "bn" : "en"}
          aria-label={bn ? "রিপোর্টের ভাষা" : "PDF language"}
          onChange={(e) => setReportBn(e.target.value === "bn")}
        >
          <option value="en" lang="en">
            English
          </option>
          <option value="bn" lang="bn">
            বাংলা
          </option>
        </select>
      </label>
      <button disabled={busy} onClick={() => prepare(true)}>
        <FileSearch size={17} />
        {bn ? "PDF দেখুন" : "View PDF"}
      </button>
      <button
        disabled={busy}
        className="desk-primary"
        onClick={() => prepare(false)}
      >
        <Download size={17} />
        {bn ? "PDF ডাউনলোড" : "Download PDF"}
      </button>
      {busy && (
        <small role="status">
          {bn ? "রিপোর্ট তৈরি হচ্ছে…" : "Preparing report…"}
        </small>
      )}
      {error && (
        <small role="alert">
          {bn
            ? "PDF তৈরি হয়নি। প্রিন্ট ব্যবহার করুন।"
            : "PDF generation failed. Use Print."}
        </small>
      )}
      {file &&
        createPortal(
          <PdfViewer
            file={file}
            bn={bn}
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
  bn,
  name,
  close,
}: {
  file: Blob;
  bn: boolean;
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
      ref={dialog}
      aria-label={name}
      onCancel={close}
    >
      <div>
        <strong>{name}</strong>
        <a ref={downloadRef} download={name}>
          <Download size={17} />
          {bn ? "ডাউনলোড" : "Download"}
        </a>
        <button aria-label={bn ? "বন্ধ" : "Close"} onClick={close}>
          <X size={17} />
        </button>
      </div>
      <div>
        {bad ? (
          <p role="alert">
            {bn
              ? "প্রিভিউ পাওয়া যায়নি। PDF ডাউনলোড করুন।"
              : "Preview unavailable. Download the PDF."}
          </p>
        ) : !doc ? (
          <p role="status">{bn ? "অপেক্ষা করুন…" : "Loading…"}</p>
        ) : (
          <canvas ref={canvas} style={{ width: scale * 100 + "%" }} />
        )}
      </div>
      <div>
        <button disabled={page === 1} onClick={() => go(page - 1)}>
          {bn ? "আগের" : "Previous"}
        </button>
        {page} / {doc?.numPages ?? "…"}
        <button
          disabled={!doc || page === doc.numPages}
          onClick={() => go(page + 1)}
        >
          {bn ? "পরবর্তী" : "Next"}
        </button>
        <button
          aria-label="Zoom out"
          disabled={scale <= 1}
          onClick={() => zoom(scale - 0.5)}
        >
          −
        </button>
        <button
          aria-label="Zoom in"
          disabled={scale >= 3}
          onClick={() => zoom(scale + 0.5)}
        >
          +
        </button>
      </div>
    </dialog>
  );
}
