"use client";
import { LanguageSwitch, useHouseLanguage } from "@/components/house-language";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { CheckIcon, ChevronLeftIcon } from "@/components/icons";
import { LogoutButton } from "@/components/auth/logout-button";
import {
  RecoveryKeyIssuer,
  RecoveryKeyRedeemer,
} from "@/components/auth/recovery-key-dialog";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { LoadError, Skeleton, useLoadStatus } from "@/components/ui/load-state";
import { uploadProfileImage } from "@/lib/firebase/upload-image";
import { IS_TOSS_APP, PUBLIC_APP_HOST } from "@/lib/platform";
import { apiFetch } from "@/lib/api/client";

interface EditableProfile {
  username: string;
  displayName: string;
  bio: string;
  photoURL: string | null;
}

const fallbackProfile: EditableProfile = {
  username: "etime",
  displayName: "E-time",
  bio: "생활 속 아이디어를 작은 앱으로 만들고 있어요.",
  photoURL: null,
};

export default function SettingsPage({ appVersion }: { appVersion: string }) {
  const { tr } = useHouseLanguage();
  const [profile, setProfile] = useState(fallbackProfile);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [hasRecoveryKey, setHasRecoveryKey] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [loadStatus, setLoadStatus] = useLoadStatus(reloadToken);

  useEffect(() => {
    let cancelled = false;

    void apiFetch("/api/profile", { cache: "no-store" })
      .then(async (response) => {
        if (cancelled) return;
        // 401/503 means the demo fallback profile is the right thing to show;
        // anything else is a genuine failure the user should see.
        if (!response.ok) {
          setLoadStatus(
            [401, 503].includes(response.status) ? "ready" : "error",
          );
          return;
        }
        const result = (await response.json()) as { data?: EditableProfile };
        if (cancelled) return;
        if (result.data) setProfile(result.data);
        setLoadStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadStatus("error");
      });

    void apiFetch("/api/auth/recovery", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const result = (await response.json()) as {
          data?: { hasRecoveryKey?: boolean };
        };
        if (!cancelled) setHasRecoveryKey(Boolean(result.data?.hasRecoveryKey));
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [reloadToken, setLoadStatus]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setIsError(false);

    try {
      const response = await apiFetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profile.displayName,
          bio: profile.bio,
          photoURL: profile.photoURL,
        }),
      });
      const result = (await response.json()) as {
        data?: EditableProfile;
        error?: { message?: string };
      };

      if (!response.ok) {
        if ([401, 503].includes(response.status)) {
          setMessage(tr("데모 모드에서 변경 내용을 미리 적용했어요."));
          return;
        }
        throw new Error(
          result.error?.message || tr("프로필을 저장하지 못했어요."),
        );
      }
      if (result.data) setProfile(result.data);
      setMessage(tr("프로필을 저장했어요."));
    } catch (caught) {
      setIsError(true);
      setMessage(
        caught instanceof Error
          ? caught.message
          : tr("프로필을 저장하지 못했어요."),
      );
    } finally {
      setPending(false);
    }
  }

  async function changePhoto(file?: File) {
    if (!file) return;
    setPending(true);
    setMessage("");
    try {
      const photoURL = await uploadProfileImage(file);
      setProfile((current) => ({ ...current, photoURL }));
      setMessage(tr("새 프로필 이미지를 선택했어요. 저장 버튼을 눌러주세요."));
      setIsError(false);
    } catch (caught) {
      setIsError(true);
      setMessage(
        caught instanceof Error
          ? caught.message
          : tr("프로필 이미지를 올리지 못했어요."),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="settings-shell">
      <header className="settings-topbar">
        <BrandLogo compact />
        <LanguageSwitch />
        <Link href="/home">
          <ChevronLeftIcon />
          {tr("내 홈으로")}
        </Link>
      </header>
      <main className="settings-main">
        <aside className="settings-aside">
          <span>{tr("내 정보")}</span>
          <h1>{tr("프로필 설정")}</h1>
          <p>{tr("공개 앱 페이지 위에 보여지는 정보를 관리해요.")}</p>
          <nav>
            <a className="is-current" href="#profile">
              {tr("프로필")}
            </a>
            <a href="#account">{tr("계정")}</a>
          </nav>
        </aside>
        <section className="settings-panel" id="profile">
          <div className="settings-heading">
            <h2>{tr("프로필 정보")}</h2>
            <p>
              {tr("이 정보는 누구나 볼 수 있는 내 앱 페이지에 표시됩니다.")}
            </p>
          </div>
          {loadStatus === "loading" && (
            <div className="settings-skeleton">
              <Skeleton className="skeleton-stat" />
              <Skeleton className="skeleton-line" count={4} />
            </div>
          )}

          {loadStatus === "error" && (
            <LoadError
              title={tr("프로필을 불러오지 못했어요")}
              description={tr(
                "지금 저장하면 예전 정보를 덮어쓸 수 있어요. 먼저 다시 불러와 주세요.",
              )}
              onRetry={() => setReloadToken((token) => token + 1)}
            />
          )}

          <form
            className="settings-form"
            onSubmit={saveProfile}
            hidden={loadStatus !== "ready"}
          >
            <div className="settings-avatar-row">
              <div
                className="settings-avatar"
                style={
                  profile.photoURL
                    ? {
                        backgroundImage: `url("${profile.photoURL.replace(/["\\]/g, "")}")`,
                        backgroundPosition: "center",
                        backgroundSize: "cover",
                        color: "transparent",
                      }
                    : undefined
                }
              >
                {profile.displayName.charAt(0)}
              </div>
              <div>
                <strong>{tr("프로필 이미지")}</strong>
                <p>{tr("JPG, PNG 또는 WebP · 최대 5MB")}</p>
                <label className="settings-photo-button">
                  {tr("이미지 바꾸기")}
                  <input
                    className="visually-hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      void changePhoto(event.target.files?.[0])
                    }
                  />
                </label>
              </div>
            </div>

            <label className="field-group">
              <span>{tr("표시 이름")}</span>
              <input
                value={profile.displayName}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    displayName: event.target.value,
                  }))
                }
                maxLength={40}
                required
              />
              <small>{profile.displayName.length} / 40</small>
            </label>

            <label className="field-group">
              <span>{tr("사용자명")}</span>
              <div className="settings-username">
                <i>{PUBLIC_APP_HOST}/</i>
                <input value={profile.username} disabled />
              </div>
              <small>{tr("첫 버전에서는 사용자명을 변경할 수 없어요.")}</small>
            </label>

            <label className="field-group">
              <span>{tr("한 줄 소개")}</span>
              <textarea
                value={profile.bio}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    bio: event.target.value,
                  }))
                }
                maxLength={120}
                rows={4}
              />
              <small>{profile.bio.length} / 120</small>
            </label>

            {message && (
              <p
                className={
                  isError ? "settings-message is-error" : "settings-message"
                }
                role={isError ? "alert" : "status"}
              >
                {!isError && <CheckIcon />}
                {message}
              </p>
            )}
            <button
              className="button button-primary settings-save"
              disabled={pending}
            >
              {pending ? tr("저장하는 중…") : tr("변경 내용 저장")}
            </button>
          </form>

          <div className="settings-account" id="account">
            <div>
              <h2>{tr("계정")}</h2>
              <p>
                {IS_TOSS_APP
                  ? tr("이 기기에 저장된 계정으로 사용하고 있어요.")
                  : tr("Google 계정으로 로그인하고 있어요.")}
              </p>
            </div>

            <div className="settings-recovery">
              <RecoveryKeyIssuer hasKey={hasRecoveryKey} />
              {IS_TOSS_APP && <RecoveryKeyRedeemer />}
            </div>

            <div className="settings-account-actions">
              <span>{IS_TOSS_APP ? tr("이 기기") : "Google"}</span>
              <LogoutButton />
            </div>
            <div
              className="settings-version"
              aria-label={`앱 버전 ${appVersion}`}
            >
              <span>Baby Vibe</span>
              <small>
                {tr("버전")}
                {appVersion}
              </small>
            </div>
          </div>
        </section>
      </main>
      <MobileBottomNav active="settings" username={profile.username} />
    </div>
  );
}
