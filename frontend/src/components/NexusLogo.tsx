import type { Language } from "@/lib/i18n";
import type { SnapPhase } from "./ThanosSnapOverlay";

export function NexusLogo({ snapPhase }: { lang: Language; snapPhase?: SnapPhase }) {
  return <span dir="ltr" className={`wordmark ${snapPhase ? "thanos-" + snapPhase : ""}`}>
    <svg aria-hidden width="35" height="35" viewBox="0 0 40 40" fill="none">
      <path d="M5 33V10L18 3V26L5 33Z" fill="#129478"/>
      <path d="M22 37V14L35 7V30L22 37Z" fill="#095448"/>
      <path d="M5 10L18 3L35 30L22 37Z" fill="#08382f"/>
      <path d="M5 10L18 3L22 9L9 16Z" fill="#72d5ac"/>
    </svg>
    NexusProof
  </span>;
}
