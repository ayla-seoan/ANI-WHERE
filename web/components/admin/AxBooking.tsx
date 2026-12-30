import Link from "next/link";
import { openAtText } from "@/lib/booking";
import { bookingRows } from "@/lib/server/booking";
import { pushReady } from "@/lib/server/push";
import { latest, type Row } from "@/lib/server/store";
import { AxCard, AxEmpty, AxHead, AxTag } from "./AxShell";
import BookingDecide from "./BookingDecide";

// 관리자 > 예약 오픈 (업데이트 6, 12/30): 회원이 알려 준 '예약이 열리는 일시' 를 확인하면 상세 · 종 알림 · 푸시에 쓰인다.
// 직접 넣으려면 그 팝업 상세의 '예약 오픈 일시 알려주기' 에서 저장한다 (관리자는 바로 확인된 값으로 들어간다).
const LABEL: Record<string, [string, string]> = {
  pending: ["확인 기다림", "yellow"],
  approved: ["표시 중", "mint"],
  rejected: ["거부", "gray"],
  cleared: ["지움", "gray"],
};

export default async function AxBooking({ cafes }: { cafes: Row[] }) {
  let all: Row[] = [];
  let err = "";
  try {
    all = await bookingRows();
  } catch (e) {
    err = e instanceof Error ? e.message : "읽기 실패";
  }
  const cafeOf = new Map(latest(cafes).map((r) => [String(r.entry_id), r]));
  const order = { pending: 0, approved: 1, rejected: 2, cleared: 3 } as Record<string, number>;
  const list = [...all].sort(
    (a, b) => (order[String(a.decision)] ?? 9) - (order[String(b.decision)] ?? 9) || String(a.open_at).localeCompare(String(b.open_at)),
  );
  const pend = list.filter((r) => r.decision === "pending").length;
  return (
    <>
      <AxHead
        eyebrow="예약 오픈"
        title="예약 오픈 일시"
        sub="확인하면 그 팝업 상세에 '예약 오픈' 일시가 보이고, 북마크한 회원에게 3일 전부터 종 알림 · 전날과 당일 아침에 푸시가 가요."
      />
      {err && <div className="ax-warnbox">예약 오픈 표를 읽지 못했어요 ({err.slice(0, 100)}). 016_alerts 표가 있는지 확인해 주세요.</div>}
      {!pushReady() && (
        <div className="ax-warnbox">푸시 열쇠(VAPID_PUBLIC_KEY · VAPID_PRIVATE_KEY)가 서버에 없어서 지금은 푸시가 꺼져 있어요. 종 알림 · 상세 표시는 그대로 돼요.</div>
      )}
      <AxCard title={`확인 기다림 ${pend}건 · 전체 ${list.length}건`}>
        {!list.length ? (
          <AxEmpty>아직 들어온 예약 오픈 일시가 없어요. 팝업 상세의 &lsquo;예약 오픈 일시 알려주기&rsquo; 에서 넣을 수 있어요.</AxEmpty>
        ) : (
          <ul className="ax-sold">
            {list.map((r) => {
              const c = cafeOf.get(String(r.cafe_id));
              const [label, tone] = LABEL[String(r.decision)] || ["?", "gray"];
              return (
                <li key={String(r.entry_id)}>
                  <div>
                    <strong>
                      {r.open_at ? openAtText(String(r.open_at)) : "-"} 예약 오픈 ·{" "}
                      <Link href={`/popup/${String(r.cafe_id)}`}>{c ? `${c.work || ""} · ${c.cafe_name || ""}` : String(r.cafe_id)}</Link>
                    </strong>
                    <small>
                      알려 준 회원 {String(r.reporter_nick || "")} · {String(r.updated_at || "").slice(0, 16).replace("T", " ")}
                    </small>
                  </div>
                  <AxTag tone={tone}>{label}</AxTag>
                  <BookingDecide entryId={String(r.entry_id)} cafeId={String(r.cafe_id)} decision={String(r.decision)} />
                </li>
              );
            })}
          </ul>
        )}
      </AxCard>
    </>
  );
}
