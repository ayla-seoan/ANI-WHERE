"use client";
import { useEffect, useState, useTransition } from "react";
import { pushOffAction, pushOnAction, pushTestAction, savePrefsAction } from "@/app/alert-actions";
import { toast } from "@/components/member/Toast";

// 마이페이지 '알림 설정' (업데이트 6, 12/30).
//  - 알림 종류 켜기/끄기 (예약 오픈 · 팝업 오픈 · 종료): 종 알림 · 내 캘린더 · 푸시에 함께 적용된다
//  - 이 기기에서 푸시 받기: 브라우저 알림 허용 → 푸시 주소를 서버에 저장. 끄면 바로 지운 것으로 기록한다
// pushKey 가 비어 있으면(서버에 푸시 열쇠가 없으면) 푸시 줄은 '준비 중' 으로만 보인다.
export type AlertPrefs = { booking: boolean; open: boolean; end: boolean };

function toKey(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function Switch({ on, label, sub, disabled, onChange }: { on: boolean; label: string; sub: string; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="mp-row">
      <span className="mp-row-t">
        <b>{label}</b>
        <small>{sub}</small>
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className={`mp-sw${on ? " on" : ""}`} disabled={disabled} onClick={() => onChange(!on)}>
        <i />
        <span>{on ? "켜짐" : "꺼짐"}</span>
      </button>
    </div>
  );
}

export default function AlertSettings({ prefs, pushKey }: { prefs: AlertPrefs; pushKey: string }) {
  const [p, setP] = useState(prefs);
  const [busy, start] = useTransition();
  // 푸시: unknown(확인 중) · unsupported · denied · off · on
  const [push, setPush] = useState<"unknown" | "unsupported" | "denied" | "off" | "on">("unknown");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setPush("unsupported");
    if (Notification.permission === "denied") return setPush("denied");
    let live = true;
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.pushManager.getSubscription())
      .then((s) => live && setPush(s ? "on" : "off"))
      .catch(() => live && setPush("off"));
    return () => {
      live = false;
    };
  }, []);

  const save = (next: AlertPrefs) => {
    const before = p;
    setP(next);
    start(async () => {
      const r = await savePrefsAction(next);
      if (r.error) {
        setP(before);
        toast(r.error, "error");
      } else toast(r.ok || "저장했어요.", "ok");
    });
  };

  const pushOn = () =>
    start(async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setPush(perm === "denied" ? "denied" : "off");
          return toast("브라우저에서 알림을 허용해야 켤 수 있어요.", "error");
        }
        const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
        await navigator.serviceWorker.ready;
        const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(pushKey) }));
        const j = sub.toJSON();
        const r = await pushOnAction({ endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth });
        if (r.error) {
          await sub.unsubscribe().catch(() => {});
          return toast(r.error, "error");
        }
        setPush("on");
        toast(r.ok || "푸시 알림을 켰어요.", "ok");
      } catch {
        toast("이 브라우저에서는 푸시를 켜지 못했어요.", "error");
      }
    });

  const pushOff = () =>
    start(async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          const r = await pushOffAction(sub.endpoint);
          await sub.unsubscribe().catch(() => {});
          if (r.error) return toast(r.error, "error");
        }
        setPush("off");
        toast("이 기기의 푸시 알림을 껐어요.", "ok");
      } catch {
        toast("끄지 못했어요. 잠시 뒤 다시 시도해 주세요.", "error");
      }
    });

  const pushSub = !pushKey
    ? "푸시 알림은 아직 준비 중이에요. 지금은 종 알림 · 내 캘린더로 알려 드려요."
    : push === "unsupported"
      ? "이 브라우저는 푸시를 지원하지 않아요. 아이폰은 '홈 화면에 추가' 한 앱에서 켤 수 있어요."
      : push === "denied"
        ? "브라우저 설정에서 이 사이트의 알림이 막혀 있어요. 허용으로 바꾼 뒤 다시 켜 주세요."
        : "북마크한 팝업 소식을 아침 9시쯤 이 기기로 보내요. 켜면 이 기기의 푸시 주소를 저장하고, 끄면 바로 지워요.";

  return (
    <div className="mp-alerts" id="mp-alerts">
      <h3>알림 설정</h3>
      <Switch on={p.booking} label="예약 오픈 알림" sub="북마크한 팝업의 예약이 열리기 3일 전부터 당일까지" disabled={busy} onChange={(v) => save({ ...p, booking: v })} />
      <Switch on={p.open} label="팝업 오픈 알림" sub="북마크한 팝업이 열리기 전부터 당일까지" disabled={busy} onChange={(v) => save({ ...p, open: v })} />
      <Switch on={p.end} label="종료 알림" sub="북마크한 팝업이 끝나기 전부터 당일까지" disabled={busy} onChange={(v) => save({ ...p, end: v })} />
      <Switch
        on={push === "on"}
        label="이 기기에서 푸시 받기"
        sub={pushSub}
        disabled={busy || !pushKey || push === "unknown" || push === "unsupported" || push === "denied"}
        onChange={(v) => (v ? pushOn() : pushOff())}
      />
      {push === "on" && (
        <button
          type="button"
          className="mp-btn"
          disabled={busy}
          onClick={() =>
            start(async () => {
              const r = await pushTestAction();
              toast(r.error || r.ok || "", r.error ? "error" : "ok");
            })
          }
        >
          시험 알림 보내기
        </button>
      )}
    </div>
  );
}
