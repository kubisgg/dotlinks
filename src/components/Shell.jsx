import { useState, useEffect, useCallback } from "react";
import { MdFavorite, MdRefresh, MdStar } from "react-icons/md";
import { detectClient } from "../lib/client.js";
import { starParts, timeAgo } from "../lib/film.js";
import { uptimeDays } from "../lib/uptime.js";

// Dimming with opacity also fades the ::selection highlight, so dimmed text
// gets a pre-mixed color instead.
const fade = (pct, base = "var(--text)") =>
  `color-mix(in oklab, ${base} ${pct}%, var(--bg-window))`;

export const PROFILE = {
  user: "kubis",
  host: "web",
  bio: "[ bio missing ]",
};

const K_ASCII = [
  "██╗  ██╗",
  "██║ ██╔╝",
  "█████╔╝ ",
  "██╔═██╗ ",
  "██║  ██╗",
  "╚═╝  ╚═╝",
];

function useTypewriter(text, speed = 28, start = true) {
  const [out, setOut] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!start) return;
    setOut("");
    setDone(false);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setOut(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(id);
        setDone(true);
      }
    }, speed);
    return () => clearInterval(id);
  }, [text, speed, start]);
  return [out, done];
}

const Prompt = ({ children, dim }) => (
  <span style={{ opacity: dim ? 0.7 : 1 }}>
    <span style={{ color: "var(--accent)" }}>➜</span>{" "}
    <span style={{ color: "var(--text-dim)", fontWeight: 600 }}>~/{PROFILE.user}</span>{" "}
    {children}
  </span>
);

const Cursor = ({ steady }) => (
  <span
    className={steady ? "" : "blink"}
    style={{
      display: "inline-block",
      width: "0.55em",
      height: "1em",
      background: "currentColor",
      verticalAlign: "-0.15em",
      marginLeft: 2,
    }}
  />
);

const InfoRow = ({ k, v }) => (
  <>
    <span
      style={{ color: "var(--accent)", fontWeight: 700, whiteSpace: "nowrap" }}
    >
      {k}
    </span>
    <span
      style={{
        color: fade(95),
        minWidth: 0,
        wordBreak: "break-word",
      }}
    >
      {v}
    </span>
  </>
);

function AsciiPortrait() {
  return (
    <pre
      className="neofetch-art"
      style={{
        fontSize: 12,
        lineHeight: 1.05,
        color: "var(--accent)",
        fontFamily: "inherit",
        whiteSpace: "pre",
        textShadow:
          "0 0 8px color-mix(in oklab, var(--accent) 40%, transparent)",
      }}
    >
      {K_ASCII.join("\n")}
    </pre>
  );
}

function PaletteRow() {
  const ramp = Array.from({ length: 8 }).map((_, i) => {
    const t = (i + 1) * 12;
    return `color-mix(in oklab, var(--accent) ${t}%, var(--bg-window))`;
  });
  return (
    <div
      style={{
        display: "flex",
        height: 10,
        border: "1px solid var(--border)",
        borderRadius: 2,
        overflow: "hidden",
      }}
    >
      {ramp.map((c, i) => (
        <div key={i} style={{ flex: 1, background: c }} />
      ))}
    </div>
  );
}

function LinkRow({ link, selected, onSelect, onOpen, index }) {
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener"
      data-directory-link
      onClick={() => onOpen(index)}
      onMouseEnter={() => onSelect(index)}
      onFocus={() => onSelect(index)}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
        padding: "4px 8px",
        textDecoration: "none",
        color: "inherit",
        background: selected
          ? "color-mix(in oklab, var(--accent) 18%, transparent)"
          : "transparent",
        borderLeft: `2px solid ${selected ? "var(--accent)" : "transparent"}`,
        outline: "none",
        cursor: "pointer",
        fontFamily: "inherit",
        transition: "background 80ms",
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span
          style={{
            color: "var(--accent)",
            fontWeight: 700,
            width: 14,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {selected ? (
            "▶"
          ) : link.iconSvg ? (
            <span
              style={{ display: "inline-flex", fontSize: 13 }}
              dangerouslySetInnerHTML={{ __html: link.iconSvg }}
            />
          ) : (
            "·"
          )}
        </span>
        <span>{link.label}</span>
      </span>
      <span style={{ color: fade(55), fontSize: "0.85em" }}>
        {link.handle}
      </span>
    </a>
  );
}

function Stage({ scenes, onDone, skip }) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);

  const currentScene = scenes[step];
  const isType = currentScene && currentScene.kind === "type";
  const [typed, typedDone] = useTypewriter(
    isType && !skip ? currentScene.text : "",
    currentScene && currentScene.speed ? currentScene.speed : 24,
    isType && !skip,
  );

  useEffect(() => {
    if (!currentScene) return;
    if (skip) {
      setStep(scenes.length);
      setDone(true);
      onDone && onDone();
      return;
    }
    if (currentScene.kind === "type" && typedDone && currentScene.ready !== false) {
      const id = setTimeout(
        () => setStep((s) => s + 1),
        currentScene.after || 120,
      );
      return () => clearTimeout(id);
    }
    if (currentScene.kind === "output") {
      const id = setTimeout(
        () => setStep((s) => s + 1),
        currentScene.after || 220,
      );
      return () => clearTimeout(id);
    }
  }, [step, typedDone, skip, currentScene?.ready]);

  useEffect(() => {
    if (step >= scenes.length && !done) {
      setDone(true);
      onDone && onDone();
    }
  }, [step]);

  return (
    <div>
      {scenes.slice(0, step).map((sc, i) => (
        <div key={i}>
          {sc.kind === "type" ? <PromptLine text={sc.text} /> : sc.node}
        </div>
      ))}
      {currentScene && currentScene.kind === "type" && !done && (
        <PromptLine text={skip ? currentScene.text : typed} cursor />
      )}
    </div>
  );
}

const PromptLine = ({ text, cursor }) => (
  <div style={{ padding: "2px 0" }}>
    <Prompt>
      {text}
      {cursor && <Cursor />}
    </Prompt>
  </div>
);

// JetBrains Mono has no star, heart or rewatch glyphs and the OS fallback fonts
// differ, so these are icons sized to the cap height and lowered by their
// viewBox padding to sit on the text baseline.
const GLYPH = { size: "0.92em", style: { verticalAlign: "-0.115em" } };
const ROUND_GLYPH = { size: "1.1em", style: { verticalAlign: "-0.183em" } };

const starIcons = (n) =>
  Array.from({ length: n }, (_, i) => <MdStar key={i} {...GLYPH} />);

function Stars({ rating }) {
  const { full, half, empty } = starParts(rating);
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} style={{ letterSpacing: 1 }}>
      <span style={{ color: "var(--accent)" }}>
        {starIcons(full)}
        {half && "½"}
      </span>
      <span style={{ color: fade(45, "var(--text-dim)") }}>
        {starIcons(empty)}
      </span>
    </span>
  );
}

function FilmValue({ film }) {
  return (
    <>
      <a
        href={film.url}
        target="_blank"
        rel="noopener"
        className="inline-link"
      >
        {film.title}
        {film.year && (
          <span style={{ color: "var(--text-dim)" }}> ({film.year})</span>
        )}
        <span aria-hidden="true" style={{ color: "var(--text-dim)" }}>
          {" "}
          ↗
        </span>
      </a>
      <div>
        {[
          film.rating != null && <Stars key="r" rating={film.rating} />,
          film.liked && (
            <span key="l" role="img" aria-label="liked" style={{ color: "var(--accent)" }}>
              <MdFavorite {...GLYPH} />
            </span>
          ),
          film.rewatch && (
            <span
              key="w"
              role="img"
              aria-label="rewatch"
              title="rewatch"
              style={{ color: "var(--text-dim)" }}
            >
              <MdRefresh {...ROUND_GLYPH} />
            </span>
          ),
        ]
          .filter(Boolean)
          .flatMap((el, i) => (i ? [" ", el] : [el]))}
        {film.watched && (
          <span style={{ color: "var(--text-dim)" }}>
            {film.rating != null || film.liked || film.rewatch ? " · " : ""}
            {timeAgo(film.watched, film.logged)}
          </span>
        )}
      </div>
    </>
  );
}

function NeofetchOutput({ bio, film }) {
  // Mounts only on the client after the typing animation, so this reads the
  // visitor's clock and never runs at build time.
  const days = uptimeDays();
  return (
    <div className="neofetch">
      <AsciiPortrait />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ marginBottom: 4 }}>
          <span style={{ color: "var(--accent)", fontWeight: 700 }}>
            {PROFILE.user}
          </span>
          <span style={{ color: fade(70) }}>@</span>
          <span style={{ color: "var(--text-dim)", fontWeight: 600 }}>
            {PROFILE.host}
          </span>
        </div>
        <div
          style={{
            borderBottom: "1px solid var(--border)",
            marginBottom: 6,
            opacity: 0.6,
          }}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "max-content minmax(0, 1fr)",
            columnGap: 10,
            rowGap: 4,
          }}
        >
          <InfoRow k="OS" v="kubisOS · rolling" />
          <InfoRow k="Uptime" v={`${days} days`} />
          <InfoRow k="Shell" v="kbsh v1.0.0" />
          <InfoRow k="Bio" v={bio ?? PROFILE.bio} />
          {film && <InfoRow k="Last seen" v={<FilmValue film={film} />} />}
        </div>
        <div style={{ marginTop: 10 }}>
          <PaletteRow />
        </div>
      </div>
    </div>
  );
}

function LinksOutput({ links, selected, setSelected }) {
  const open = useCallback((i) => setSelected(i), [setSelected]);
  if (!links) {
    return (
      <div style={{ padding: "4px 8px", color: fade(50) }}>
        fetching links<span className="blink">_</span>
      </div>
    );
  }
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        padding: "4px 0 6px",
      }}
    >
      {links.map((l, i) => (
        <LinkRow
          key={l.id}
          link={l}
          index={i}
          selected={selected === i}
          onSelect={setSelected}
          onOpen={open}
        />
      ))}
    </div>
  );
}

function WindowChrome({ children, title }) {
  return (
    <div
      style={{
        width: "100%",
        maxWidth: "var(--window-max)",
        background: "var(--bg-window)",
        color: "var(--text)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        boxShadow: "var(--window-shadow)",
        overflow: "hidden",
        fontFamily: "var(--mono)",
        fontSize: 13.5,
        lineHeight: 1.55,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "8px 12px",
          background: "color-mix(in oklab, var(--bg-window) 88%, var(--text))",
          borderBottom: "1px solid var(--border)",
          fontSize: 12,
        }}
      >
        {["#ff5f57", "#febc2e", "#28c840"].map((c, i) => (
          <span
            key={i}
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: c,
              opacity: 0.85,
              boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,0.2)",
            }}
          />
        ))}
        <span
          style={{
            flex: 1,
            textAlign: "center",
            color: fade(60),
            fontFamily: "var(--mono)",
            letterSpacing: 0.3,
          }}
        >
          {title}
        </span>
        <span style={{ width: 33 }} />
      </div>
      <div style={{ padding: "18px 22px 22px", position: "relative" }}>
        {children}
      </div>
    </div>
  );
}

const FILM_WAIT_MS = 1500;

export default function App({ links, bio }) {
  const [selected, setSelected] = useState(0);
  const [skipIntro, setSkipIntro] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [film, setFilm] = useState(null);
  const [filmSettled, setFilmSettled] = useState(false);
  const [client, setClient] = useState("on web");

  useEffect(() => {
    const detected = detectClient(navigator.userAgent, navigator.maxTouchPoints);
    if (detected) setClient(detected);
  }, []);

  // neofetch holds its output until the film arrives, like a command still
  // running. A film that misses the deadline is dropped so it can't push the
  // page down; the request still warms the CDN cache for the next visit.
  // index.astro starts the request before hydration and skips it when
  // Letterboxd isn't configured.
  useEffect(() => {
    if (!window.filmRequest) {
      setFilmSettled(true);
      return;
    }
    let settled = false;
    const settle = (value) => {
      if (settled) return;
      settled = true;
      if (value) setFilm(value);
      setFilmSettled(true);
    };
    const timer = setTimeout(settle, FILM_WAIT_MS);
    window.filmRequest.then(settle);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!introDone || !links) return;
    const onKey = (e) => {
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        setSelected((s) => (s + 1) % links.length);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        setSelected((s) => (s - 1 + links.length) % links.length);
      } else if (e.key === "Enter") {
        // Other focused links (film title, footer) open themselves. Directory
        // rows don't: j/k can move the selection away from the focused row.
        const link = e.target.closest?.("a");
        if (link && !link.hasAttribute("data-directory-link")) return;
        e.preventDefault();
        window.open(links[selected].href, "_blank", "noopener");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [introDone, selected, links]);

  const scenes = [
    { kind: "type", text: "neofetch", speed: 28, after: 80, ready: filmSettled },
    { kind: "output", node: <NeofetchOutput bio={bio} film={film} />, after: 280 },
    { kind: "type", text: "ls links/", speed: 26, after: 60 },
    {
      kind: "output",
      node: (
        <LinksOutput
          links={links}
          selected={selected}
          setSelected={setSelected}
        />
      ),
      after: 0,
    },
  ];

  return (
    <div
      onClick={() => {
        if (!introDone) setSkipIntro(true);
      }}
      style={{
        minHeight: "100dvh",
        width: "100%",
        display: "grid",
        placeItems: "center",
        padding: "24px 16px",
        background: "var(--page-bg)",
      }}
    >
      <WindowChrome title={`${PROFILE.user}@${PROFILE.host} - zsh`}>
        <div
          className="last-login"
          style={{ color: fade(50), fontSize: 11, marginBottom: 10 }}
        >
          <span>Last login: just now {client}</span>
          <span className="last-login-sep"> · </span>
          <span>
            type <span style={{ color: fade(50, "var(--accent)") }}>help</span>{" "}
            for hints
          </span>
        </div>

        <Stage
          scenes={scenes}
          skip={skipIntro}
          onDone={() => setIntroDone(true)}
        />

        {introDone && (
          <div style={{ padding: "4px 0" }}>
            <Prompt>
              <span style={{ color: fade(70) }}>open </span>
              <span style={{ color: "var(--accent)" }}>
                {links ? links[selected]?.label : "…"}
              </span>
              <Cursor />
            </Prompt>
          </div>
        )}

        <div
          style={{
            marginTop: 14,
            paddingTop: 10,
            borderTop: "1px dashed var(--border)",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 10.5,
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <span style={{ color: fade(55) }}>↑↓ select · ⏎ open</span>
          <span>
            <a
              href="https://github.com/kubisgg/dotlinks"
              target="_blank"
              rel="noopener"
              className="inline-link"
            >
              <span style={{ verticalAlign: "-0.08em" }}>&copy;</span> {PROFILE.user}
            </a>
            <span style={{ color: fade(55) }}>{" · v1.0.0"}</span>
          </span>
        </div>
      </WindowChrome>
    </div>
  );
}
