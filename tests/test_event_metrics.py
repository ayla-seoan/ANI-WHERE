from common.stats import event_metrics


def ev(name, anon, sess, ts, ms=0):
    return {"status": "active", "name": name, "anon": anon, "sess": sess, "updated_at": ts, "ms": ms}


def test_event_metrics_counts_people_and_median():
    rows = [
        ev("detail_view", "a", "s1", "2026-12-28T01:00:00Z", 30000),
        ev("detail_view", "a", "s1", "2026-12-28T01:05:00Z", 90000),  # 같은 탭 두 번째 상세는 시간에서 빠짐
        ev("link_official", "a", "s1", "2026-12-28T01:01:00Z"),
        ev("detail_view", "b", "s2", "2026-12-28T02:00:00Z", 50000),
        ev("detail_view", "c", "s3", "2026-12-28T03:00:00Z", 200),  # 상세로 바로 들어옴
        ev("bookmark_on", "b", "s2", "2026-12-28T02:01:00Z"),
        ev("bookmark_on", "c", "s3", "2026-12-28T03:01:00Z"),
        ev("calendar_open", "b", "s2", "2026-12-28T02:02:00Z"),
        ev("detail_view", "d", "s4", "2026-12-20T02:00:00Z", 10000),  # 기간 밖
    ]
    m = event_metrics(rows, "2026-12-28", "2027-01-03")
    assert m["사람 수"] == 3
    assert m["공지 링크 비율"] == {"분모": 3, "분자": 1, "비율": 33.3}
    assert m["캘린더 비율"] == {"분모": 2, "분자": 1, "비율": 50.0}
    assert m["첫 화면→상세 중앙값초"] == 40.0
    assert m["상세로 바로 들어온 탭"] == 1


def test_event_metrics_empty():
    m = event_metrics([], "2026-12-28", "2027-01-03")
    assert m["공지 링크 비율"]["비율"] is None and m["첫 화면→상세 중앙값초"] is None
