"use client";
import { LanguageSwitch, useHouseLanguage } from "@/components/house-language";

import HouseModel from "./house-model";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useState } from "react";
import { AppCover } from "@/components/app-cover";
import { BrandLogo } from "@/components/brand-logo";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  HomeIcon,
  SparkleIcon,
  UsersIcon,
} from "@/components/icons";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { apiFetch } from "@/lib/api/client";
import { outboundHref, profileHref } from "@/lib/routes";
import { statusLabel } from "@/lib/mock-data";
import type { RecentPublicApp } from "@/types/app";
import type { PublicUserProfile } from "@/types/user";

function relativeDay(iso: string, language: string) {
  const days = Math.floor(
    (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24),
  );
  if (language === "en")
    return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
      -days,
      "day",
    );
  if (days <= 0) return "오늘";
  if (days === 1) return "어제";
  if (days < 7) return `${days}일 전`;
  if (days < 30) return `${Math.floor(days / 7)}주 전`;
  return `${Math.floor(days / 30)}개월 전`;
}

function RecentAppCard({ app }: { app: RecentPublicApp }) {
  const { tr, language } = useHouseLanguage();

  return (
    <article className="recent-app-card">
      <Link
        className="recent-app-owner"
        href={profileHref(app.ownerUsername)}
        prefetch={false}
      >
        <span
          className="recent-app-avatar"
          style={
            app.ownerPhotoURL
              ? {
                  backgroundImage: `url("${app.ownerPhotoURL.replace(/["\\]/g, "")}")`,
                  backgroundPosition: "center",
                  backgroundSize: "cover",
                  color: "transparent",
                }
              : undefined
          }
        >
          {app.ownerDisplayName.charAt(0).toUpperCase()}
        </span>
        <span>
          <strong>{app.ownerDisplayName}</strong>
          <small>{relativeDay(app.createdAt, language)}</small>
        </span>
      </Link>

      <div className="recent-app-body">
        <AppCover kind="alien" compact imageURL={app.imageURL} />
        <div>
          <span className={`status-pill status-${app.status}`}>
            <i />
            {tr(statusLabel[app.status])}
          </span>
          <h3>{app.name}</h3>
          <p>{app.description}</p>
        </div>
      </div>

      {app.url && (
        <a
          className="button button-quiet recent-app-open"
          href={outboundHref(app.id)}
          target="_blank"
          rel="noreferrer"
        >
          {tr("앱 열기")}
          <ArrowUpRightIcon />
        </a>
      )}
    </article>
  );
}

export default function PeoplePage({
  people,
  recentApps = [],
  nextCursor = null,
  viewerUsername,
}: {
  people: PublicUserProfile[];
  recentApps?: RecentPublicApp[];
  nextCursor?: string | null;
  viewerUsername?: string | null;
}) {
  const { tr, t } = useHouseLanguage();
  const [loadedPeople, setLoadedPeople] = useState(people);
  const [wing, setWing] = useState(0);
  const [cursor, setCursor] = useState(nextCursor);
  const [loadingMore, setLoadingMore] = useState(false);

  const otherPeople = loadedPeople.filter(
    (person) => person.username !== viewerUsername,
  );

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await apiFetch(
        `/api/people?cursor=${encodeURIComponent(cursor)}`,
        { cache: "no-store" },
      ).catch(() => null);
      const result = response?.ok
        ? ((await response.json().catch(() => null)) as {
            data?: { people?: PublicUserProfile[]; nextCursor?: string | null };
          } | null)
        : null;
      if (!result?.data?.people) return;

      setLoadedPeople((current) => [...current, ...result.data!.people!]);
      setCursor(result.data.nextCursor ?? null);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="people-shell">
      <header className="people-topbar">
        <BrandLogo compact />
        <LanguageSwitch />
        <Link href="/home">
          <HomeIcon />
          {tr("내 홈")}
        </Link>
      </header>

      <main className="people-main">
        <section className="neighbor-house">
          <div>
            <small>ROOM DIRECTORY</small>
            <h1>
              {tr("이웃의 방을")}
              <br />
              {tr("방문해 보세요.")}
            </h1>
            <p>
              {t(
                "방을 선택해 이웃의 작업실로 들어가세요.",
                "Select a room to enter a neighbor’s studio.",
              )}
            </p>
            {otherPeople.length > 9 && (
              <div className="house-pager">
                <button disabled={!wing} onClick={() => setWing(wing - 1)}>
                  ←
                </button>{" "}
                {wing + 1} / {Math.ceil(otherPeople.length / 9)}{" "}
                <button
                  disabled={(wing + 1) * 9 >= otherPeople.length}
                  onClick={() => setWing(wing + 1)}
                >
                  →
                </button>
              </div>
            )}
          </div>
          <HouseModel people={otherPeople.slice(wing * 9, wing * 9 + 9)} />
        </section>
        <section className="people-section" aria-labelledby="people-list-title">
          <div className="people-section-heading">
            <div>
              <h2 id="people-list-title">{tr("입주한 이웃")}</h2>
              <p>{tr("프로필을 누르면 공개한 앱 목록으로 이동해요.")}</p>
            </div>
            <span>
              {otherPeople.length}
              {tr("명")}
            </span>
          </div>

          {otherPeople.length > 0 ? (
            <div className="people-grid">
              {otherPeople.map((person, index) => (
                <Link
                  className="person-card"
                  onClick={(event) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey
                    )
                      return;
                    flushSync(() => setWing(Math.floor(index / 9)));
                    const room = document.querySelector<HTMLAnchorElement>(
                      `.neighbor-house [data-resident="${CSS.escape(person.username)}"]`,
                    );
                    if (room) {
                      event.preventDefault();
                      room.scrollIntoView({
                        block: "center",
                        behavior: "instant",
                      });
                      room.click();
                    }
                  }}
                  href={profileHref(person.username)}
                  prefetch={false}
                  key={person.username}
                >
                  <span
                    className={`room-photo photo-${index % 3}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`person-avatar person-avatar-${(index % 4) + 1}`}
                    style={
                      person.photoURL
                        ? {
                            backgroundImage: `url("${person.photoURL.replace(/["\\]/g, "")}")`,
                            backgroundPosition: "center",
                            backgroundSize: "cover",
                            color: "transparent",
                          }
                        : undefined
                    }
                  >
                    {person.displayName.charAt(0).toUpperCase()}
                  </span>
                  <span className="person-card-copy">
                    <small>@{person.username}</small>
                    <strong>{person.displayName}</strong>
                    <p>
                      {person.bio ||
                        tr("작은 아이디어를 앱으로 만들고 있어요.")}
                    </p>
                  </span>
                  <span className="person-card-action">
                    {tr("방 방문하기")}
                    <ArrowRightIcon />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="people-empty">
              <span>
                <UsersIcon />
              </span>
              <h2>{tr("곧 새로운 이웃을 만날 수 있어요.")}</h2>
              <p>{tr("다른 사용자가 앱을 공개하면 이곳에 표시됩니다.")}</p>
            </div>
          )}

          {cursor && (
            <button
              className="button button-quiet people-load-more"
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
            >
              {loadingMore ? tr("불러오는 중…") : tr("더 보기")}
            </button>
          )}
        </section>

        {recentApps.length > 0 && (
          <section
            className="people-section"
            aria-labelledby="recent-apps-title"
          >
            <div className="people-section-heading">
              <div>
                <h2 id="recent-apps-title">
                  <SparkleIcon />
                  {tr("방금 올라온 앱")}
                </h2>
                <p>{tr("가장 최근에 공개된 앱들이에요.")}</p>
              </div>
            </div>
            <div className="recent-app-rail">
              {recentApps.map((app) => (
                <RecentAppCard app={app} key={app.id} />
              ))}
            </div>
          </section>
        )}
      </main>

      <MobileBottomNav active="people" username={viewerUsername} />
    </div>
  );
}
