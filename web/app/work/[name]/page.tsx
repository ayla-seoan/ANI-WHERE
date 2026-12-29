import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPopupData } from "@/lib/data";
import { periodDot, sameWork, sortPopups, statusOf, todayKST, toItem } from "@/lib/popup";
import BrowseCard from "@/components/browse/BrowseCard";
import EmptyState from "@/components/EmptyState";

// 작품별 모아보기 (업데이트 4, 12/29): 바라는 점 1위 '작품별 모아보기'(5명) · '작품 검색 결과가 많음'(5번).
// 같은 작품(상세 '비슷한 팝업' 과 같은 규칙)의 진행 중 · 예정 팝업을 카드로, 끝난 팝업은 아래에 줄로.
export const revalidate = 600;

type Props = { params: Promise<{ name: string }> };

function decode(raw: string): string {
  try {
    return decodeURIComponent(raw).trim().slice(0, 80);
  } catch {
    return "";
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = decode((await params).name);
  return {
    title: `${name} 팝업 모아보기`,
    description: `${name} 애니 팝업 · 콜라보 카페를 한곳에 모았어요. 진행 중 · 예정 · 끝난 팝업을 확인하세요.`,
  };
}

export default async function WorkPage({ params }: Props) {
  const name = decode((await params).name);
  if (!name) notFound();
  const { popups } = await getPopupData();
  const today = todayKST();
  const mine = sortPopups(
    popups.filter((p) => sameWork(name, p.work)),
    today,
  );
  const live = mine.filter((p) => p.start && p.end && p.end >= today);
  const ended = mine.filter((p) => !(p.start && p.end && p.end >= today));
  const now = live.filter((p) => statusOf(p, today) === "ongoing").length;

  return (
    <div className="week-page work-page">
      <h1 className="listbar">
        {name} <b>팝업 {live.length}곳</b>
      </h1>
      <p className="page-sub">
        진행 중 {now} · 예정 {live.length - now}
        {ended.length > 0 ? ` · 끝난 팝업 ${ended.length}` : ""}
      </p>
      {live.length === 0 ? (
        <EmptyState
          title={`지금 열린 ${name} 팝업이 없어요`}
          hint="북마크해 둔 작품의 새 팝업은 리스트로 보기에서 '예정' 으로 먼저 확인할 수 있어요."
        />
      ) : (
        <div className="bc-grid">
          {live.map((p) => (
            <BrowseCard key={p.id} p={toItem(p)} today={today} />
          ))}
        </div>
      )}
      {ended.length > 0 && (
        <section className="work-ended" aria-labelledby="work-ended-h">
          <h2 id="work-ended-h" className="home-h">
            끝난 팝업 <small>{ended.length}곳</small>
          </h2>
          <ul>
            {ended.slice(0, 30).map((p) => (
              <li key={p.id}>
                <Link href={`/popup/${p.id}`} prefetch={false}>
                  <b>{p.name}</b>
                  <span>{periodDot(p)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="work-more">
        <Link href={`/list?q=${encodeURIComponent(name)}`}>리스트로 보기에서 &lsquo;{name}&rsquo; 검색하기</Link>
      </p>
    </div>
  );
}
