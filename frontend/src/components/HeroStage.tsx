"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { Language } from "@/lib/i18n";

// Project a bundle of offset trefoil curves, sorting short sections by
// depth so the strands weave over and under each other at crossings.
function FlowStudy({ stopped }: { stopped: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const tau = Math.PI * 2;
    const { sin, cos } = Math;
    let frame = 0, last = 0, visible = false;
    const draw = () => {
      const w = canvas.width, h = canvas.height;
      const size = Math.min(w / 7.4, h / 6.5);
      const phase = elapsed.current / 7200;
      const angle = .37 + .23 * sin(phase);
      function point(t: number, u: number) {
        const r = .47 * cos(u + 3*t);
        const x = (1+r)*sin(t) + 2*sin(2*t);
        const y = (1+r)*cos(t) - 2*cos(2*t);
        const z = -sin(3*t) + .45*sin(u+3*t);
        const depth = z*cos(angle) + y*sin(angle);
        const f = size * 9 / (9-depth);
        const b = y*cos(angle)-z*sin(angle);
        return { x:w*.5 + f*(x*.94-b*.34), y:h*.46 + f*(x*.34+b*.94), z:depth };
      }
      ctx.clearRect(0,0,w,h);
      const segments = Array.from({length:120}, (_,i)=>{
        const t = i*tau/120;
        return {t,z:point(t,0).z};
      }).sort((a,b)=>a.z-b.z);
      for (const {t,z} of segments) {
        const glow = Math.pow((1+cos(3*t-phase*4))/2, 12);
        ctx.beginPath();
        for(let i=0;i<32;i++) {
          const u = tau*i/32 + phase;
          const a = point(t,u), b = point(t+tau/120+.0006,u);
          ctx.moveTo(a.x,a.y);
          ctx.lineTo(b.x,b.y);
        }
        ctx.lineWidth = Math.max(1,size*.012);
        ctx.strokeStyle = `hsla(${166-glow*91},88%,${57+z*9+glow*10}%,${.49+z*.17})`;
        ctx.stroke();
      }
      for(let i=0;i<3;i++) {
        const a = point((phase*4+i*tau)/3,phase);
        ctx.beginPath();
        ctx.arc(a.x,a.y,size*.064,0,tau);
        ctx.fillStyle="#f1ffb1";
        ctx.fill();
      }
    };
    function tick(now:number) {
      if (now-last >= 40) {
        elapsed.current += Math.min(now-last,80);
        last = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (!stopped && visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    const resize = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio,2);
      canvas.width = canvas.clientWidth*dpr;
      canvas.height = canvas.clientHeight*dpr;
      draw();
    });
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    resize.observe(canvas);
    observer.observe(canvas);
    document.addEventListener("visibilitychange",sync);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange",sync);
    };
  },[stopped]);
  return <canvas aria-hidden ref={ref} />;
}

export function HeroStage({lang,title,description,paused}: {
  lang:Language; title:string; description:string; paused:boolean;
}) {
  const reduced = useReducedMotion();
  const [freeze,setFreeze] = useState<boolean>();
  const stopped = freeze ?? !!reduced;
  const bn = lang === "bn";
  return <aside className="study">
    <div className="study-copy">
      <div className="eyebrow"><i />{bn ? "ফরেনসিক বিশ্লেষণ" : "Financial forensics"}</div>
      <h1 className="font-display">{title}</h1>
      <p>{description}</p>
    </div>
    <div className="study-art"><FlowStudy stopped={paused || stopped}/></div>
    <div className="study-caption">
      <span>{bn ? "চিত্র ০১ · চক্রাকার অর্থপ্রবাহ" : "Fig. 01  /  Circular flow"}</span>
      <button type="button" onClick={()=>setFreeze(!stopped)}
        aria-label={stopped ? (bn ? "চালু করুন" : "Play animation") : (bn ? "থামান" : "Pause animation")}>
        {stopped ? <Play size={14}/> : <Pause size={14}/>}
      </button>
    </div>
  </aside>;
}
