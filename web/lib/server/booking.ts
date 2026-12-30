import "server-only";
import { append, current, mode, rows, type Row } from "./store";
import { displayName } from "./auth";
import type { Me } from "./session";

// 예약 오픈 일시 (업데이트 6, 12/30): 회원 제보(pending) → 관리자 확인(approved) → 상세 · 종 알림 · 푸시에 쓰인다.
// 표는 016_alerts 의 booking_open. 팝업마다 entry_id 하나(`<팝업>:booking`), 상태가 바뀔 때마다 새 행을 쌓는다.
export type BookState = "pending" | "approved" | "rejected" | "cleared";

const entryOf = (cafeId: string) => `${cafeId}:booking`;

function nowLocal(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 19);
}

/** 지금 상태 (팝업마다 최신 한 줄) */
export async function bookingRows(): Promise<Row[]> {
  if (mode() === "none") return [];
  return current(await rows("booking_open"));
}

/** 확인된 예약 오픈 일시: 팝업 번호 → 'YYYY-MM-DDTHH:MM'. 표를 못 읽으면 빈 목록 (화면은 그대로 그린다) */
export async function bookingMap(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  try {
    for (const r of await bookingRows()) if (r.decision === "approved" && r.open_at) out.set(String(r.cafe_id), String(r.open_at));
  } catch {
    /* 016 표가 아직 없으면 표시 없이 */
  }
  return out;
}

/** 이 팝업의 지금 상태 한 줄 (없으면 null) */
export async function bookingOf(cafeId: string): Promise<{ openAt: string; decision: BookState } | null> {
  try {
    const cur = current(await rows("booking_open", { entry_id: entryOf(cafeId) }))[0];
    return cur ? { openAt: String(cur.open_at || ""), decision: String(cur.decision) as BookState } : null;
  } catch {
    return null;
  }
}

/** 회원 제보. 관리자가 넣으면 바로 확인된 값이 된다. 같은 값이 이미 확인됐거나 기다리는 중이면 'already' */
export async function reportBooking(me: Me, cafeId: string, openAt: string): Promise<"ok" | "approved" | "already"> {
  const id = entryOf(cafeId);
  const cur = current(await rows("booking_open", { entry_id: id }))[0];
  if (cur && cur.open_at === openAt && (cur.decision === "approved" || (cur.decision === "pending" && !me.admin))) return "already";
  await append(
    "booking_open",
    {
      cafe_id: cafeId,
      open_at: openAt,
      reporter: me.key,
      reporter_nick: displayName(me.row),
      decision: me.admin ? "approved" : "pending",
      decided_at: me.admin ? nowLocal() : "",
    },
    id,
  );
  return me.admin ? "approved" : "ok";
}

/** 관리자: 확인 · 거부 · 지우기 (지금 행을 옮겨 decision 만 바꾼 새 행) */
export async function decideBooking(entryId: string, decision: Exclude<BookState, "pending">): Promise<Row | null> {
  const cur = current(await rows("booking_open", { entry_id: entryId }))[0];
  if (!cur) return null;
  const next: Row = {};
  for (const k of ["cafe_id", "open_at", "reporter", "reporter_nick"]) next[k] = cur[k] ?? "";
  return append("booking_open", { ...next, decision, decided_at: nowLocal() }, entryId);
}
