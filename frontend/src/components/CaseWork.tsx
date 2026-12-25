"use client";
import { useState, useSyncExternalStore } from "react";
import { appendStoredAuditEntry } from "@/lib/localCaseStore";
import type { Language } from "@/lib/i18n";
import { getAll9L } from "@/lib/uiAll9L";
import {
  ChevronDown,
  Copy,
  MessageSquare,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";

export type Investigation = {
  status: "pending" | "completed";
  note: string;
  updatedAt: string;
  comments?: { text: string; at: string }[];
};
export type LocalInvMap = Record<string, Investigation>;
const key = "nexusproof_case_investigations_v1",
  event = "nexusproof-case-change";
function snapshot() {
  try {
    return localStorage.getItem(key) || "{}";
  } catch {
    return "{}";
  }
}
function subscribe(fn: () => void) {
  window.addEventListener(event, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(event, fn);
    window.removeEventListener("storage", fn);
  };
}
export function readLocalInvestigations(raw = snapshot()): LocalInvMap {
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}
export function writeLocalInvestigations(map: LocalInvMap) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
    window.dispatchEvent(new Event(event));
    return true;
  } catch {
    return false;
  }
}
export function useInvestigation(id: string) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "{}");
  return readLocalInvestigations(raw)[id];
}
export function CaseWork({
  id,
  bn,
  lang,
  compact = false,
  initial,
}: {
  id: string;
  bn: boolean;
  lang?: Language;
  compact?: boolean;
  initial?: Investigation;
}) {
  const ui = getAll9L(lang ?? (bn ? "bn" : "en"));
  const current = useInvestigation(id) ?? initial;
  const done = current?.status === "completed";
  const [draft, edit] = useState("");
  const [message, notify] = useState("");
  const notes =
    current?.comments ??
    (current?.note ? [{ text: current.note, at: current.updatedAt }] : []);
  function save(toggle: boolean) {
    const text = draft.trim();
    if (!toggle && !text) return;
    const at = new Date().toISOString();
    const status = (toggle ? !done : done) ? "completed" : "pending";
    const next: Investigation = {
      status,
      note: text || current?.note || "",
      updatedAt: at,
      comments: text ? [...notes, { at, text }] : notes,
    };
    if (
      !writeLocalInvestigations({ ...readLocalInvestigations(), [id]: next })
    ) {
      notify(
        bn
          ? "সংরক্ষণ করা যায়নি। ব্রাউজারের জায়গা পরীক্ষা করুন।"
          : "Could not save. Check browser storage.",
      );
      return;
    }
    appendStoredAuditEntry(
      "INVESTIGATOR-WEB",
      toggle ? "CASE_INVESTIGATION_UPDATED" : "CASE_COMMENT",
      id,
      toggle ? status : "Comment added",
    );
    edit("");
    notify(bn ? "এই ব্রাউজারে সংরক্ষিত" : "Saved in this browser");
  }
  return (
    <div className="case-work" data-compact={compact}>
      <details>
        <summary>
          <MessageSquare size={16} />
          <span>
            {ui.commentsWord} ({notes.length})
          </span>
          <b data-done={done}>
            {done ? ui.statusDone : ui.statusOpen}
          </b>
          <ChevronDown size={15} />
        </summary>
        <div>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(id);
                notify(bn ? "কপি হয়েছে" : "Copied");
              } catch {
                notify(id);
              }
            }}
          >
            <Copy size={14} />
            {id}
          </button>
          {notes.map((n, i) => (
            <blockquote key={i}>
              <small>
                {n.at && new Date(n.at).toLocaleString(bn ? "bn-BD" : "en-GB")}
              </small>
              {n.text}
            </blockquote>
          ))}
          <textarea
            aria-label={bn ? "মন্তব্য" : "Case comment"}
            maxLength={2000}
            placeholder={
              bn ? "কী পরীক্ষা করেছেন লিখুন…" : "What did you check?"
            }
            rows={2}
            value={draft}
            onChange={(e) => edit(e.target.value)}
          />
          <div>
            <button disabled={!draft.trim()} onClick={() => save(false)}>
              {bn ? "মন্তব্য রাখুন" : "Save comment"}
            </button>
            {!initial && (
              <button onClick={() => save(true)}>
                {done ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
                {done
                  ? bn
                    ? "আবার খুলুন"
                    : "Reopen"
                  : bn
                    ? "সম্পন্ন করুন"
                    : "Mark complete"}
              </button>
            )}
          </div>
          <small role="status">
            {message ||
              (bn
                ? "এই ব্রাউজারে ব্যক্তিগত নোট। রিপোর্টে যায় না।"
                : "Private to this browser. Notes are excluded from reports.")}
          </small>
        </div>
      </details>
    </div>
  );
}
