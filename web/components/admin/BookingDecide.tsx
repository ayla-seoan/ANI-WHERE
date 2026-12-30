"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { decideBookingAction } from "@/app/alert-actions";
import { toast } from "@/components/member/Toast";

// 예약 오픈 일시 처리 버튼 (관리자): 기다림 → 확인 / 거부, 표시 중 → 지우기
export default function BookingDecide({ entryId, cafeId, decision }: { entryId: string; cafeId: string; decision: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const go = (d: string) =>
    start(async () => {
      const r = await decideBookingAction(entryId, d, cafeId);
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
          지우기
        </button>
      </span>
    );
  return <span className="ax-sold-btns" />;
}
