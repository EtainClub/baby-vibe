"use client";

import Link from "next/link";
import HouseModel from "./house-model";
import { useEffect, useState } from "react";
import { BrandLogo } from "./brand-logo";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  KeyIcon,
  UsersIcon,
  HeartIcon,
} from "./icons";
import { LanguageSwitch, useHouseLanguage } from "./house-language";
import { apiFetch } from "@/lib/api/client";
import { IS_TOSS_APP } from "@/lib/platform";
import { profileHref } from "@/lib/routes";
import type { RecentPublicApp } from "@/types/app";
import type { PublicUserProfile } from "@/types/user";

export default function LandingPage({
  signedIn = false,
}: {
  signedIn?: boolean;
}) {
  const start = signedIn ? "/home" : IS_TOSS_APP ? "/start" : "/login";
  const { t } = useHouseLanguage();
  const [people, setPeople] = useState<PublicUserProfile[]>([]);
  useEffect(() => {
    let active = true;
    apiFetch("/api/people")
      .then(async (response) => {
        if (response.ok && active) {
          const { data } = (await response.json()) as {
            data: {
              people: PublicUserProfile[];
              recentApps: RecentPublicApp[];
            };
          };
          const hosts = data.recentApps.map((app) => ({
            username: app.ownerUsername,
            displayName: app.ownerDisplayName,
            bio: "",
            photoURL: app.ownerPhotoURL,
          }));
          const rooms = new Map(
            [...hosts, ...data.people].map((person) => [
              person.username,
              person,
            ]),
          );
          if (active) setPeople([...rooms.values()].slice(0, 9));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const guide = [
    {
      code: "CHECK IN",
      icon: KeyIcon,
      title: t("내 방 열기", "Open your room"),
      body: t(
        "이름과 앱 주소로 나만의 방을 열어요.",
        "Give your room a name and add your app link.",
      ),
      href: start,
    },
    {
      code: "VISIT",
      icon: UsersIcon,
      title: t("이웃 만나기", "Meet a neighbor"),
      body: t(
        "방을 방문하고 이웃의 첫 앱을 써보세요.",
        "Visit a room and try a neighbor’s first app.",
      ),
      href: "/people",
    },
    {
      code: "PASS IT ON",
      icon: HeartIcon,
      title: t("응원 이어가기", "Pass it on"),
      body: t(
        "마음에 든 앱을 친구에게 소개해요.",
        "Give an app a cheer and share it with a friend.",
      ),
      href: people.length ? profileHref(people[0].username) : "/people",
    },
  ];
  return (
    <div className="house-lobby">
      <header className="house-bar">
        <BrandLogo />
        <nav aria-label={t("주요 메뉴", "Navigation")}>
          <a className="current" href="#lobby">
            {t("하우스 로비", "Lobby")}
          </a>
          <Link href="/people">{t("이웃의 방", "Rooms")}</Link>
          <a href="#guide">{t("입주 가이드", "House guide")}</a>
        </nav>
        <div>
          <LanguageSwitch />
          <Link className="house-key" href={start}>
            <KeyIcon />
            {signedIn
              ? t("내 작업실", "My studio")
              : t("내 방 열기", "Open my room")}
          </Link>
        </div>
      </header>
      <main id="lobby" className="house-main">
        <section className="house-hero">
          <div className="house-intro">
            <div className="house-overline">
              <i /> MAKER INCUBATOR
            </div>
            <h1>
              {t("작은 앱이", "Small apps,")}
              <br />
              <em>{t("자라는 집.", "room to grow.")}</em>
            </h1>
            <p>
              {t(
                "바이브 코딩으로 만든 나의 첫 앱.",
                "Your first app, made with vibe coding.",
              )}
              <br />
              {t(
                "방 하나를 열고, 이웃과 함께 키워보세요.",
                "Open a room and grow it with your neighbors.",
              )}
            </p>
            <div className="house-ctas">
              <Link className="house-primary" href={start}>
                {signedIn
                  ? t("내 앱 관리하기", "Manage my apps")
                  : t("첫 앱 등록하기", "Add my first app")}{" "}
                <ArrowRightIcon />
              </Link>
              <Link className="house-secondary" href="/people">
                {t("이웃의 방 둘러보기", "Explore rooms")} <ArrowUpRightIcon />
              </Link>
            </div>
            <div className="house-welcome">
              <span className="lit-dot" />
              {t(
                "첫 앱을 만든 누구에게나 열려 있어요",
                "Open to everyone building their first app",
              )}
            </div>
          </div>
          <HouseModel people={people} />
        </section>
        <section className="house-guide" id="guide">
          <div className="guide-heading">
            <div>
              <div className="house-overline">
                <i /> HOUSE GUIDE
              </div>
              <h2>{t("하우스 이용 안내", "Your house guide")}</h2>
            </div>
            <span className="guide-caption">
              {t(
                "첫 입주부터 이웃의 응원까지",
                "From your first room to your first cheer",
              )}
            </span>
          </div>
          <div className="guide-grid">
            {guide.map(({ code, icon: Icon, title, body, href }, i) => (
              <Link href={href} className={"guide-card tone-" + i} key={code}>
                <div className="guide-meta">
                  <span>
                    0{i + 1} / {code}
                  </span>
                  <ArrowUpRightIcon />
                </div>
                <div className="guide-card-body">
                  <div className="guide-icon">
                    <Icon />
                  </div>
                  <div>
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <footer className="house-footer">
        <BrandLogo compact />
        <a href="#lobby">{t("로비로 돌아가기 ↑", "Back to lobby ↑")}</a>
      </footer>
    </div>
  );
}
