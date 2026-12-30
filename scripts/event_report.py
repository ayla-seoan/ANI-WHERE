"""화면 이벤트 지표 (최종 프로젝트 · 출시 전후 비교). 014_events 표를 읽어 common/stats.event_metrics 로 센다.

  python scripts/event_report.py --since 2026-12-28 --until 2027-01-03           # 출력만
  python scripts/event_report.py --since 2026-12-28 --until 2027-01-03 --save    # docs/event-log.md 에 쌓기

기간은 KST 날짜(둘 다 포함). 출시 전 1주 · 출시 후 2주를 같은 명령으로 따로 잰다.
"""
from __future__ import annotations

import argparse
import sys
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
load_dotenv(ROOT / ".env")  # 이게 없으면 STORAGE_MODE 를 못 읽어 로컬(0건)을 센다 (12/30 발견)

from common import stats  # noqa: E402
from common.storage import Storage  # noqa: E402


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", required=True)
    ap.add_argument("--until", required=True)
    ap.add_argument("--label", default="", help="예: 출시 전 1주")
    ap.add_argument("--save", action="store_true")
    args = ap.parse_args()

    st = Storage(worksheet="events", headers=stats.EVENT_HEADERS)
    if st.mode != "supabase":
        print(f"주의: 저장소가 {st.mode} 예요. 운영 기록이 아니라 이 컴퓨터의 기록을 셉니다.")
    if st.fallback_reason:
        print(f"events 표를 못 읽었어요: {st.fallback_reason}")
    m = stats.event_metrics(st.all_rows(), args.since, args.until)

    def pct(x: dict) -> str:
        return f"{x['비율']}% ({x['분자']}/{x['분모']}명)" if x["비율"] is not None else f"아직 없음 (0/{x['분모']}명)"

    sec = m["첫 화면→상세 중앙값초"]
    lines = [
        f"### {date.today()} 잼 · {args.label or m['기간']}",
        f"- 기간: {m['기간']} (KST) · 이벤트 {m['이벤트 수']}건 · 사람(브라우저) {m['사람 수']}명",
        f"- 상세를 연 사람 중 공식 공지 링크를 누른 비율: **{pct(m['공지 링크 비율'])}**",
        f"- 북마크한 사람 중 캘린더를 연 비율: **{pct(m['캘린더 비율'])}**",
        f"- 첫 화면 → 상세 중앙값: **{f'{sec}초' if sec is not None else '아직 없음'}** "
        f"(탭 {m['첫 화면→상세 탭 수']}개, 상세로 바로 들어온 탭 {m['상세로 바로 들어온 탭']}개는 뺌)",
        "",
    ]
    text = "\n".join(lines)
    print(text)
    if args.save:
        log = ROOT / "docs" / "event-log.md"
        if not log.exists():
            log.write_text(
                "# 화면 이벤트 기록 (최종 프로젝트)\n\n"
                "`python scripts/event_report.py --since … --until … --save` 결과를 날짜별로 **쌓기만** 합니다.\n"
                "계산은 `common/stats.event_metrics` 한곳. 사람 = 브라우저 무작위 번호(이름 · 연락처 · IP 없음).\n\n",
                encoding="utf-8",
            )
        with log.open("a", encoding="utf-8") as f:
            f.write(text + "\n")
        print(f"저장: {log}")


if __name__ == "__main__":
    main()
