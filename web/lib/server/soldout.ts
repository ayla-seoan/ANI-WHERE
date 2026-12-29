import "server-only";
import { append, current, mode, rows, type Row } from "./store";
import { displayName } from "./auth";
import type { Me } from "./session";

// 특전 · 굿즈 소진 (업데이트 5, 12/29): 회원 제보(pending) → 관리자 확인(approved) → 상세에 표시.
// 표는 015_soldout. 한 팝업 · 한 갈래(특전/굿즈)마다 entry_id 하나(`<팝업>:<갈래>`)를 쓰고, 상태가 바뀔 때마다 새 행을 쌓는다.
export type SoldKind = "특전" | "굿즈";
export const SOLD_KINDS: SoldKind[] = ["특전", "굿즈"];
export type SoldState = "pending" | "approved" | "rejected" | "cleared";

const entryOf = (cafeId: string, kind: SoldKind) => `${cafeId}:${kind === "특전" ? "perk" : "goods"}`;

function nowLocal(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 19);
}

/** 지금 상태 (entry 마다 최신 한 줄) */
export async function soldoutRows(): Promise<Row[]> {
  if (mode() === "none") return [];
  return current(await rows("soldout"));
}

/** 이 팝업에서 관리자가 확인한 소진 갈래 → 확인한 날 */
export async function soldoutOf(cafeId: string): Promise<Partial<Record<SoldKind, string>>> {
  const out: Partial<Record<SoldKind, string>> = {};
  try {
    for (const r of current(await rows("soldout", { cafe_id: cafeId })))
      if (r.decision === "approved") out[r.kind as SoldKind] = String(r.decided_at || "").slice(0, 10);
  } catch {
    /* 표를 못 읽으면 표시 없이 */
  }
  return out;
}

/** 회원 제보. 이미 확인됐거나 확인 기다리는 중이면 새로 쌓지 않는다 → 'already' */
export async function reportSoldout(me: Me, cafeId: string, kind: SoldKind): Promise<"ok" | "already"> {
  const id = entryOf(cafeId, kind);
  const cur = current(await rows("soldout", { entry_id: id }))[0];
  if (cur && (cur.decision === "pending" || cur.decision === "approved")) return "already";
  await append(
    "soldout",
    {
      cafe_id: cafeId,
      kind,
      reporter: me.key,
      reporter_nick: displayName(me.row),
      decision: "pending",
      decided_at: "",
    },
    id,
  );
  return "ok";
}

/** 관리자: 확인 · 거부 · 표시 끄기 (지금 행을 옮겨 decision 만 바꾼 새 행) */
export async function decideSoldout(entryId: string, decision: Exclude<SoldState, "pending">): Promise<Row | null> {
  const cur = current(await rows("soldout", { entry_id: entryId }))[0];
  if (!cur) return null;
  const next: Row = {};
  for (const k of ["cafe_id", "kind", "reporter", "reporter_nick"]) next[k] = cur[k] ?? "";
  return append("soldout", { ...next, decision, decided_at: nowLocal() }, entryId);
}
