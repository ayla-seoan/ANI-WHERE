import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Device } from "@apps-in-toss/web-framework";
import {
  addDays,
  daysBetween,
  detailSpan,
  hostOf,
  mapLink,
  matchQuery,
  periodDot,
  regionColor,
  sortPopups,
  stateOf,
  statusOf,
  toItem,
  todayKST,
  type Item,
  type Popup,
} from "@web/popup";
import { answer, DEFAULT_CHIPS, GUIDE_EXAMPLES, MAX_QUESTION, CARD_MAX } from "@web/ask";
import { fetchLive, fromSnapshot, loadFavs, saveFavs, snapshotDate } from "./data";
import poster from "./assets/default_poster.webp";
import mascot from "./assets/mascot.png";

// ---------- 주소(#) 로 화면 고르기: 토스 내비게이션 바의 뒤로가기가 그대로 먹힌다 ----------
type Route = { tab: "home" | "list" | "ask" | "saved" } | { tab: "detail"; id: string };

function parseHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, "");
  if (h.startsWith("p/")) return { tab: "detail", id: decodeURIComponent(h.slice(2)) };
  if (h === "list" || h === "ask" || h === "saved") return { tab: h };
  return { tab: "home" };
}

const go = (path: string) => {
  window.location.hash = path;
};

/** 바깥 사이트(공식 공지 · 지도)는 토스가 여는 브라우저로. 브라우저에서 미리 볼 때는 새 창 */
async function openOutside(url: string) {
  try {
    await Device.openURL(url);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

// ---------- 작은 조각 ----------
function Poster({ src, alt }: { src?: string; alt: string }) {
  const [bad, setBad] = useState(false);
  return <img src={!src || bad ? poster : src} alt={alt} loading="lazy" onError={() => setBad(true)} />;
}

function Badge({ p, today }: { p: Pick<Popup, "start" | "end">; today: string }) {
  const s = stateOf(p, today);
  return <span className={`badge ${s.color}`}>{s.label}</span>;
}

function Area({ area, city }: { area: string; city: string }) {
  if (!area) return null;
  return (
    <span className="area" style={{ background: regionColor(city) }}>
      {area}
    </span>
  );
}

function Heart({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      className={`heart ${on ? "on" : ""}`}
      aria-label={on ? "북마크 해제" : "북마크"}
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />
      </svg>
    </button>
  );
}

type CardProps = { it: Item; today: string; fav: boolean; onFav: (id: string) => void };

function TallCard({ it, today, fav, onFav }: CardProps) {
  return (
    <article className="tall" onClick={() => go(`/p/${it.id}`)}>
      <div className="tall-img">
        <Poster src={it.poster} alt="" />
        <Area area={it.area} city={it.city} />
        <Heart on={fav} onClick={() => onFav(it.id)} />
      </div>
      <Badge p={it} today={today} />
      <h3>{it.work}</h3>
      <p>{periodDot(it)}</p>
    </article>
  );
}

function RowCard({ it, today, fav, onFav, note }: CardProps & { note?: string }) {
  return (
    <article className="row" onClick={() => go(`/p/${it.id}`)}>
      <div className="row-img">
        <Poster src={it.poster} alt="" />
      </div>
      <div className="row-body">
        <div className="row-top">
          <Badge p={it} today={today} />
          <Area area={it.area} city={it.city} />
          {note ? <span className="note">{note}</span> : null}
        </div>
        <h3>{it.work}</h3>
        <p className="sub">{it.name}</p>
        <p className="when">
          {periodDot(it)}
          {it.rating ? <span className="star"> · ★ {it.rating.avg.toFixed(1)}</span> : null}
        </p>
      </div>
      <Heart on={fav} onClick={() => onFav(it.id)} />
    </article>
  );
}

function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <img src={mascot} alt="" width={88} />
      <strong>{title}</strong>
      {children}
    </div>
  );
}

function Section({ title, more, children }: { title: string; more?: () => void; children: ReactNode }) {
  return (
    <section className="sec">
      <header>
        <h2>{title}</h2>
        {more ? (
          <button className="link" onClick={more}>
            전체 보기
          </button>
        ) : null}
      </header>
      {children}
    </section>
  );
}

// ---------- 홈 ----------
function Home({ items, today, favs, onFav }: { items: Item[]; today: string; favs: Set<string>; onFav: (id: string) => void }) {
  const live = items.filter((i) => statusOf(i, today) === "ongoing");
  const soon = live
    .filter((i) => daysBetween(today, i.end) <= 7)
    .sort((a, b) => a.end.localeCompare(b.end))
    .slice(0, 10);
  const fresh = [...items]
    .filter((i) => statusOf(i, today) !== "ended")
    .sort((a, b) => b.created.localeCompare(a.created))
    .slice(0, 10);
  const upcoming = items
    .filter((i) => statusOf(i, today) === "upcoming" && i.start <= addDays(today, 30))
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 10);
  const card = (it: Item) => <TallCard key={it.id} it={it} today={today} fav={favs.has(it.id)} onFav={onFav} />;

  return (
    <>
      <div className="hero">
        <div>
          <p>오늘 갈 수 있는 애니 팝업</p>
          <strong>
            <b>{live.length}</b>곳이 열려 있어요
          </strong>
          <button className="btn" onClick={() => go("/list")}>
            전체 팝업 보기
          </button>
        </div>
        <img src={mascot} alt="" width={96} />
      </div>
      {!items.length ? (
        <Empty title="아직 보여 줄 팝업이 없어요">
          <p>매일 아침 새 팝업을 모아요. 조금 뒤에 다시 열어 주세요.</p>
        </Empty>
      ) : null}
      {soon.length ? (
        <Section title="곧 끝나는 팝업" more={() => go("/list")}>
          <div className="hscroll">{soon.map(card)}</div>
        </Section>
      ) : null}
      {fresh.length ? (
        <Section title="따끈따끈 신규 등록">
          <div className="hscroll">{fresh.map(card)}</div>
        </Section>
      ) : null}
      {upcoming.length ? (
        <Section title="곧 열리는 팝업">
          <div className="hscroll">{upcoming.map(card)}</div>
        </Section>
      ) : null}
      <button className="askbar" onClick={() => go("/ask")}>
        <img src={mascot} alt="" width={36} />
        <span>
          <strong>어디 갈지 고민될 땐 물어보세요</strong>
          <small>“이번 주말 홍대 팝업” 처럼 말로 찾아요</small>
        </span>
      </button>
    </>
  );
}

// ---------- 리스트 ----------
const STATES = [
  ["all", "전체"],
  ["ongoing", "진행 중"],
  ["upcoming", "오픈 예정"],
] as const;
const PAGE = 20;

function List({ items, today, favs, onFav }: { items: Item[]; today: string; favs: Set<string>; onFav: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [state, setState] = useState<(typeof STATES)[number][0]>("all");
  const [city, setCity] = useState("");
  const [shown, setShown] = useState(PAGE);

  const open = useMemo(() => items.filter((i) => statusOf(i, today) !== "ended"), [items, today]);
  const cities = useMemo(() => {
    const n = new Map<string, number>();
    for (const i of open) if (i.city) n.set(i.city, (n.get(i.city) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [open]);

  const pick = (opt: { q?: string; state?: string; city?: string }) =>
    open.filter(
      (i) =>
        matchQuery(i.text, opt.q ?? q) &&
        ((opt.state ?? state) === "all" || statusOf(i, today) === (opt.state ?? state)) &&
        (!(opt.city ?? city) || i.city === (opt.city ?? city)),
    );
  const found = sortPopups(pick({}), today);
  useEffect(() => {
    setShown(PAGE);
  }, [q, state, city]);

  return (
    <>
      <div className="filters">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="작품 · 캐릭터 · 지역으로 찾기"
          aria-label="팝업 검색"
          maxLength={40}
        />
        <div className="chips">
          {STATES.map(([k, label]) => (
            <button key={k} className={state === k ? "chip on" : "chip"} onClick={() => setState(k)}>
              {label}
            </button>
          ))}
        </div>
        <div className="chips">
          <button className={!city ? "chip on" : "chip"} onClick={() => setCity("")}>
            전국
          </button>
          {cities.map((c) => (
            <button key={c} className={city === c ? "chip on" : "chip"} onClick={() => setCity(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <p className="count">팝업 {found.length}곳</p>
      {found.length ? (
        <div className="rows">
          {found.slice(0, shown).map((it) => (
            <RowCard key={it.id} it={it} today={today} fav={favs.has(it.id)} onFav={onFav} />
          ))}
          {found.length > shown ? (
            <button className="btn ghost wide" onClick={() => setShown(shown + PAGE)}>
              +{found.length - shown}곳 더보기
            </button>
          ) : null}
        </div>
      ) : (
        <Empty title="이 조건엔 팝업이 없어요">
          <p>조건을 하나씩 풀어 보세요.</p>
          <div className="relax">
            {q ? (
              <button className="btn ghost" onClick={() => setQ("")}>
                검색어 지우기 ({pick({ q: "" }).length}곳)
              </button>
            ) : null}
            {state !== "all" ? (
              <button className="btn ghost" onClick={() => setState("all")}>
                진행 여부 풀기 ({pick({ state: "all" }).length}곳)
              </button>
            ) : null}
            {city ? (
              <button className="btn ghost" onClick={() => setCity("")}>
                지역 풀기 ({pick({ city: "" }).length}곳)
              </button>
            ) : null}
          </div>
        </Empty>
      )}
    </>
  );
}

// ---------- 상세 ----------
function Detail({ p, today, fav, onFav }: { p: Popup | null; today: string; fav: boolean; onFav: (id: string) => void }) {
  if (!p)
    return (
      <Empty title="팝업을 찾지 못했어요">
        <p>기간이 끝나 내려갔을 수 있어요.</p>
        <button className="btn" onClick={() => go("/list")}>
          다른 팝업 보기
        </button>
      </Empty>
    );
  const check = p.tags.includes("기간 확인 필요");
  const info = (label: string, list: string[]) =>
    list.length ? (
      <div className="info">
        <h4>{label}</h4>
        <ul>
          {list.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <div className="detail">
      <div className="gallery">
        {(p.images.length ? p.images : [""]).map((src, i) => (
          <Poster key={src || i} src={src} alt={i === 0 ? `${p.work} 포스터` : ""} />
        ))}
      </div>
      <div className="d-head">
        <div className="row-top">
          <Badge p={p} today={today} />
          <Area area={p.area} city={p.city} />
          {p.rating ? (
            <span className="star">
              ★ {p.rating.avg.toFixed(1)} ({p.rating.n})
            </span>
          ) : null}
        </div>
        <h1>{p.work}</h1>
        <p className="sub">{p.name}</p>
        {p.characters ? <p className="chars">{p.characters}</p> : null}
      </div>

      <div className="box">
        <h2>방문 전 확인</h2>
        <dl>
          <dt>일정</dt>
          <dd>
            {detailSpan(p)}
            {check ? <em> · 기간 확인 필요</em> : null}
          </dd>
          <dt>위치</dt>
          <dd>
            {p.address || "위치 확인 필요"}
            <button className="link" onClick={() => openOutside(mapLink(p))}>
              카카오맵에서 보기
            </button>
          </dd>
        </dl>
      </div>

      {p.perks.length || p.goods.length ? (
        <div className="box">
          <h2>혜택</h2>
          {info("특전", p.perks)}
          {info("굿즈", p.goods)}
        </div>
      ) : null}

      {p.tags.filter((t) => t !== "기간 확인 필요").length ? (
        <div className="tags">
          {p.tags
            .filter((t) => t !== "기간 확인 필요")
            .map((t) => (
              <span key={t} className="chip static">
                {t}
              </span>
            ))}
        </div>
      ) : null}

      {p.intro ? (
        <div className="box">
          <h2>팝업 소개</h2>
          <p className="intro">{p.intro}</p>
        </div>
      ) : null}

      <div className="box">
        <h2>참고 웹사이트</h2>
        {p.links.length ? (
          <ul className="links">
            {p.links.map((u) => (
              <li key={u}>
                <button onClick={() => openOutside(u)}>
                  <span>{hostOf(u)}</span>
                  <small>공식 공지에서 일정 · 예약을 한 번 더 확인하세요</small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">아직 등록된 웹사이트가 없어요.</p>
        )}
      </div>

      <div className="cta">
        <button className={fav ? "btn ghost wide" : "btn wide"} onClick={() => onFav(p.id)}>
          {fav ? "북마크 해제" : "북마크에 담기"}
        </button>
      </div>
    </div>
  );
}

// ---------- 물어보기 (web/lib/ask.ts 규칙 그대로, 기기 안에서만 돈다) ----------
type Msg = { me: true; text: string } | { me: false; text: string; hits: Item[]; guide: boolean; all: boolean };
// 위치 권한을 쓰지 않아서 '내 주변' 예시는 뺀다
const CHIPS = DEFAULT_CHIPS.filter((c) => !c.includes("내 주변"));

function Ask({ items, today, favs, onFav }: { items: Item[]; today: string; favs: Set<string>; onFav: (id: string) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);

  const send = (question: string) => {
    const q = question.trim().slice(0, MAX_QUESTION);
    if (!q) return;
    let reply: Msg;
    try {
      const r = answer(q, items, today, { loc: null });
      reply = { me: false, text: r.text, hits: r.hits, guide: r.guide, all: false };
    } catch {
      reply = { me: false, text: "답을 만들지 못했어요. 작품 이름이나 지역으로 다시 물어봐 주세요.", hits: [], guide: true, all: false };
    }
    setMsgs((m) => [...m, { me: true, text: q }, reply]);
    setText("");
  };
  useEffect(() => {
    if (msgs.length) end.current?.scrollIntoView({ block: "end" });
  }, [msgs]);

  return (
    <div className="ask">
      <div className="bubble bot">
        <img src={mascot} alt="" width={32} />
        <div>
          <p>작품 이름 · 장소 · 날짜로 물어보세요. 등록된 팝업 안에서만 찾아 드려요.</p>
          <div className="chips wrap">
            {CHIPS.map((c) => (
              <button key={c} className="chip" onClick={() => send(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>
      {msgs.map((m, i) =>
        m.me ? (
          <div key={i} className="bubble me">
            <p>{m.text}</p>
          </div>
        ) : (
          <div key={i} className="bubble bot">
            <img src={mascot} alt="" width={32} />
            <div>
              <p className="pre">{m.text}</p>
              {m.guide ? (
                <div className="chips wrap">
                  {GUIDE_EXAMPLES.map((c) => (
                    <button key={c} className="chip" onClick={() => send(c)}>
                      {c}
                    </button>
                  ))}
                </div>
              ) : null}
              {m.hits.length ? (
                <div className="rows tight">
                  {(m.all ? m.hits : m.hits.slice(0, CARD_MAX)).map((it) => (
                    <RowCard key={it.id} it={it} today={today} fav={favs.has(it.id)} onFav={onFav} />
                  ))}
                  {!m.all && m.hits.length > CARD_MAX ? (
                    <button
                      className="btn ghost wide"
                      onClick={() => setMsgs((ms) => ms.map((x, j) => (j === i && !x.me ? { ...x, all: true } : x)))}
                    >
                      +{m.hits.length - CARD_MAX}건 더보기
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ),
      )}
      <div ref={end} />
      <form
        className="askform"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_QUESTION}
          placeholder="예) 이번 주말 홍대 팝업"
          aria-label="질문"
          enterKeyHint="send"
        />
        <button className="btn" disabled={!text.trim()}>
          보내기
        </button>
      </form>
    </div>
  );
}

// ---------- 북마크 ----------
function Saved({ items, today, favs, onFav }: { items: Item[]; today: string; favs: Set<string>; onFav: (id: string) => void }) {
  const mine = sortPopups(
    items.filter((i) => favs.has(i.id)),
    today,
  );
  if (!mine.length)
    return (
      <Empty title="아직 북마크한 팝업이 없어요">
        <p>가고 싶은 팝업을 담아 두면 끝나는 날을 놓치지 않아요.</p>
        <button className="btn" onClick={() => go("/list")}>
          팝업 둘러보기
        </button>
      </Empty>
    );
  const note = (it: Item) => {
    const s = statusOf(it, today);
    if (s === "ongoing") return daysBetween(today, it.end) === 0 ? "오늘 종료" : `${daysBetween(today, it.end)}일 남음`;
    if (s === "upcoming") return `${daysBetween(today, it.start)}일 뒤 오픈`;
    return "";
  };
  return (
    <>
      <p className="count">북마크 {mine.length}곳 · 이 기기에만 저장돼요</p>
      <div className="rows">
        {mine.map((it) => (
          <RowCard key={it.id} it={it} today={today} fav onFav={onFav} note={note(it)} />
        ))}
      </div>
    </>
  );
}

// ---------- 앱 ----------
const TABS = [
  ["home", "홈", "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"],
  ["list", "리스트", "M4 6h16M4 12h16M4 18h16"],
  ["ask", "물어보기", "M4 5h16v11H9l-5 4z"],
  ["saved", "북마크", "M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"],
] as const;

export default function App() {
  const [route, setRoute] = useState<Route>(parseHash);
  const [popups, setPopups] = useState<Popup[]>(fromSnapshot);
  const [live, setLive] = useState(false);
  const [favIds, setFavIds] = useState<string[]>(loadFavs);
  const [toast, setToast] = useState("");
  const today = todayKST();

  useEffect(() => {
    const on = () => {
      setRoute(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    let alive = true;
    fetchLive().then((p) => {
      if (alive && p) {
        setPopups(p);
        setLive(true);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 1600);
    return () => clearTimeout(t);
  }, [toast]);

  const items = useMemo(() => popups.map(toItem), [popups]);
  const favs = useMemo(() => new Set(favIds), [favIds]);
  const onFav = useCallback((id: string) => {
    setFavIds((cur) => {
      const has = cur.includes(id);
      const next = has ? cur.filter((x) => x !== id) : [...cur, id];
      saveFavs(next);
      setToast(has ? "북마크를 해제했어요" : "북마크에 담았어요");
      return next;
    });
  }, []);

  const shared = { items, today, favs, onFav };
  return (
    <div className={`app ${route.tab}`}>
      <main>
        {route.tab === "home" ? <Home {...shared} /> : null}
        {route.tab === "list" ? <List {...shared} /> : null}
        {route.tab === "ask" ? <Ask {...shared} /> : null}
        {route.tab === "saved" ? <Saved {...shared} /> : null}
        {route.tab === "detail" ? (
          <Detail p={popups.find((p) => p.id === route.id) ?? null} today={today} fav={favs.has(route.id)} onFav={onFav} />
        ) : null}
        {route.tab === "home" || route.tab === "list" ? (
          <footer>{live ? "방금 받은 최신 정보예요" : `${snapshotDate} 기준 정보예요`} · 방문 전 공식 공지를 확인하세요</footer>
        ) : null}
      </main>
      {route.tab !== "detail" ? (
        <nav className="tabs" aria-label="메뉴">
          {TABS.map(([k, label, d]) => (
            <button key={k} className={route.tab === k ? "on" : ""} aria-current={route.tab === k ? "page" : undefined} onClick={() => go(k === "home" ? "/" : `/${k}`)}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d={d} />
              </svg>
              {label}
            </button>
          ))}
        </nav>
      ) : null}
      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
