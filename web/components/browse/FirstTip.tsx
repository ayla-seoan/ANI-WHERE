"use client";
import { useEffect, useState } from "react";
import { CloseIcon } from "../Icons";

// 처음 온 사람에게 한 번만 보여 주는 한 줄 안내 (12/30). 닫으면 이 브라우저에 기억한다 (저장이 막혀 있으면 이번 방문만 숨김).
const KEY = "aniwhere.firstTip.dismissed";

export default function FirstTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(KEY) !== "1") setShow(true);
    } catch {
      setShow(true);
    }
  }, []);
  if (!show) return null;
  const close = () => {
    setShow(false);
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* 저장이 막혀 있어도 동작은 계속 */
    }
  };
  return (
    <div className="first-tip" role="note">
      <p>
        <b>처음이세요?</b> <b>이번 주말</b>을 누르면 주말에 여는 팝업만 볼 수 있어요. 북마크한 팝업은 위쪽 <b>내 캘린더</b>에 모여요.
      </p>
      <button type="button" aria-label="안내 닫기" onClick={close}>
        <CloseIcon />
      </button>
    </div>
  );
}
