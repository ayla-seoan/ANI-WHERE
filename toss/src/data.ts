// 팝업 목록 읽기. ① 묶어 둔 스냅샷을 바로 보여 주고 ② 공개 웹의 최신 목록(/api/popups)을 받아 오면 바꾼다.
// 정리 규칙은 web/lib/data.ts 의 normalize 와 같다 (그 파일은 서버 전용이라 가져올 수 없어 순수 부분만 옮김).
import { areaName, cityName, regionOf, type Popup } from "@web/popup";
import { imgUrl } from "@web/uploads";
import snapshot from "./snapshot.json";

/** 공개 웹 주소. 예전 사진(/img/…)과 최신 목록을 여기서 받는다 */
export const SITE = "https://ani-where.vercel.app";
const LIVE_TIMEOUT_MS = 5000;

type Row = Record<string, unknown>;

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function ymd(v: unknown): string {
  const m = str(v).match(/(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (!m) return "";
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1) return "";
  return date.toISOString().slice(0, 10);
}

const list = (v: unknown) =>
  str(v)
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

/** 사진 주소를 미니앱에서 열리는 완성된 https 주소로 */
function absolute(url: string): string {
  if (/^https:\/\//i.test(url)) return url;
  return url.startsWith("/") ? SITE + url : "";
}

function imageUrls(v: unknown): string[] {
  const out: string[] = [];
  for (const raw of str(v).split(/[\s,]+/)) {
    const name = raw.trim();
    if (!name) continue;
    if (/^https:\/\//i.test(name)) out.push(name);
    else if (imgUrl(name)) out.push(SITE + imgUrl(name));
  }
  return Array.from(new Set(out));
}

function linkUrls(v: unknown): string[] {
  const ok: string[] = [];
  for (const raw of str(v).split(/\s+/)) {
    try {
      const u = new URL(raw);
      if (u.protocol === "https:" || u.protocol === "http:") ok.push(u.toString());
    } catch {
      /* URL 이 아니면 버린다 */
    }
  }
  const uniq = Array.from(new Set(ok));
  const isRecal = (u: string) => /(^|\.)recal\.kr$/i.test(new URL(u).hostname);
  return [...uniq.filter((u) => !isRecal(u)), ...uniq.filter(isRecal)]; // recal.kr 은 뒤로
}

const inKorea = (lat: number | null, lng: number | null) =>
  lat !== null && lng !== null && lat > 32 && lat < 39.5 && lng > 124 && lng < 132;

function normalize(row: Row): Popup | null {
  const id = str(row.entry_id);
  if (!id || !/^[\w-]+$/.test(id)) return null;
  const name = str(row.cafe_name);
  const work = str(row.work);
  if (!name && !work) return null;
  let start = ymd(row.start_date);
  let end = ymd(row.end_date);
  if (start && end && end < start) [start, end] = [end, start];
  const lat = num(row.lat);
  const lng = num(row.lng);
  const ok = inKorea(lat, lng);
  const address = str(row.address);
  const links = linkUrls(row.links);
  const r = row.rating as { avg?: unknown; n?: unknown } | undefined;
  const avg = num(r?.avg);
  const n = num(r?.n);
  return {
    id,
    name: name || "매장 미정",
    work: work || "작품 미정",
    characters: str(row.characters),
    address,
    region: regionOf(address),
    area: areaName(address),
    city: cityName(address),
    lat: ok ? lat : null,
    lng: ok ? lng : null,
    start,
    end,
    perks: list(row.perks),
    goods: list(row.goods),
    tags: list(row.tags),
    images: imageUrls(row.images),
    links: links.length ? links : linkUrls(row.intro_src),
    intro: str(row.intro),
    updatedAt: str(row.updated_at),
    createdAt: str(row.created_at) || str(row.updated_at),
    rating: avg !== null && n ? { avg, n } : null,
  };
}

export function fromSnapshot(): Popup[] {
  const out: Popup[] = [];
  for (const r of (snapshot as { rows: Row[] }).rows) {
    try {
      const p = normalize(r);
      if (p) out.push(p);
    } catch {
      /* 한 행이 이상해도 나머지는 보여 준다 */
    }
  }
  return out;
}

export const snapshotDate = (snapshot as { builtAt: string }).builtAt.slice(0, 10);

/** 공개 웹이 이미 정리해서 주는 목록. 모양이 다르면 버리고 스냅샷을 그대로 쓴다 */
export async function fetchLive(): Promise<Popup[] | null> {
  try {
    const res = await fetch(`${SITE}/api/popups`, { signal: AbortSignal.timeout(LIVE_TIMEOUT_MS) });
    if (!res.ok) return null;
    const body = (await res.json()) as { popups?: unknown };
    if (!Array.isArray(body.popups) || !body.popups.length) return null;
    const out: Popup[] = [];
    for (const p of body.popups as Popup[]) {
      if (!p || typeof p.id !== "string" || typeof p.name !== "string" || !Array.isArray(p.images)) continue;
      out.push({ ...p, images: p.images.map(absolute).filter(Boolean) });
    }
    return out.length ? out : null;
  } catch {
    return null;
  }
}

// ---- 북마크: 로그인 없이 이 기기에만 저장한다 (개인정보를 받지 않는다) ----
const FAV_KEY = "aw_toss_favs";

export function loadFavs(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function saveFavs(ids: string[]) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(ids));
  } catch {
    /* 저장이 막혀 있어도 화면은 그대로 쓴다 */
  }
}
