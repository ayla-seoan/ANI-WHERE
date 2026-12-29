// 화면 이벤트 보내기 (브라우저 쪽). /api/ev 가 014_events 에 쌓는다.
//  - anon: 이 브라우저의 무작위 번호 (localStorage, 이름 · 연락처와 무관)
//  - sess: 탭을 연 동안의 무작위 번호, t0: 그 탭의 첫 화면이 열린 시각 (sessionStorage)
type EvName = "detail_view" | "link_official" | "calendar_open" | "bookmark_on" | "work_open";

function rid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function keep(store: Storage, key: string, make: () => string): string {
  try {
    const v = store.getItem(key);
    if (v) return v;
    const n = make();
    store.setItem(key, n);
    return n;
  } catch {
    return make();
  }
}

/** 이 탭에서 첫 화면이 열린 뒤 지난 시간(ms). 처음 부르면 지금을 첫 시각으로 적는다 */
export function sinceStart(): number {
  if (typeof window === "undefined") return 0;
  const t0 = Number(keep(sessionStorage, "aw_t0", () => String(Date.now())));
  return Math.max(0, Date.now() - t0);
}

export function ev(name: EvName, data: { cafe_id?: string; ms?: number } = {}): void {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({
      name,
      anon: keep(localStorage, "aw_anon", rid),
      sess: keep(sessionStorage, "aw_sess", rid),
      path: location.pathname,
      cafe_id: data.cafe_id || "",
      ms: data.ms ?? 0,
    });
    if (navigator.sendBeacon?.("/api/ev", new Blob([body], { type: "text/plain" }))) return;
    void fetch("/api/ev", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch {
    /* 기록은 덤 */
  }
}
