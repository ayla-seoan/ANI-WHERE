// 예약 오픈 일시 (업데이트 6, 12/30) — 화면 · 서버가 같이 쓰는 글자 규칙. 값은 'YYYY-MM-DDTHH:MM' (한국 시간).
export const OPEN_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/** '12.31 20:00' */
export function openAtText(openAt: string): string {
  const [d, t] = openAt.split("T");
  return `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))} ${t}`;
}

/** 오늘 기준 며칠 남았나 (지났으면 음수) */
export const openAtLeft = (openAt: string, today: string) => dayDiff(today, openAt.slice(0, 10));

/** 배지 글자: '오늘 20:00 예약 오픈' · '예약 오픈 D-2' · (지났으면) '예약 받는 중' */
export function openAtBadge(openAt: string, today: string): string {
  const n = openAtLeft(openAt, today);
  if (n < 0) return "예약 받는 중";
  if (n === 0) return `오늘 ${openAt.slice(11)} 예약 오픈`;
  return `예약 오픈 D-${n}`;
}
