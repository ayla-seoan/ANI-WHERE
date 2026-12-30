import "server-only";
import { createHash } from "node:crypto";
import webpush from "web-push";
import { append, current, rows, type Row } from "./store";

// 푸시 알림 · 회원 알림 설정 (업데이트 6, 12/30). 표는 016_alerts 의 push_subs · alert_prefs (append-only).
//  - 푸시 열쇠는 서버 환경변수에만 둔다: VAPID_PUBLIC_KEY · VAPID_PRIVATE_KEY (없으면 푸시 기능이 꺼진 채로 안내만 한다)
//  - 푸시 주소는 회원이 '이 기기에서 푸시 받기' 를 켰을 때만 저장하고, 끄면 status = deleted 새 행을 쌓는다.

export const pushKey = () => (process.env.VAPID_PUBLIC_KEY || "").trim();
export const pushReady = () => !!(pushKey() && (process.env.VAPID_PRIVATE_KEY || "").trim());

export type Prefs = { booking: boolean; open: boolean; end: boolean };
const ALL_ON: Prefs = { booking: true, open: true, end: true };
const toPrefs = (r?: Row): Prefs =>
  r ? { booking: r.on_booking !== "0", open: r.on_open !== "0", end: r.on_end !== "0" } : { ...ALL_ON };

/** 내 알림 설정 (행이 없거나 표를 못 읽으면 모두 켜짐) */
export async function prefsOf(key: string): Promise<Prefs> {
  try {
    return toPrefs(current(await rows("alert_prefs", { entry_id: key }))[0]);
  } catch {
    return { ...ALL_ON };
  }
}

export async function savePrefs(key: string, p: Prefs): Promise<void> {
  await append("alert_prefs", { on_booking: p.booking ? "1" : "0", on_open: p.open ? "1" : "0", on_end: p.end ? "1" : "0" }, key);
}

/** 회원 전체 설정 (푸시 보낼 때) */
export async function allPrefs(): Promise<Map<string, Prefs>> {
  const out = new Map<string, Prefs>();
  for (const r of current(await rows("alert_prefs"))) out.set(String(r.entry_id), toPrefs(r));
  return out;
}

export type Sub = { endpoint: string; p256dh: string; auth: string };
const subId = (endpoint: string) => createHash("sha1").update(endpoint, "utf8").digest("hex").slice(0, 24);

/** 브라우저가 준 구독 값이 푸시 서비스 주소 모양인지 (https, 길이) */
export function validSub(s: unknown): s is Sub {
  const x = s as Sub;
  return (
    !!x &&
    typeof x.endpoint === "string" &&
    /^https:\/\/[^\s]{10,980}$/.test(x.endpoint) &&
    typeof x.p256dh === "string" &&
    /^[\w-]{20,200}=*$/.test(x.p256dh) &&
    typeof x.auth === "string" &&
    /^[\w-]{8,100}=*$/.test(x.auth)
  );
}

export async function saveSub(key: string, s: Sub): Promise<void> {
  await append("push_subs", { member: key, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, subId(s.endpoint));
}

/** 끄기: 내 기기 것만 (남의 주소를 넣어도 내 것이 아니면 아무 일도 없다) */
export async function dropSub(key: string, endpoint: string): Promise<void> {
  const id = subId(endpoint);
  const cur = current(await rows("push_subs", { entry_id: id }))[0];
  if (!cur || cur.member !== key) return;
  await append("push_subs", { member: key, endpoint: "", p256dh: "", auth: "" }, id, "deleted");
}

/** 켜져 있는 푸시 주소 전체 (회원 번호 → 기기들) */
export async function allSubs(): Promise<Map<string, (Sub & { id: string })[]>> {
  const out = new Map<string, (Sub & { id: string })[]>();
  for (const r of current(await rows("push_subs"))) {
    if (!r.endpoint) continue;
    const k = String(r.member);
    out.set(k, [...(out.get(k) || []), { id: String(r.entry_id), endpoint: String(r.endpoint), p256dh: String(r.p256dh), auth: String(r.auth) }]);
  }
  return out;
}

export async function mySubs(key: string): Promise<(Sub & { id: string })[]> {
  return current(await rows("push_subs", { member: key }))
    .filter((r) => r.endpoint)
    .map((r) => ({ id: String(r.entry_id), endpoint: String(r.endpoint), p256dh: String(r.p256dh), auth: String(r.auth) }));
}

export type PushMsg = { title: string; body: string; url: string; tag: string };

/** 한 기기에 보내기. 주소가 죽었으면(404 · 410) 'gone' — 부른 쪽이 지운 행을 쌓는다 */
export async function sendPush(sub: Sub, msg: PushMsg): Promise<"ok" | "gone" | "fail"> {
  if (!pushReady()) return "fail";
  webpush.setVapidDetails("https://ani-where.vercel.app", pushKey(), (process.env.VAPID_PRIVATE_KEY || "").trim());
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(msg), { TTL: 12 * 3600 });
    return "ok";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return code === 404 || code === 410 ? "gone" : "fail";
  }
}

/** 죽은 주소 정리 (새 행 status = deleted) */
export async function markGone(key: string, id: string): Promise<void> {
  try {
    await append("push_subs", { member: key, endpoint: "", p256dh: "", auth: "" }, id, "deleted");
  } catch {
    /* 정리에 실패해도 다음 날 다시 시도한다 */
  }
}
