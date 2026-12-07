"use client";
import { useEffect, useRef, useState } from "react";

// 카카오 애드핏 배너 한 칸. 화면 폭에 맞는 광고 단위 하나만 불러온다 (모바일 320×100 · PC 728×90).
//  - 숨긴 칸에도 광고를 불러오면 '보이지 않는 노출' 이 되어 정책 위반이라, CSS 로 숨기지 않고 한쪽만 만든다.
//  - 화면을 옮겨 다닐 때마다(SPA) 칸을 새로 만들고 스크립트를 다시 붙인다. 떠날 때는 칸을 비운다.
//  - 보여 줄 광고가 없으면(data-ad-onfail) 칸을 통째로 없앤다 (빈 상자를 남기지 않는다).

const SCRIPT = "https://t1.daumcdn.net/kas/static/ba.min.js";
const MOBILE = "(max-width: 640px)"; // globals.css 의 .m-only 와 같은 기준

type Hooks = Record<string, (() => void) | undefined>;

export default function AdfitSlot({ pc, mobile }: { pc: string; mobile: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const small = window.matchMedia(MOBILE).matches;
    const unit = small ? mobile : pc;
    if (!unit) {
      setOff(true);
      return;
    }
    const [w, h] = small ? [320, 100] : [728, 90];
    const hooks = window as unknown as Hooks;
    const fail = `awAdFail${Math.random().toString(36).slice(2, 10)}`;
    hooks[fail] = () => setOff(true);

    const ins = document.createElement("ins");
    ins.className = "kakao_ad_area";
    ins.style.display = "none";
    ins.setAttribute("data-ad-unit", unit);
    ins.setAttribute("data-ad-width", String(w));
    ins.setAttribute("data-ad-height", String(h));
    ins.setAttribute("data-ad-onfail", fail);
    const script = document.createElement("script");
    script.async = true;
    script.src = SCRIPT;
    el.style.minHeight = `${h}px`; // 광고가 뜨면서 아래 내용이 밀리지 않게 자리를 먼저 잡는다
    el.append(ins, script);

    return () => {
      delete hooks[fail];
      el.replaceChildren();
    };
  }, [pc, mobile]);

  if (off) return null;
  return (
    <aside className="adslot" aria-label="광고">
      <span className="adslot-tag">광고</span>
      <div ref={box} className="adslot-box" />
    </aside>
  );
}
