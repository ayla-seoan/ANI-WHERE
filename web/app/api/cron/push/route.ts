import { NextResponse } from "next/server";
import { getPopupData } from "@/lib/data";
import { bookingMap } from "@/lib/server/booking";
import { ruleSettings } from "@/lib/server/member";
import { allPrefs, allSubs, markGone, pushReady, sendPush, type PushMsg } from "@/lib/server/push";
import { current, rows } from "@/lib/server/store";

// 아침 푸시 (업데이트 6, 12/30): Vercel Cron 이 하루 한 번(한국 시간 오전 9시쯤) 부른다 — vercel.json crons.
// 푸시를 켠 회원에게, 북마크한 팝업의 '예약 오픈(오늘 · 내일)' · '오늘 오픈' · '오늘 종료' 를 보낸다.
// 회원 알림 설정(alert_prefs)과 관리자 알림 규칙(open · end 켜짐)을 따른다. 열쇠는 CRON_SECRET (Authorization: Bearer).
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_PER_MEMBER = 4;

export async function GET(req: Request) {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!pushReady()) return NextResponse.json({ skipped: "push keys not set" });

  const now = Date.now() + 9 * 3600_000;
  const today = new Date(now).toISOString().slice(0, 10);
  const tomorrow = new Date(now + 86400000).toISOString().slice(0, 10);
  const [{ popups }, subs, prefs, booking, rules, favRows] = await Promise.all([
    getPopupData(),
    allSubs(),
    allPrefs(),
    bookingMap(),
    ruleSettings(),
    rows("favorites").then(current),
  ]);
  const favs = new Map<string, Set<string>>();
  for (const r of favRows) {
    const k = String(r.user).replace(/^m:/, "");
    if (!favs.has(k)) favs.set(k, new Set());
    favs.get(k)!.add(String(r.cafe_id));
  }

  let sent = 0;
  let gone = 0;
  let failed = 0;
  for (const [member, devices] of subs) {
    const mine = favs.get(member);
    if (!mine?.size) continue;
    const pf = prefs.get(member) || { booking: true, open: true, end: true };
    const msgs: PushMsg[] = [];
    for (const p of popups) {
      if (!mine.has(p.id)) continue;
      const name = [p.work, p.name].filter(Boolean).join(" · ");
      const url = `/popup/${p.id}`;
      const at = booking.get(p.id);
      if (pf.booking && at && (at.slice(0, 10) === today || at.slice(0, 10) === tomorrow))
        msgs.push({ title: `${at.slice(0, 10) === today ? "오늘" : "내일"} ${at.slice(11)} 예약 오픈`, body: name, url, tag: `b-${p.id}-${at.slice(0, 10) === today ? 0 : 1}` });
      if (pf.open && rules.open.enabled && p.start === today) msgs.push({ title: "오늘 오픈", body: name, url, tag: `o-${p.id}` });
      if (pf.end && rules.end.enabled && p.end === today && p.start < today) msgs.push({ title: "오늘 종료", body: name, url, tag: `e-${p.id}` });
    }
    if (!msgs.length) continue;
    // 많으면 예약 오픈부터 몇 개만, 나머지는 한 줄로 묶는다
    const out = msgs.slice(0, MAX_PER_MEMBER);
    if (msgs.length > MAX_PER_MEMBER) out.push({ title: `알림 ${msgs.length - MAX_PER_MEMBER}건 더`, body: "내 캘린더에서 확인해 주세요.", url: "/calendar", tag: `more-${today}` });
    for (const d of devices) {
      for (const m of out) {
        const r = await sendPush(d, m);
        if (r === "ok") sent++;
        else if (r === "gone") {
          gone++;
          await markGone(member, d.id);
          break;
        } else failed++;
      }
    }
  }
  return NextResponse.json({ day: today, members: subs.size, sent, gone, failed });
}
