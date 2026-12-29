"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reportSoldoutAction } from "@/app/soldout-actions";
import { goLogin, useMember } from "@/components/member/MemberContext";
import { toast } from "@/components/member/Toast";

// 혜택 칸 아래 '소진 제보' (업데이트 5, 12/29): 회원이 누르면 바로 제보 → 운영자가 확인하면 '특전 소진' · '굿즈 소진' 이 붙는다.
// 이미 확인된 갈래는 버튼을 보이지 않는다. 손님이 누르면 로그인 화면으로.
export default function SoldoutReport({ cafeId, kinds }: { cafeId: string; kinds: string[] }) {
  const { me } = useMember();
  const router = useRouter();
  const path = usePathname() || "/";
  const [busy, start] = useTransition();
  const [sent, setSent] = useState<string[]>([]);
  if (!kinds.length) return null;
  const send = (kind: string) => {
    if (!me) {
      goLogin(router, "소진 제보는 로그인하면 보낼 수 있어요.", path);
      return;
    }
    start(async () => {
      const r = await reportSoldoutAction(cafeId, kind);
      if (r.login) goLogin(router, r.error || "로그인해 주세요.", path);
      else if (r.error) toast(r.error, "error");
      else {
        toast(r.ok || "제보했어요.", "ok");
        setSent((s) => [...s, kind]);
      }
    });
  };
  return (
    <div className="sold-report">
      <span>다녀왔는데 다 떨어졌나요?</span>
      {kinds.map((k) => (
        <button key={k} type="button" className="sold-btn" disabled={busy || sent.includes(k)} onClick={() => send(k)}>
          {sent.includes(k) ? `${k} 소진 제보함` : `${k} 소진 제보`}
        </button>
      ))}
    </div>
  );
}
