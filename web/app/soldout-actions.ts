"use server";
import { revalidatePath } from "next/cache";
import { decideSoldout, reportSoldout, SOLD_KINDS, type SoldKind } from "@/lib/server/soldout";
import { getMe, requireAdmin } from "@/lib/server/session";
import { StorageWriteError } from "@/lib/server/store";

// 특전 · 굿즈 소진 제보 (업데이트 5, 12/29). 제보는 회원만, 확인 · 거부 · 표시 끄기는 관리자만 (서버에서 다시 확인).
export type SoldState = { ok?: string; error?: string; login?: boolean };

const ID = /^[\w-]{1,64}$/;

export async function reportSoldoutAction(cafeId: string, kind: string): Promise<SoldState> {
  if (!ID.test(cafeId) || !SOLD_KINDS.includes(kind as SoldKind)) return { error: "제보를 보내지 못했어요." };
  const me = await getMe();
  if (!me) return { error: "소진 제보는 로그인하면 보낼 수 있어요.", login: true };
  try {
    const r = await reportSoldout(me, cafeId, kind as SoldKind);
    if (r === "already") return { ok: `이미 '${kind} 소진' 제보가 들어와 있어요. 운영자가 확인하면 표시돼요.` };
  } catch (e) {
    return { error: e instanceof StorageWriteError ? e.message : "제보를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
  revalidatePath("/data");
  return { ok: `'${kind} 소진' 을 제보했어요. 운영자가 확인하면 상세에 표시돼요.` };
}

export async function decideSoldoutAction(entryId: string, decision: string, cafeId: string): Promise<SoldState> {
  try {
    await requireAdmin();
  } catch {
    return { error: "관리자만 처리할 수 있어요." };
  }
  if (!/^[\w-]{1,64}:(perk|goods)$/.test(entryId) || !["approved", "rejected", "cleared"].includes(decision))
    return { error: "요청을 처리하지 못했어요." };
  try {
    const row = await decideSoldout(entryId, decision as "approved" | "rejected" | "cleared");
    if (!row) return { error: "제보를 찾지 못했어요. 새로고침해 주세요." };
  } catch (e) {
    return { error: e instanceof StorageWriteError ? e.message : "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
  revalidatePath("/data");
  if (ID.test(cafeId)) revalidatePath(`/popup/${cafeId}`);
  return { ok: decision === "approved" ? "확인했어요. 상세에 소진 표시가 붙어요." : decision === "rejected" ? "거부했어요." : "소진 표시를 껐어요." };
}
