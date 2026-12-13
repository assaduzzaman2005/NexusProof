import type { Language } from "@/lib/i18n";
import type { SnapPhase } from "./ThanosSnapOverlay";

export function NexusLogo({ snapPhase }: { lang: Language; snapPhase?: SnapPhase }) {
  return <span dir="ltr" className="wordmark" data-phase={snapPhase}>
    <svg aria-hidden width="39" height="39" viewBox="0 0 44 44" fill="none">
      <path d="M5 34V13L14 7L30 30L39 24V32L30 38L14 15V29Z" fill="#006957"/>
      <path d="M5 34L14 29V15L5 13Z" fill="#142d2b"/>
      <path d="M23 10L31 5V22L26 25L21 18L23 17Z" fill="#46a68d"/>
      <circle cx="37" cy="12" r="4.5" fill="#ff7045"/>
    </svg>
    NexusProof
  </span>;
}
