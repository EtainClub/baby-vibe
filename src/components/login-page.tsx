"use client";
import { LanguageSwitch, useHouseLanguage } from "@/components/house-language";
import Link from "next/link";
import { BrandLogo, BrandMark } from "@/components/brand-logo";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import { PUBLIC_APP_HOST } from "@/lib/platform";

export default function LoginPage() {
  const { tr } = useHouseLanguage();
  return (
    <div className="login-shell">
      <header className="login-topbar">
        <BrandLogo />
        <LanguageSwitch />
        <Link href="/">{tr("돌아가기")}</Link>
      </header>
      <main className="login-main">
        <section className="login-story">
          <div className="login-orbit" />
          <div className="login-story-content">
            <span className="login-story-kicker">BABY VIBE HOUSE</span>
            <h1>
              {tr("내가 만든 앱에")}
              <br />
              {tr("첫 방을 열어주세요.")}
            </h1>
            <p>
              {tr("방 이름을 정하고 앱을 소개해 보세요.")}
              <br />
              {tr("첫 앱 주소 하나면 충분합니다.")}
            </p>
            <div className="login-mini-profile">
              <span className="login-mini-avatar">E</span>
              <div>
                <strong>{tr("E-time님의 앱들")}</strong>
                <small>{PUBLIC_APP_HOST}/etime</small>
              </div>
              <span className="login-mini-count">{tr("3개의 앱")}</span>
            </div>
          </div>
        </section>
        <section className="login-panel">
          <div className="login-card">
            <BrandMark />
            <span className="login-kicker">{tr("반가워요")}</span>
            <h2>{tr("내 방 열기")}</h2>
            <p>
              {tr("Google 계정 하나로 시작하고,")}
              <br />
              {tr("3분 안에 첫 앱을 올려보세요.")}
            </p>
            <GoogleLoginButton />
            <div className="login-divider">
              <span>{tr("또는 둘러보기")}</span>
            </div>
            <Link
              className="button button-quiet login-demo-button"
              href={isFirebaseClientConfigured ? "/people" : "/start"}
            >
              {tr(
                isFirebaseClientConfigured
                  ? "이웃의 방 둘러보기"
                  : "로그인 없이 화면 체험하기",
              )}
              <ArrowRightIcon />
            </Link>
            <ul className="login-benefits">
              <li>
                <CheckIcon /> {tr("무료로 시작")}
              </li>
              <li>
                <CheckIcon /> {tr("카드 정보 없음")}
              </li>
              <li>
                <CheckIcon /> {tr("언제든 앱 숨기기")}
              </li>
            </ul>
            <small className="login-terms">
              {tr(
                "계속하면 서비스 이용약관과 개인정보 처리방침에 동의하게 됩니다.",
              )}
            </small>
          </div>
        </section>
      </main>
    </div>
  );
}
