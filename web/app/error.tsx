"use client";
import Link from "next/link";
import { useEffect } from "react";

// 화면을 그리다 오류가 나면 흰 화면 대신 이 안내를 보여 준다 (12/30). 오류 내용은 화면에 내보이지 않는다.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="center-box">
      <img src="/icons/icon-192.png" alt="" width={96} height={96} />
      <h1>화면을 불러오지 못했어요</h1>
      <p>
        잠깐 문제가 생겼어요. 입력하던 내용이 있다면 다시 시도해 주세요.
        <br />
        계속 안 되면 처음 화면에서 다시 찾아볼 수 있어요.
      </p>
      <div className="actions">
        <button type="button" className="btn" onClick={reset}>
          다시 시도
        </button>
        <Link className="btn ghost" href="/">
          처음 화면으로
        </Link>
      </div>
    </div>
  );
}
