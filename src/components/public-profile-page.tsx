"use client";
import { LanguageSwitch, useHouseLanguage } from "@/components/house-language";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AppCover } from "@/components/app-cover";
import { AppNotes } from "@/components/app-notes";
import { BrandLogo } from "@/components/brand-logo";
import {
  AlertIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  HomeIcon,
  ShareIcon,
} from "@/components/icons";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { demoApps, statusLabel, type DemoApp } from "@/lib/mock-data";
import { IS_TOSS_APP } from "@/lib/platform";
import type { RoomPick } from "@/types/app";
import { outboundHref, profileHref, publicProfileUrl } from "@/lib/routes";
import { copyText, openExternalUrl, shareMessage } from "@/lib/toss/bridge";
import type { PublicAppNote } from "@/types/app-note";
import { apiFetch } from "@/lib/api/client";

interface ProfileView {
  username: string;
  displayName: string;
  bio: string;
  photoURL: string | null;
}

type NotesByAppId = Record<string, PublicAppNote[]>;

const EMPTY_APP_NOTES: PublicAppNote[] = [];
const EMPTY_NOTES_BY_APP_ID: NotesByAppId = {};

const CHEERED_APPS_STORAGE_KEY = "baby-vibe:cheered-apps";

function readStoredCheeredApps() {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(CHEERED_APPS_STORAGE_KEY) ?? "[]",
    );
    return new Set(
      Array.isArray(value)
        ? value.filter((appId): appId is string => typeof appId === "string")
        : [],
    );
  } catch {
    return new Set<string>();
  }
}

function writeStoredCheeredApps(appIds: Set<string>) {
  try {
    window.localStorage.setItem(
      CHEERED_APPS_STORAGE_KEY,
      JSON.stringify([...appIds].slice(-1000)),
    );
  } catch {
    // Cookie-based state still works when browser storage is unavailable.
  }
}

function rememberCheeredApp(appId: string) {
  const appIds = readStoredCheeredApps();
  appIds.add(appId);
  writeStoredCheeredApps(appIds);
}

function PublicAppCard({
  app,
  owner,
  cheerCount,
  cheered,
  cheerPending,
  notes,
  viewerUsername,
  canWriteNotes,
  showNoteLogin,
  onCheer,
}: {
  app: DemoApp;
  owner: ProfileView;
  cheerCount: number;
  cheered: boolean;
  cheerPending: boolean;
  notes: PublicAppNote[];
  viewerUsername: string | null;
  canWriteNotes: boolean;
  showNoteLogin: boolean;
  onCheer: () => void;
}) {
  const { tr, t } = useHouseLanguage();
  const [shareNotice, setShareNotice] = useState("");
  async function recommend() {
    const url =
      publicProfileUrl(owner.username) + "#app-" + encodeURIComponent(app.id);
    const text =
      t(
        `${owner.displayName}님의 ${app.name}을 추천해요.`,
        `Try ${app.name} by ${owner.displayName}.`,
      ) +
      " " +
      app.description;
    if (await shareMessage({ text, url })) return;
    setShareNotice(
      (await copyText(text + "\n" + url))
        ? tr("추천 문구와 링크를 복사했어요.")
        : url,
    );
  }
  const [pinning, setPinning] = useState(false);
  async function pinApp() {
    setPinning(true);
    try {
      const result = await apiFetch(
        `/api/apps/${encodeURIComponent(app.id)}/pick`,
        { method: "PUT" },
      );
      setShareNotice(
        result.ok
          ? t(
              "내 공개 방의 이웃 픽에 소개했어요.",
              "Featured in your public room.",
            )
          : t("추천을 저장하지 못했어요.", "Could not save your pick."),
      );
    } catch {
      setShareNotice(
        t(
          "연결을 확인하고 다시 시도해 주세요.",
          "Check your connection and try again.",
        ),
      );
    } finally {
      setPinning(false);
    }
  }
  const statusTone = `status-${app.status}`;

  return (
    <article className="public-app-card" id={`app-${app.id}`}>
      <AppCover kind={app.cover} imageURL={app.imageURL} />
      <div className="public-app-body">
        <div className="public-app-topline">
          <div className="public-app-badges">
            {app.isFirst && (
              <span className="first-app-badge">{tr("나의 첫 앱")}</span>
            )}
          </div>
          <span className={`status-pill ${statusTone}`}>
            <i />
            {tr(statusLabel[app.status])}
          </span>
          {app.health === "unreachable" && (
            <span className="app-health-warning">
              <AlertIcon />
              {tr("지금은 열리지 않아요")}
            </span>
          )}
        </div>
        <h2>{app.name}</h2>
        <p>{app.description}</p>
        <div className="public-app-meta">
          <span>
            {app.clicks}
            {tr("번 열어봤어요")}
          </span>
          <span />
          <span>
            {cheerCount}
            {tr("명이 응원했어요")}
          </span>
        </div>
        <div className="public-app-actions">
          {app.url ? (
            <a
              className="button button-dark public-open-button"
              href={app.url?.startsWith("/") ? app.url : outboundHref(app.id)}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => {
                // `target="_blank"` does nothing inside the Toss webview, so
                // the bridge opens the tracking redirect in the system
                // browser — the click still gets counted on the way through.
                if (!IS_TOSS_APP || app.url?.startsWith("/")) return;
                event.preventDefault();
                void openExternalUrl(outboundHref(app.id));
              }}
            >
              {app.status === "paused" ? tr("그래도 구경하기") : tr("앱 열기")}
              <ArrowUpRightIcon />
            </a>
          ) : (
            <span className="building-note">
              {app.status === "paused"
                ? tr("지금은 잠시 쉬고 있어요")
                : tr("완성되면 다시 와주세요")}
            </span>
          )}
          <button
            className={`button cheer-button${cheered ? " is-cheered" : ""}`}
            type="button"
            onClick={onCheer}
            aria-pressed={cheered}
            disabled={cheerPending}
          >
            <span>{cheered ? "👏" : "♡"}</span>
            {cheerPending
              ? tr("저장 중…")
              : cheered
                ? tr("응원했어요")
                : tr("응원해요")}
          </button>
          <button className="button room-recommend" onClick={recommend}>
            <ShareIcon /> {tr("친구에게 추천")}
          </button>
        </div>
        {canWriteNotes && (
          <div className="pin-control">
            <button type="button" disabled={pinning} onClick={pinApp}>
              {t("내 방의 이웃 픽으로 선택", "Feature in my room")} ↗
            </button>
            <small>
              {t(
                "내 공개 방에 소개할 이웃 앱 한 개를 선택해요.",
                "Choose one neighbor’s app to feature in your public room.",
              )}
            </small>
          </div>
        )}
        {shareNotice && (
          <p className="recommend-status" role="status">
            {shareNotice}
          </p>
        )}
        <AppNotes
          appId={app.id}
          initialNotes={notes}
          viewerUsername={viewerUsername}
          canWrite={canWriteNotes}
          showLoginPrompt={showNoteLogin}
        />
      </div>
    </article>
  );
}

const demoProfile: ProfileView = {
  username: "etime",
  displayName: "E-time",
  bio: "생활과 호기심을 작은 앱으로 만들고 있어요.",
  photoURL: null,
};

export default function PublicProfilePage({
  profile = demoProfile,
  pick: initialPick = null,
  apps = demoApps,
  notesByAppId = EMPTY_NOTES_BY_APP_ID,
  notesEnabled = false,
  viewerUsername = null,
}: {
  profile?: ProfileView;
  pick?: RoomPick | null;
  apps?: DemoApp[];
  notesByAppId?: NotesByAppId;
  notesEnabled?: boolean;
  viewerUsername?: string | null;
}) {
  const { tr, t } = useHouseLanguage();
  const [activeId, setActiveId] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({
    first: 0,
    last: 0,
    scrollable: false,
    atStart: true,
    atEnd: true,
    progress: 0,
    thumb: 1,
  });
  const app = apps.find((item) => item.id === activeId);
  useEffect(() => {
    function sync() {
      setActiveId(
        apps.find(
          (item) => "#app-" + encodeURIComponent(item.id) === location.hash,
        )?.id ?? "",
      );
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [apps]);
  useEffect(() => {
    if (app && !dialog.current?.open) dialog.current?.showModal();
    else if (!app) dialog.current?.close();
  }, [app]);
  function closeCard() {
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
    setActiveId("");
  }
  useEffect(() => {
    const track = wall.current;
    if (!track) return;
    let frame = 0;
    function measure() {
      frame = 0;
      if (!track) return;
      const frames = [
        ...track.querySelectorAll<HTMLElement>(".wall-frame"),
      ];
      const max = track.scrollWidth - track.clientWidth;
      const box = track.getBoundingClientRect();
      let first = -1;
      let last = -1;
      frames.forEach((item, index) => {
        const rect = item.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        if (center >= box.left && center <= box.right) {
          if (first < 0) first = index;
          last = index;
        }
      });
      setView({
        first: Math.max(first, 0),
        last: Math.max(last, 0),
        scrollable: max > 1,
        atStart: track.scrollLeft <= 1,
        atEnd: track.scrollLeft >= max - 1,
        progress: max > 0 ? track.scrollLeft / max : 0,
        thumb: track.scrollWidth ? track.clientWidth / track.scrollWidth : 1,
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    // Vertical mouse wheels can't scroll sideways on their own, so turn the
    // wheel into horizontal movement until the wall runs out, then let the
    // page take over again.
    function onWheel(event: WheelEvent) {
      if (!track || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const max = track.scrollWidth - track.clientWidth;
      if (max <= 1) return;
      const delta =
        event.deltaMode === 1 ? event.deltaY * 32 : event.deltaY;
      if (
        (delta < 0 && track.scrollLeft <= 0) ||
        (delta > 0 && track.scrollLeft >= max - 1)
      )
        return;
      event.preventDefault();
      track.scrollLeft += delta;
    }
    // Mouse drag-to-scroll; touch already swipes natively.
    let drag: { x: number; left: number; moved: boolean } | null = null;
    let suppressClick = false;
    function onPointerDown(event: PointerEvent) {
      if (!track || event.pointerType !== "mouse" || event.button !== 0)
        return;
      drag = { x: event.clientX, left: track.scrollLeft, moved: false };
    }
    function onPointerMove(event: PointerEvent) {
      if (!track || !drag) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        track.setPointerCapture(event.pointerId);
        track.classList.add("is-dragging");
      }
      track.scrollLeft = drag.left - dx;
    }
    function onPointerUp() {
      if (!track || !drag) return;
      suppressClick = drag.moved;
      drag = null;
      track.classList.remove("is-dragging");
    }
    function onClickCapture(event: MouseEvent) {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }
    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(track);
    track.addEventListener("scroll", schedule, { passive: true });
    track.addEventListener("wheel", onWheel, { passive: false });
    track.addEventListener("pointerdown", onPointerDown);
    track.addEventListener("pointermove", onPointerMove);
    track.addEventListener("pointerup", onPointerUp);
    track.addEventListener("pointercancel", onPointerUp);
    track.addEventListener("click", onClickCapture, true);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      track.removeEventListener("scroll", schedule);
      track.removeEventListener("wheel", onWheel);
      track.removeEventListener("pointerdown", onPointerDown);
      track.removeEventListener("pointermove", onPointerMove);
      track.removeEventListener("pointerup", onPointerUp);
      track.removeEventListener("pointercancel", onPointerUp);
      track.removeEventListener("click", onClickCapture, true);
    };
  }, [apps]);
  function pan(direction: number) {
    const track = wall.current;
    if (!track) return;
    track.scrollBy({
      left: direction * track.clientWidth * 0.8,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const [cheeredApps, setCheeredApps] = useState<Record<string, boolean>>({});
  const [cheerCounts, setCheerCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(apps.map((app) => [app.id, app.cheers])),
  );
  const [pendingCheers, setPendingCheers] = useState<Record<string, boolean>>(
    {},
  );
  const cheerInteractions = useRef(new Set<string>());
  const [copied, setCopied] = useState(false);
  const [pick, setPick] = useState(initialPick);
  const [pickError, setPickError] = useState(false);
  async function removePick() {
    if (!pick) return;
    const result = await apiFetch(
      `/api/apps/${encodeURIComponent(pick.appId)}/pick`,
      { method: "DELETE" },
    ).catch(() => null);
    setPickError(!result?.ok);
    if (result?.ok) setPick(null);
  }
  const isOwnProfile = viewerUsername === profile.username;

  useEffect(() => {
    if (!apps.length) return;
    let cancelled = false;
    const storedCheeredApps = readStoredCheeredApps();

    // One request for the whole profile — this used to be one per app, so a
    // maker with twenty apps meant twenty round trips before anything settled.
    void (async () => {
      const response = await apiFetch(
        `/api/cheer?appIds=${apps.map((app) => encodeURIComponent(app.id)).join(",")}`,
        { cache: "no-store" },
      ).catch(() => null);
      const result = response?.ok
        ? ((await response.json().catch(() => null)) as {
            data?: Record<string, { cheered?: boolean; cheers?: number }>;
          } | null)
        : null;
      return apps.map(
        (app) => [app.id, result?.data?.[app.id] ?? null] as const,
      );
    })().then((states) => {
      if (cancelled) return;

      states.forEach(([appId, state]) => {
        if (state?.cheered) storedCheeredApps.add(appId);
      });
      writeStoredCheeredApps(storedCheeredApps);

      setCheeredApps((current) => {
        const next = { ...current };
        states.forEach(([appId, state]) => {
          if (!cheerInteractions.current.has(appId)) {
            next[appId] =
              Boolean(state?.cheered) || storedCheeredApps.has(appId);
          }
        });
        return next;
      });
      setCheerCounts((current) => {
        const next = { ...current };
        states.forEach(([appId, state]) => {
          const cheers = state?.cheers;
          if (
            !cheerInteractions.current.has(appId) &&
            typeof cheers === "number" &&
            Number.isFinite(cheers)
          ) {
            next[appId] = Math.max(0, cheers);
          }
        });
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [apps]);

  async function toggleCheer(appId: string) {
    if (cheeredApps[appId] || pendingCheers[appId]) return;
    const app = apps.find((candidate) => candidate.id === appId);
    if (!app) return;
    cheerInteractions.current.add(appId);

    const previousCount = cheerCounts[appId] ?? app.cheers;
    setCheeredApps((current) => ({ ...current, [appId]: true }));
    setCheerCounts((current) => ({
      ...current,
      [appId]: previousCount + 1,
    }));
    setPendingCheers((current) => ({ ...current, [appId]: true }));

    try {
      const response = await apiFetch(
        `/api/cheer/${encodeURIComponent(appId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        },
      ).catch(() => null);
      const result = response?.ok
        ? ((await response.json().catch(() => null)) as {
            data?: { cheered?: boolean; cheers?: number };
          } | null)
        : null;
      const persistedCount = result?.data?.cheers;

      if (
        result?.data?.cheered !== true ||
        typeof persistedCount !== "number" ||
        !Number.isFinite(persistedCount)
      ) {
        setCheeredApps((current) => ({ ...current, [appId]: false }));
        setCheerCounts((current) => ({ ...current, [appId]: previousCount }));
        return;
      }
      setCheeredApps((current) => ({ ...current, [appId]: true }));
      rememberCheeredApp(appId);

      setCheerCounts((current) => ({
        ...current,
        [appId]: Math.max(0, persistedCount),
      }));
    } finally {
      setPendingCheers((current) => ({ ...current, [appId]: false }));
    }
  }

  async function shareProfile() {
    // Always share the canonical web URL: inside Toss `location.href` is the
    // bundle's own `/u?u=…` address, which means nothing outside the app.
    const url = publicProfileUrl(profile.username);
    const shared = await shareMessage({
      text: t(
        `${profile.displayName}님이 만든 앱들을 한곳에 모아봤어요.`,
        `Explore apps by ${profile.displayName}.`,
      ),
      url,
    });
    if (shared) return;

    await copyText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="public-page-shell">
      <header className="public-topbar">
        <BrandLogo compact />
        <div className="public-topbar-actions">
          <LanguageSwitch />
          <Link className="house-back" href="/people">
            <HomeIcon /> {tr("이웃의 방")}
          </Link>
          <button
            className="button public-share-button"
            type="button"
            onClick={shareProfile}
          >
            <ShareIcon />
            {tr("공유하기")}
          </button>
        </div>
      </header>

      <main className="public-profile-main">
        <section
          className="room-interior"
          aria-label={t("작업실 내부", "Inside the studio")}
        >
          <header className="room-plaque">
            <small>MAKER STUDIO · @{profile.username}</small>
            <h1>
              {profile.displayName}
              {tr("님의 방")}
            </h1>
            <p>{profile.bio}</p>
          </header>
          <div
            className={
              "wall-track" +
              (view.scrollable ? " is-scrollable" : "") +
              (view.atStart ? "" : " fade-start") +
              (view.atEnd ? "" : " fade-end")
            }
            ref={wall}
          >
            {apps.map((item, index) => (
              <button
                className="wall-frame"
                draggable={false}
                key={item.id}
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  dialog.current?.style.setProperty(
                    "--from-x",
                    box.left + box.width / 2 - innerWidth / 2 + "px",
                  );
                  dialog.current?.style.setProperty(
                    "--from-y",
                    box.top + box.height / 2 - innerHeight / 2 + "px",
                  );
                  history.replaceState(
                    history.state,
                    "",
                    "#app-" + encodeURIComponent(item.id),
                  );
                  setActiveId(item.id);
                }}
                aria-haspopup="dialog"
              >
                <span
                  className="frame-print"
                  style={
                    item.imageURL
                      ? {
                          backgroundImage: `url(${JSON.stringify(item.imageURL)})`,
                        }
                      : undefined
                  }
                >
                  {!item.imageURL && <b>{item.name.slice(0, 1)}</b>}
                </span>
                <span className="frame-label">
                  <small>APP {String(index + 1).padStart(2, "0")}</small>
                  <strong>{item.name}</strong>
                </span>
              </button>
            ))}
            {!apps.length && (
              <p className="empty-wall">{tr("공개를 준비하고 있어요.")}</p>
            )}
          </div>
          {apps.length > 0 && (
            <div className="wall-controls">
              {view.scrollable && (
                <button
                  aria-label={t("왼쪽으로 둘러보기", "Look left")}
                  onClick={() => pan(-1)}
                  disabled={view.atStart}
                >
                  ←
                </button>
              )}
              <div className="wall-status" aria-live="polite">
                <span>
                  {view.scrollable
                    ? t(
                        `앱 ${apps.length}개 중 ${view.first + 1}–${view.last + 1}`,
                        `${view.first + 1}–${view.last + 1} of ${apps.length} apps`,
                      )
                    : t(
                        `앱 ${apps.length}개 · 액자를 눌러 살펴보기`,
                        `${apps.length} ${apps.length === 1 ? "app" : "apps"} · select a frame`,
                      )}
                </span>
                {view.scrollable && (
                  <i
                    className="wall-progress"
                    aria-hidden="true"
                    style={
                      {
                        "--thumb": view.thumb,
                        "--progress": view.progress,
                      } as CSSProperties
                    }
                  />
                )}
              </div>
              {view.scrollable && (
                <button
                  aria-label={t("오른쪽으로 둘러보기", "Look right")}
                  onClick={() => pan(1)}
                  disabled={view.atEnd}
                >
                  →
                </button>
              )}
            </div>
          )}
        </section>
        <dialog
          className="exhibit-dialog"
          ref={dialog}
          aria-label={app?.name}
          onCancel={(event) => {
            event.preventDefault();
            closeCard();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCard();
          }}
        >
          {app && (
            <div>
              <button
                className="exhibit-close"
                onClick={closeCard}
                aria-label={tr("닫기")}
              >
                ×
              </button>
              <PublicAppCard
                key={app.id}
                app={app}
                owner={profile}
                cheerCount={cheerCounts[app.id] ?? app.cheers}
                cheered={Boolean(cheeredApps[app.id])}
                cheerPending={Boolean(pendingCheers[app.id])}
                notes={notesByAppId[app.id] ?? EMPTY_APP_NOTES}
                viewerUsername={viewerUsername}
                canWriteNotes={
                  notesEnabled && Boolean(viewerUsername) && !isOwnProfile
                }
                showNoteLogin={notesEnabled && !viewerUsername}
                onCheer={() => toggleCheer(app.id)}
              />
            </div>
          )}
        </dialog>
        {pick && (
          <section className="room-pick">
            <div>
              <small>NEIGHBOR PICK</small>
              <h2>{t("이 방에서 추천하는 앱", "This room recommends")}</h2>
              <Link
                href={
                  profileHref(pick.username) +
                  "#app-" +
                  encodeURIComponent(pick.appId)
                }
              >
                {pick.name} · {pick.displayName} ↗
              </Link>
            </div>
            {isOwnProfile && (
              <button type="button" onClick={removePick}>
                {t("추천 내리기", "Remove pick")}
              </button>
            )}
            {pickError && (
              <p role="alert">
                {t("다시 시도해 주세요.", "Please try again.")}
              </p>
            )}
          </section>
        )}
        <section className="profile-maker-cta">
          <span className="maker-cta-icon">✦</span>
          <div>
            <strong>{tr("이 페이지, 마음에 드셨나요?")}</strong>
            <p>{tr("당신이 만든 앱들도 한곳에 모아보세요.")}</p>
          </div>
          <Link
            className="button button-dark"
            href={IS_TOSS_APP ? "/start" : "/login"}
          >
            {tr("내 페이지 만들기")}
            <ArrowRightIcon />
          </Link>
        </section>
      </main>

      <footer className="public-footer">
        <BrandLogo compact />
        <p>{tr("바이브 코딩으로 만든 앱들을 모아둔 페이지입니다.")}</p>
      </footer>

      <MobileBottomNav
        active={isOwnProfile ? "profile" : "people"}
        username={viewerUsername}
      />

      <div className={`copy-toast${copied ? " is-visible" : ""}`} role="status">
        <span>
          <CheckIcon />
        </span>
        {tr("페이지 링크를 복사했어요")}
        <CopyIcon />
      </div>
    </div>
  );
}
