"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ev, sinceStart } from "@/lib/ev";

// 화면 이벤트 (12/28 최종 프로젝트): 상세 열기 · 캘린더 열기 · 참고 웹사이트 누름 · 작품 모아보기 열기(12/29).
// 북마크는 MemberContext 가 저장에 성공했을 때 보낸다.
export default function EvTracker() {
  const path = usePathname();

  useEffect(() => {
    sinceStart(); // 이 탭의 첫 화면 시각을 적어 둔다
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const box = a?.closest?.("[data-ev='link']");
      if (box) ev("link_official", { cafe_id: box.getAttribute("data-cafe") || "" });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!path) return;
    const m = path.match(/^\/popup\/([^/?#]+)/);
    if (m) ev("detail_view", { cafe_id: decodeURIComponent(m[1]), ms: sinceStart() });
    else if (path === "/calendar" || path.startsWith("/calendar/")) ev("calendar_open");
    else if (path.startsWith("/work/")) ev("work_open");
  }, [path]);

  return null;
}
