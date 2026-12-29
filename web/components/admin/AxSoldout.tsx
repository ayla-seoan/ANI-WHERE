import Link from "next/link";
import { latest, type Row } from "@/lib/server/store";
import { soldoutRows } from "@/lib/server/soldout";
import { AxCard, AxEmpty, AxHead, AxTag } from "./AxShell";
import SoldoutDecide from "./SoldoutDecide";

// 관리자 > 소진 제보 (업데이트 5, 12/29): 회원이 보낸 '특전 · 굿즈 소진' 제보를 확인하면 상세에 표시된다.
// 확인 → 상세 '특전 소진' 표시 / 거부 → 표시 없음 / 표시 끄기 → 다시 들어왔을 때 (모두 새 행으로 쌓임).
const LABEL: Record<string, [string, string]> = {
  pending: ["확인 기다림", "yellow"],
  approved: ["표시 중", "red"],
  rejected: ["거부", "gray"],
  cleared: ["표시 끔", "gray"],
};

export default async function AxSoldout({ cafes }: { cafes: Row[] }) {
  let all: Row[] = [];
  let err = "";
  try {
    all = await soldoutRows();
  } catch (e) {
    err = e instanceof Error ? e.message : "읽기 실패";
  }
  const cafeOf = new Map(latest(cafes).map((r) => [String(r.entry_id), r]));
  const order = { pending: 0, approved: 1, rejected: 2, cleared: 3 } as Record<string, number>;
  const list = [...all].sort(
    (a, b) => (order[String(a.decision)] ?? 9) - (order[String(b.decision)] ?? 9) || String(b.updated_at).localeCompare(String(a.updated_at)),
  );
  const pend = list.filter((r) => r.decision === "pending").length;
  return (
    <>
      <AxHead
        eyebrow="소진 제보"
        title="특전 · 굿즈 소진 제보"
        sub="회원이 상세에서 보낸 제보예요. 확인하면 그 팝업 상세의 혜택 칸에 '특전 소진' · '굿즈 소진' 이 붙어요."
      />
      {err && <div className="ax-warnbox">소진 제보 표를 읽지 못했어요 ({err.slice(0, 100)}). 015_soldout 표가 있는지 확인해 주세요.</div>}
      <AxCard title={`확인 기다림 ${pend}건 · 전체 ${list.length}건`}>
        {!list.length ? (
          <AxEmpty>아직 소진 제보가 없어요. 회원이 상세의 &lsquo;특전 소진 제보&rsquo; 를 누르면 여기에 와요.</AxEmpty>
        ) : (
          <ul className="ax-sold">
            {list.map((r) => {
              const c = cafeOf.get(String(r.cafe_id));
              const [label, tone] = LABEL[String(r.decision)] || ["?", "gray"];
              return (
                <li key={String(r.entry_id)}>
                  <div>
                    <strong>
                      {String(r.kind)} 소진 · <Link href={`/popup/${String(r.cafe_id)}`}>{c ? `${c.work || ""} · ${c.cafe_name || ""}` : String(r.cafe_id)}</Link>
                    </strong>
                    <small>
                      제보 {String(r.reporter_nick || "")} · {String(r.updated_at || "").slice(0, 16).replace("T", " ")}
                    </small>
                  </div>
                  <AxTag tone={tone}>{label}</AxTag>
                  <SoldoutDecide entryId={String(r.entry_id)} cafeId={String(r.cafe_id)} decision={String(r.decision)} />
                </li>
              );
            })}
          </ul>
        )}
      </AxCard>
    </>
  );
}
