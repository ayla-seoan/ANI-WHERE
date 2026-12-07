import AdfitSlot from "./AdfitSlot";

// 광고 칸 (공개 웹에만, 12/7). 홈 · 리스트 · 팝업 상세에 한 화면 한 칸씩 — 로그인 · 가입 · 마이페이지 · 관리자 화면에는 넣지 않는다.
// 광고 단위 번호는 서버 환경변수에서 읽어 넘긴다 (NEXT_PUBLIC_ 을 늘리지 않는다). 비어 있으면 아무것도 그리지 않는다.
//   ADFIT_UNIT_PC      카카오 애드핏 광고 단위 (728×90)   예) DAN-xxxxxxxxxxxxxxxx
//   ADFIT_UNIT_MOBILE  카카오 애드핏 광고 단위 (320×100)
//   COUPANG_WIDGET_ID · COUPANG_TRACKING_CODE  쿠팡 파트너스 다이나믹 배너 (id · trackingCode)

const UNIT = /^DAN-[A-Za-z0-9]{6,40}$/;
const unit = (v: string | undefined) => (UNIT.test((v || "").trim()) ? (v || "").trim() : "");

/** 카카오 애드핏 배너. 같은 광고 단위를 한 화면에 두 번 쓰지 않는다 (애드핏 정책) — 화면마다 한 번만 부른다 */
export function Ad() {
  const pc = unit(process.env.ADFIT_UNIT_PC);
  const mobile = unit(process.env.ADFIT_UNIT_MOBILE);
  if (!pc && !mobile) return null;
  return <AdfitSlot pc={pc} mobile={mobile} />;
}

/** 쿠팡 파트너스 배너 (팝업 상세 맨 아래). 수수료 고지 문구는 공정위 지침상 꼭 같이 보여야 한다 */
export function CoupangBanner() {
  const id = (process.env.COUPANG_WIDGET_ID || "").trim();
  const code = (process.env.COUPANG_TRACKING_CODE || "").trim();
  if (!/^\d{3,12}$/.test(id) || !/^AF\d{4,12}$/.test(code)) return null;
  const qs = new URLSearchParams({ id, template: "carousel", trackingCode: code, width: "680", height: "140" });
  return (
    <aside className="adslot coupang" aria-label="광고">
      <span className="adslot-tag">광고</span>
      <iframe
        className="coupang-frame"
        src={`https://ads-partners.coupang.com/widgets.html?${qs}`}
        width={680}
        height={140}
        loading="lazy"
        referrerPolicy="unsafe-url"
        scrolling="no"
      />
      <p className="adslot-note">이 배너는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>
    </aside>
  );
}
