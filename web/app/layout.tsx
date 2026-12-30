import Link from "next/link";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./member.css";
import "./admin.css";
import "./edit.css";
import "./pages.css";
// A안 디자인 (11/25): 예전 규칙 뒤에 불러서 덮는다
import "./a-shell.css";
import "./a-home.css";
import "./a-browse.css";
import "./a-detail.css";
import "./a-member.css";
import "./a-admin.css";
import { getPopupData } from "@/lib/data";
import Gnb from "@/components/Gnb";
import Footer from "@/components/Footer";
import InstallHint from "@/components/InstallHint";
import SWRegister from "@/components/SWRegister";
import ScrollTop from "@/components/ScrollTop";
import NavProgress from "@/components/NavProgress";
import EvTracker from "@/components/EvTracker";
import { Suspense } from "react";
import Toast from "@/components/member/Toast";
import { MemberProvider, type MeLite } from "@/components/member/MemberContext";
import type { BellData } from "@/components/member/Bell";
import { bookingMarks, bookmarkMarks, withPrefs, inbox, ruleSettings, whyOf } from "@/lib/server/member";
import { bookingMap } from "@/lib/server/booking";
import { prefsOf } from "@/lib/server/push";
import { ntfCookieName, ntfRead } from "@/lib/server/ntf";
import { getMe, getMyFavs } from "@/lib/server/session";
import { todayKST } from "@/lib/popup";

const siteUrl =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "ANI:WHERE — 애니 팝업·콜라보 카페 찾기", template: "%s | ANI:WHERE" },
  description:
    "지금 열린 애니메이션 팝업스토어·콜라보 카페를 지역·작품으로 찾고, 가기 전에 기간·특전·위치를 확인하세요.",
  applicationName: "ANI:WHERE",
  appleWebApp: { capable: true, title: "ANI:WHERE", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: { type: "website", siteName: "ANI:WHERE", locale: "ko_KR", images: ["/icons/icon-512.png"] },
};

export const viewport: Viewport = {
  themeColor: "#E9F7F2",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // 속도 (11/19): 예전엔 팝업 → 회원 → 북마크 → 알림 규칙 → 알림 → 읽음을 하나씩 기다렸다. 서로 기다릴 필요 없는 것은 함께 읽는다
  // 로그인한 회원 (쿠키 aw_session). 회원이면 북마크 · 종 알림도 서버에서 읽어 넘긴다
  const [data, me, favIds] = await Promise.all([getPopupData(), getMe(), getMyFavs()]);
  let bell: BellData | null = null;
  if (me) {
    const today = todayKST();
    // 업데이트 6 (12/30): 회원 알림 설정 · 확인된 예약 오픈 일시도 함께 읽는다
    const [baseRules, prefs, booking] = await Promise.all([ruleSettings(), prefsOf(me.key), bookingMap()]);
    const rules = withPrefs(baseRules, prefs);
    const [box, read] = await Promise.all([inbox(me.key, rules, today), ntfRead(me.key)]);
    const fav = new Set(favIds);
    bell = {
      inbox: box.slice(0, 10),
      marks: [...(prefs.booking ? bookingMarks(data.popups, fav, booking, today) : []), ...bookmarkMarks(data.popups, fav, rules, today)],
      cookie: ntfCookieName(me.key),
      read,
      near: { on: rules.near.enabled, why: whyOf("near", rules) },
    };
  }
  const meLite: MeLite = me
    ? {
        nick: String(me.row.nickname || ""),
        avatar: String(me.row.avatar || ""),
        admin: me.admin,
        key4: `m${me.key.slice(0, 4)}`,
      }
    : null;
  return (
    <html lang="ko">
      <head>
        {/* 앱(Streamlit)과 같은 글꼴: 제목 Jua, 본문 나눔스퀘어라운드 → Pretendard */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Jua&family=Titan+One&display=swap" rel="stylesheet" />
        <link
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"
          rel="stylesheet"
        />
        <link
          href="https://cdn.jsdelivr.net/gh/moonspam/NanumSquareRound@1.0/nanumsquareround.min.css"
          rel="stylesheet"
        />
      </head>
      <body className={me ? "member" : undefined}>
        <MemberProvider me={meLite} favIds={favIds}>
          <div className="page">
            <Gnb bell={bell} />
            <main className="main">{children}</main>
            <Footer />
          </div>
          {me && (
            // 오른쪽 아래 코랄색 + (등록하기 /add, 회원에게만 보인다, 앱과 같게)
            <Link className="add-fab" href="/add" aria-label="새 팝업 등록">
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M12 5v14M5 12h14" />
              </svg>
            </Link>
          )}
          <Toast />
        </MemberProvider>
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <EvTracker />
        <ScrollTop />
        <InstallHint />
        <SWRegister />
      </body>
    </html>
  );
}
