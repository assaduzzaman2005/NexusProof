"use client";
import { useEffect, useRef, useState } from "react";
import {
  Files,
  ScanLine,
  FileCheck2,
  Pause,
  Play,
  SearchCheck,
  ArrowRight,
} from "lucide-react";
import type { Language } from "@/lib/i18n";
import "./evidence-flow.css";
const text: Record<Language, string> = {
  en: "How NexusProof works|Documents|Read text|Trace links|Review signals|Audit report|Pause|Play",
  bn: "NexusProof যেভাবে কাজ করে|নথি জমা|লেখা পাঠ|সম্পর্ক বিশ্লেষণ|ঝুঁকি যাচাই|অডিট রিপোর্ট|বিরতি|চালু করুন",
  ar: "كيف يعمل NexusProof|المستندات|قراءة النص|تتبع الروابط|مراجعة المؤشرات|تقرير التدقيق|إيقاف مؤقت|تشغيل",
  es: "Cómo funciona NexusProof|Documentos|Leer texto|Trazar vínculos|Revisar indicios|Informe|Pausar|Reproducir",
  fr: "Fonctionnement de NexusProof|Documents|Lecture|Relations|Indices|Rapport|Pause|Lecture",
  de: "So arbeitet NexusProof|Dokumente|Texterkennung|Verbindungen|Hinweise prüfen|Prüfbericht|Pause|Start",
  hi: "NexusProof कैसे काम करता है|दस्तावेज़|पाठ पढ़ना|संबंध|संकेतों की जाँच|ऑडिट रिपोर्ट|रोकें|चलाएँ",
  zh: "NexusProof 工作流程|文档|读取文本|追踪关系|核查信号|审计报告|暂停|播放",
  ja: "NexusProof の仕組み|書類|文字認識|関係の追跡|兆候の確認|監査報告|一時停止|再生",
};
function Loop() {
  return (
    <svg viewBox="0 0 64 64" width="58" height="58" fill="none" aria-hidden>
      <circle
        cx="32"
        cy="32"
        r="29"
        stroke="currentColor"
        strokeDasharray="2 5"
        opacity=".6"
      />
      <path
        d="M32 11 53 44H11Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        className="flow-bead"
        d="M32 11 53 44H11Z"
        pathLength="100"
        stroke="#ffd484"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="6 94"
      />
      {[
        [32, 11],
        [53, 44],
        [11, 44],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="5"
          fill="#112f3e"
          stroke="currentColor"
          strokeWidth="2.5"
        />
      ))}
    </svg>
  );
}
export function EvidenceFlow({ lang }: { lang: Language }) {
  const [title, ...labels] = text[lang].split("|");
  const [paused, pause] = useState(false);
  const [hidden, hide] = useState(true);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      hide(!entry.isIntersecting),
    );
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  const action = labels[paused ? 6 : 5];
  return (
    <section
      className="evidence-flow"
      ref={section}
      data-paused={hidden || paused}
      aria-label={title}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          aria-label={action}
          title={action}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </header>
      <ol>
        {[Files, ScanLine, Loop, SearchCheck, FileCheck2].map((Icon, i) => (
          <li key={i} style={{ "--step": i } as React.CSSProperties}>
            <div className="flow-orb">
              <Icon size={29} strokeWidth={1.65} aria-hidden />
              {i === 1 && <i />}
            </div>
            <span>{labels[i]}</span>
            {i !== 4 && (
              <div className="flow-track" aria-hidden>
                <b />
                <ArrowRight size={14} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
