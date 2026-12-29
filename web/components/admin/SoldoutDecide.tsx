"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { decideSoldoutAction } from "@/app/soldout-actions";
import { toast } from "@/components/member/Toast";

// 소진 제보 처리 버튼 (관리자): 기다림 → 확인 / 거부, 표시 중 → 표시 끄기
export default function SoldoutDecide({ entryId, cafeId, decision }: { entryId: string; cafeId: string; decision: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const go = (d: string) =>
    start(async () => {
      const r = await decideSoldoutAction(entryId, d, cafeId);
      toast(r.error || r.ok || "", r.error ? "error" : "ok");
      router.refresh();
    });
  if (decision === "pending")
    return (
      <span className="ax-sold-btns">
        <button type="button" className="ax-btn sm mint" disabled={busy} onClick={() => go("approved")}>
          확인 (표시)
        </button>
        <button type="button" className="ax-btn sm" disabled={busy} onClick={() => go("rejected")}>
          거부
        </button>
      </span>
    );
  if (decision === "approved")
    return (
      <span className="ax-sold-btns">
        <button type="button" className="ax-btn sm" disabled={busy} onClick={() => go("cleared")}>
          표시 끄기
        </button>
      </span>
    );
  return <span className="ax-sold-btns" />;
}
