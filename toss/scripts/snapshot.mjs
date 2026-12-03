// 빌드할 때 data/cafes.json · reviews.json 에서 '지금 보이는 팝업' 만 뽑아 src/snapshot.json 으로 만든다.
// 미니앱은 서버가 없어서(앱인토스는 정적 파일만) 이 스냅샷을 묶어 두고, 켜질 때 공개 웹의 최신 목록을 한 번 더 받아 본다.
// 운영용 칸(note · editor · source · row_id)과 리뷰 본문 · 닉네임은 넣지 않는다 (MCP 서버와 같은 원칙).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ANIWHERE_DATA_DIR || join(here, "..", "..", "data");
const KEEP = [
  "entry_id", "updated_at", "cafe_name", "work", "characters", "address", "lat", "lng",
  "start_date", "end_date", "perks", "goods", "images", "tags", "links", "intro", "intro_src",
];

const read = (name) => {
  try {
    const rows = JSON.parse(readFileSync(join(dataDir, name), "utf8"));
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
};

/** append-only 표에서 entry_id 별 최신 revision, 그중 active 만 */
function latestActive(rows) {
  const latest = new Map();
  for (const r of rows) {
    if (!r || typeof r !== "object" || !r.entry_id) continue;
    const prev = latest.get(r.entry_id);
    if (!prev || Number(r.revision || 0) > Number(prev.revision || 0)) latest.set(r.entry_id, r);
  }
  return [...latest.values()].filter((r) => r.status === "active");
}

const cafes = read("cafes.json");
const first = new Map();
for (const r of cafes) {
  if (!r?.entry_id || !r.updated_at) continue;
  const prev = first.get(r.entry_id);
  if (!prev || r.updated_at < prev) first.set(r.entry_id, r.updated_at);
}

const sums = new Map();
for (const r of latestActive(read("reviews.json"))) {
  const rating = Number(r.rating);
  if (r.parent_id || !(rating >= 1 && rating <= 5)) continue;
  const cur = sums.get(r.cafe_id) ?? { s: 0, n: 0 };
  sums.set(r.cafe_id, { s: cur.s + rating, n: cur.n + 1 });
}

const rows = latestActive(cafes).map((r) => {
  const out = {};
  for (const k of KEEP) out[k] = r[k] ?? "";
  out.created_at = first.get(r.entry_id) || r.updated_at || "";
  const s = sums.get(r.entry_id);
  if (s) out.rating = { avg: Math.round((s.s / s.n) * 10) / 10, n: s.n };
  return out;
});

mkdirSync(join(here, "..", "src"), { recursive: true });
writeFileSync(
  join(here, "..", "src", "snapshot.json"),
  JSON.stringify({ builtAt: new Date().toISOString(), rows }),
);
console.log(`[snapshot] 팝업 ${rows.length}곳 → src/snapshot.json`);
