"use server";
import { revalidatePath } from "next/cache";
import { OPEN_AT, openAtText } from "@/lib/booking";
import { decideBooking, reportBooking } from "@/lib/server/booking";
import { dropSub, mySubs, markGone, pushReady, savePrefs, saveSub, sendPush, validSub } from "@/lib/server/push";
import { getMe, requireAdmin } from "@/lib/server/session";
import { StorageWriteError } from "@/lib/server/store";

// 예약 오픈 일시 제보 · 알림 설정 · 푸시 켜기/끄기 (업데이트 6, 12/30). 쓰기는 모두 서버에서 회원 · 관리자를 다시 확인한다.
export type AlertState = { ok?: string; error?: string; login?: boolean };

const ID = /^[\w-]{1,64}$/;
const todayKst = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const fail = (e: unknown, msg: string) => ({ error: e instanceof StorageWriteError ? e.message : msg });

export async function reportBookingAction(cafeId: string, openAt: string): Promise<AlertState> {
  if (!ID.test(cafeId) || !OPEN_AT.test(openAt) || Number.isNaN(Date.parse(`${openAt}:00Z`))) return { error: "날짜와 시각을 골라 주세요." };
  const days = Math.round((Date.parse(`${openAt.slice(0, 10)}T00:00:00Z`) - Date.parse(`${todayKst()}T00:00:00Z`)) / 86400000);
  if (days < -30 || days > 180) return { error: "예약 오픈 날짜를 다시 확인해 주세요." };
  const me = await getMe();
  if (!me) return { error: "예약 오픈 일시는 로그인하면 알려 줄 수 있어요.", login: true };
  let r: Awaited<ReturnType<typeof reportBooking>>;
  try {
    r = await reportBooking(me, cafeId, openAt);
  } catch (e) {
    return fail(e, "보내지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
  revalidatePath("/data");
  if (r === "approved") {
    revalidatePath(`/popup/${cafeId}`);
    revalidatePath("/");
    return { ok: `예약 오픈 ${openAtText(openAt)} 로 저장했어요.` };
  }
  return { ok: r === "already" ? "이미 같은 일시가 들어와 있어요." : "알려 주셔서 고마워요. 운영자가 확인하면 표시돼요." };
}

export async function decideBookingAction(entryId: string, decision: string, cafeId: string): Promise<AlertState> {
  try {
    await requireAdmin();
  } catch {
    return { error: "관리자만 처리할 수 있어요." };
  }
  if (!/^[\w-]{1,64}:booking$/.test(entryId) || !["approved", "rejected", "cleared"].includes(decision)) return { error: "요청을 처리하지 못했어요." };
  try {
    if (!(await decideBooking(entryId, decision as "approved" | "rejected" | "cleared"))) return { error: "제보를 찾지 못했어요. 새로고침해 주세요." };
  } catch (e) {
    return fail(e, "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
  revalidatePath("/data");
  revalidatePath("/");
  if (ID.test(cafeId)) revalidatePath(`/popup/${cafeId}`);
  return { ok: decision === "approved" ? "확인했어요. 상세에 예약 오픈 일시가 보여요." : decision === "rejected" ? "거부했어요." : "예약 오픈 일시를 지웠어요." };
}

export async function savePrefsAction(p: { booking: boolean; open: boolean; end: boolean }): Promise<AlertState> {
  const me = await getMe();
  if (!me) return { error: "로그인해 주세요.", login: true };
  try {
    await savePrefs(me.key, { booking: !!p.booking, open: !!p.open, end: !!p.end });
  } catch (e) {
    return fail(e, "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
  revalidatePath("/", "layout");
  return { ok: "알림 설정을 저장했어요." };
}

/** 이 기기에서 푸시 받기 켜기: 브라우저가 준 구독 값을 저장하고, 잘 가는지 한 번 보낸다 */
export async function pushOnAction(sub: unknown): Promise<AlertState> {
  const me = await getMe();
  if (!me) return { error: "로그인해 주세요.", login: true };
  if (!pushReady()) return { error: "푸시 알림은 아직 준비 중이에요." };
  if (!validSub(sub)) return { error: "이 브라우저에서는 푸시를 켤 수 없어요." };
  try {
    await saveSub(me.key, sub);
  } catch (e) {
    return fail(e, "켜지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
  const sent = await sendPush(sub, { title: "ANI:WHERE 푸시 알림을 켰어요", body: "북마크한 팝업의 예약 오픈 · 오픈 · 종료를 아침에 알려 드려요.", url: "/calendar", tag: "hello" });
  return { ok: sent === "ok" ? "푸시 알림을 켰어요. 확인 알림을 보냈어요." : "푸시 알림을 켰어요." };
}

export async function pushOffAction(endpoint: string): Promise<AlertState> {
  const me = await getMe();
  if (!me) return { error: "로그인해 주세요.", login: true };
  if (typeof endpoint !== "string" || endpoint.length > 1000) return { error: "끄지 못했어요." };
  try {
    await dropSub(me.key, endpoint);
  } catch (e) {
    return fail(e, "끄지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
  return { ok: "이 기기의 푸시 알림을 껐어요." };
}

/** 내 기기들에 시험 알림 한 번 */
export async function pushTestAction(): Promise<AlertState> {
  const me = await getMe();
  if (!me) return { error: "로그인해 주세요.", login: true };
  const subs = await mySubs(me.key).catch(() => []);
  if (!subs.length) return { error: "먼저 '이 기기에서 푸시 받기' 를 켜 주세요." };
  let ok = 0;
  for (const s of subs) {
    const r = await sendPush(s, { title: "ANI:WHERE 시험 알림", body: "이렇게 알려 드려요.", url: "/calendar", tag: "test" });
    if (r === "ok") ok++;
    else if (r === "gone") await markGone(me.key, s.id);
  }
  return ok ? { ok: `시험 알림을 ${ok}개 기기에 보냈어요.` } : { error: "보내지 못했어요. 푸시를 껐다가 다시 켜 주세요." };
}
