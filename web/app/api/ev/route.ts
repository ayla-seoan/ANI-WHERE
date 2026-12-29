import { NextResponse, type NextRequest } from "next/server";
import { append, mode } from "@/lib/server/store";
import { getMe } from "@/lib/server/session";

// 화면 이벤트 기록 (014_events, 12/28 최종 프로젝트 · 출시 전후 비교).
//  - 이름 · 연락처 · IP 는 저장하지 않는다. 브라우저가 만든 무작위 번호(anon · sess)와 이벤트 이름만.
//  - 관리자 · 검색 로봇은 세지 않는다. 저장이 실패해도 화면에는 아무 영향이 없다 (항상 204).
export const dynamic = "force-dynamic";

const EVENTS = new Set(["detail_view", "link_official", "calendar_open", "bookmark_on", "work_open"]);
const ID = /^[a-z0-9-]{8,40}$/;
const CAFE = /^[\w-]{0,64}$/;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;
const DAY_MS = 86_400_000;

const done = () => new NextResponse(null, { status: 204 });

export async function POST(req: NextRequest) {
  try {
    if (mode() === "none" || BOT.test(req.headers.get("user-agent") || "")) return done();
    const body = JSON.parse((await req.text()).slice(0, 2000) || "{}");
    const name = String(body.name || "");
    const anon = String(body.anon || "");
    const sess = String(body.sess || "");
    const cafeId = String(body.cafe_id || "");
    const path = String(body.path || "").slice(0, 120);
    const ms = Math.round(Number(body.ms) || 0);
    if (!EVENTS.has(name) || !ID.test(anon) || !ID.test(sess) || !CAFE.test(cafeId) || !path.startsWith("/")) return done();
    const me = await getMe();
    if (me?.admin) return done();
    await append("events", { name, anon, sess, cafe_id: cafeId, path, ms: ms >= 0 && ms <= DAY_MS ? ms : 0 });
  } catch {
    /* 기록은 덤이라 실패해도 넘어간다 */
  }
  return done();
}
