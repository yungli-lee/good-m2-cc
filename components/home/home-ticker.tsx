"use client";

import { useEffect, useState } from "react";

type Entry = { title: string; slug: string };
type Notice = { label: string; title: string; href: string };

function notices(news: Entry[], featured: Entry[], latest: Entry[]) {
  const result: Notice[] = [];
  const seen = new Set<string>();
  function add(item: Entry | undefined, label: string, base: string) {
    if (!item?.slug || !item.title?.trim()) return;
    const href = base + item.slug;
    if (seen.has(href)) return;
    seen.add(href);
    result.push({ label, title: item.title, href });
  }
  for (let i = 0; i < Math.max(news.length, featured.length, latest.length); i++) {
    add(news[i], "最新資訊", "/knowledge/");
    add(featured[i], "推薦物件", "/properties/");
    add(latest[i], "最新上架", "/properties/");
  }
  return result;
}

export function HomeTicker({ news, featured, latest }: { news: Entry[]; featured: Entry[]; latest: Entry[] }) {
  const items = notices(news, featured, latest);
  const count = items.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (count < 2 || paused || hover || focused) return;
    const timer = window.setTimeout(() => setIndex(i => (i + 1) % count), 7000);
    return () => window.clearTimeout(timer);
  }, [count, paused, hover, focused, index]);
  if (!count) return null;
  const item = items[index % count];
  const move = (delta: number) => setIndex(i => (i + count + delta) % count);
  return (
    <aside className="ym-ticker" aria-label="最新資訊與推薦物件">
      <style>{`
        .ym-ticker{background:#153b35;color:white;overflow:hidden}
        .ym-ticker-inner{max-width:1240px;margin:auto;padding:0 20px;display:flex;align-items:center;gap:12px}
        .ym-ticker a{display:flex;align-items:center;gap:16px;min-width:0;flex:1;color:#fff;text-decoration:none;min-height:54px}
        .ym-ticker strong{font-size:14px;white-space:nowrap;color:#ffdf99;letter-spacing:.06em;border-right:1px solid #ffffff55;padding-right:16px}
        .ym-ticker span{font-size:16px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
        .ym-ticker a:hover span{text-decoration:underline;text-underline-offset:3px}
        .ym-ticker button{cursor:pointer;background:transparent;color:white;border:0;padding:0;min-width:40px;height:42px;font:600 22px/1 system-ui;border-radius:8px}
        .ym-ticker button:hover{background:#ffffff20}
        .ym-ticker :focus-visible{outline:2px solid #ffdf99;outline-offset:-2px}
        .ym-ticker-controls{display:flex;align-items:center}
        .ym-ticker button.ym-toggle{font-size:13px;color:#ffdf99}
        @media(max-width:680px){
          .ym-ticker-inner{padding:0 10px;gap:4px}
          .ym-ticker a{gap:8px;min-height:68px}
          .ym-ticker strong{white-space:normal;flex:none;width:2.2em;box-sizing:content-box;padding-right:7px;font-size:12px;line-height:1.4}
          .ym-ticker span{font-size:14px;line-height:1.4;-webkit-line-clamp:3}
          .ym-ticker button{min-width:32px;height:44px}
        }
        @media(prefers-reduced-motion:no-preference){
          .ym-ticker span{animation:ym-arrive .55s ease-out}
          @keyframes ym-arrive{from{opacity:0;transform:translateY(70%)}to{opacity:1;transform:none}}
        }
      `}</style>
      <div className="ym-ticker-inner">
        <a href={item.href} title={item.title} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onPointerEnter={e => { if (e.pointerType === "mouse") setHover(true); }} onPointerLeave={() => setHover(false)}>
          <strong>{item.label}</strong><span key={item.href}>{item.title}</span>
        </a>
        {count > 1 && <div className="ym-ticker-controls">
          <button type="button" aria-label="上一則" onClick={() => move(-1)}>‹</button>
          <button type="button" className="ym-toggle" onClick={() => setPaused(p => !p)}>{paused ? "播放" : "暫停"}</button>
          <button type="button" aria-label="下一則" onClick={() => move(1)}>›</button>
        </div>}
      </div>
    </aside>
  );
}
