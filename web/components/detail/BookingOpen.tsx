"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reportBookingAction } from "@/app/alert-actions";
import { goLogin, useMember } from "@/components/member/MemberContext";
import { toast } from "@/components/member/Toast";

// 일정 칸 아래 '예약 오픈 일시 알려주기' (업데이트 6, 12/30).
// 회원이 날짜 · 시각을 보내면 운영자가 확인한 뒤 상세 · 종 알림 · 푸시에 쓰인다. 운영자가 보내면 바로 저장된다.
// known = 이미 확인된 값이 있을 때 (그때는 '고치기' 로 보인다). 손님이 누르면 로그인 화면으로.
export default function BookingOpen({ cafeId, known, waiting }: { cafeId: string; known: string; waiting: boolean }) {
  const { me } = useMember();
  const router = useRouter();
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(known);
  const [busy, start] = useTransition();
  const [sent, setSent] = useState(waiting);
  if (known && !me?.admin) return null; // 확인된 값은 운영자만 고친다
  const send = () => {
    if (!at) return toast("날짜와 시각을 골라 주세요.", "error");
    start(async () => {
      const r = await reportBookingAction(cafeId, at.slice(0, 16));
      if (r.login) goLogin(router, r.error || "로그인해 주세요.", path);
      else if (r.error) toast(r.error, "error");
      else {
        toast(r.ok || "보냈어요.", "ok");
        setOpen(false);
        setSent(true);
        router.refresh();
      }
    });
  };
  if (!open)
    return (
      <div className="book-report">
        <span>{sent && !known ? "알려 주신 예약 오픈 일시를 운영자가 확인하고 있어요." : known ? "예약 오픈 일시가 바뀌었나요?" : "예약이 언제 열리는지 아시나요?"}</span>
        <button
          type="button"
          className="sold-btn"
          onClick={() => (me ? setOpen(true) : goLogin(router, "예약 오픈 일시는 로그인하면 알려 줄 수 있어요.", path))}
        >
          {known ? "예약 오픈 일시 고치기" : sent ? "다시 알려주기" : "예약 오픈 일시 알려주기"}
        </button>
      </div>
    );
  return (
    <div className="book-report on">
      <label>
        <span>예약이 열리는 날짜 · 시각</span>
        <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} step={300} />
      </label>
      <button type="button" className="sold-btn go" disabled={busy} onClick={send}>
        {me?.admin ? "저장" : "보내기"}
      </button>
      <button type="button" className="sold-btn" disabled={busy} onClick={() => setOpen(false)}>
        취소
      </button>
    </div>
  );
}
