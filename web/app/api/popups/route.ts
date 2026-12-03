import { NextResponse } from "next/server";
import { getPopupData } from "@/lib/data";

// 토스 미니앱(toss/, 앱인토스)이 최신 팝업 목록을 받아 가는 읽기 전용 주소.
// 미니앱은 서버 없이 정적 파일만 올릴 수 있어서, 묶어 둔 스냅샷 대신 여기서 최신 목록을 한 번 받는다.
// 화면에 이미 공개된 칸(Popup)만 준다 — note · editor · source · 리뷰 본문 · 닉네임은 없다. 쓰기는 없다.
export const revalidate = 600; // 팝업 목록 캐시와 같은 10분

const CORS = {
  "Access-Control-Allow-Origin": "*", // 로그인 쿠키를 쓰지 않는 공개 목록이라 어디서 읽어도 같다
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export async function GET() {
  const { popups } = await getPopupData();
  return NextResponse.json({ popups }, { headers: { ...CORS, "Cache-Control": "public, s-maxage=600, stale-while-revalidate=600" } });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
