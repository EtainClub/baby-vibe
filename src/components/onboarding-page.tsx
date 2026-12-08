"use client";
import { LanguageSwitch, useHouseLanguage } from "@/components/house-language";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { BrandLogo, BrandMark } from "@/components/brand-logo";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  GoogleIcon,
  KeyIcon,
  LinkIcon,
  SparkleIcon,
} from "@/components/icons";
import {
  getFirebaseClientServices,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import {
  uploadAppCover,
  uploadProfileImage,
} from "@/lib/firebase/upload-image";
import { IS_TOSS_APP, PUBLIC_APP_HOST } from "@/lib/platform";
import { profileHref, publicProfileUrl } from "@/lib/routes";
import { copyText } from "@/lib/toss/bridge";
import { onAuthStateChanged } from "firebase/auth";
import { apiFetch } from "@/lib/api/client";

type Step = "profile" | "app" | "done";

interface InitialProfile {
  username: string;
  displayName: string;
  bio: string;
  photoURL: string | null;
}

const tools = [
  ["codex", "❯", "Codex"],
  ["claude-code", "✦", "Claude Code"],
  ["gemini", "G", "Gemini"],
  ["lovable", "♥", "Lovable"],
  ["bolt", "↯", "Bolt"],
  ["replit", "R", "Replit"],
  ["v0", "▲", "v0"],
  ["base44", "44", "Base44"],
  ["cursor", "⌁", "Cursor"],
  ["firebase-studio", "◆", "Firebase Studio"],
  ["other", "＋", "기타"],
];

export default function OnboardingPage({
  initialProfile = null,
}: {
  initialProfile?: InitialProfile | null;
}) {
  const { tr } = useHouseLanguage();
  const demoMode = !isFirebaseClientConfigured;
  const [step, setStep] = useState<Step>(initialProfile ? "app" : "profile");
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName ?? (demoMode ? "E-time" : ""),
  );
  const [username, setUsername] = useState(
    initialProfile?.username ?? (demoMode ? "etime" : ""),
  );
  const [bio, setBio] = useState(
    initialProfile?.bio ??
      (demoMode ? tr("생활 속 아이디어를 작은 앱으로 만들고 있어요.") : ""),
  );
  const [usernameState, setUsernameState] = useState<
    "available" | "checking" | "invalid" | "taken"
  >("available");
  const [tool, setTool] = useState("claude-code");
  const [customToolName, setCustomToolName] = useState("");
  const [status, setStatus] = useState("live");
  const [isPublished, setIsPublished] = useState(true);
  const [appUrl, setAppUrl] = useState(
    demoMode ? "https://alien-index.app" : "",
  );
  const [appName, setAppName] = useState(demoMode ? "Alien Index" : "");
  const [appDescription, setAppDescription] = useState(
    demoMode ? tr("당신의 외계인 성향을 알아보는 1분 테스트") : "",
  );
  const [appImageURL, setAppImageURL] = useState<string | null>(null);
  const [appFaviconURL, setAppFaviconURL] = useState<string | null>(null);
  const [appCoverFile, setAppCoverFile] = useState<File | null>(null);
  const [appCoverPreview, setAppCoverPreview] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(Boolean(initialProfile));
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState("");
  const [copied, setCopied] = useState(false);
  const [inspectMessage, setInspectMessage] = useState(
    demoMode
      ? tr("앱 정보를 찾았어요")
      : tr("주소를 넣고 정보를 가져와 주세요"),
  );
  const [photoURL, setPhotoURL] = useState<string | null>(
    initialProfile?.photoURL ?? null,
  );
  const avatarInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const services = getFirebaseClientServices();
    if (!services) return;
    return onAuthStateChanged(services.auth, (user) => {
      if (initialProfile) return;
      if (user?.photoURL) setPhotoURL(user.photoURL);
      if (user?.displayName) setDisplayName(user.displayName);
      const suggestedUsername = (user?.email?.split("@")[0] ?? "")
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "")
        .replace(/^-+|-+$/g, "")
        .slice(0, 24);
      if (suggestedUsername.length >= 3) {
        setUsername(suggestedUsername);
        setUsernameState("available");
      }
    });
  }, [initialProfile]);

  async function handleAvatar(file?: File) {
    if (!file) return;
    setPending(true);
    setFormError("");
    try {
      setPhotoURL(await uploadProfileImage(file));
    } catch (caught) {
      setFormError(
        caught instanceof Error
          ? caught.message
          : tr("프로필 사진을 올리지 못했어요."),
      );
    } finally {
      setPending(false);
    }
  }

  async function checkUsername() {
    if (
      username.length < 3 ||
      username.length > 24 ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(username)
    ) {
      setUsernameState("invalid");
      return;
    }
    setUsernameState("checking");
    try {
      const response = await apiFetch(
        `/api/username/${encodeURIComponent(username)}`,
        {
          cache: "no-store",
        },
      );
      const result = (await response.json()) as {
        data?: { available?: boolean };
        error?: { code?: string };
      };
      if (response.ok) {
        setUsernameState(result.data?.available ? "available" : "taken");
      } else if (response.status === 503) {
        setUsernameState("available");
      } else {
        setUsernameState(
          result.error?.code === "reserved_username" ? "taken" : "invalid",
        );
      }
    } catch {
      setUsernameState("available");
    }
  }

  async function nextFromProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (usernameState === "invalid" || usernameState === "taken") {
      setFormError(tr("사용할 수 있는 사용자명을 먼저 입력해 주세요."));
      return;
    }
    setPending(true);
    setFormError("");
    const formData = new FormData(event.currentTarget);

    try {
      const response = await apiFetch("/api/profile", {
        method: profileSaved ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(!profileSaved ? { username } : {}),
          displayName: formData.get("displayName"),
          bio: formData.get("bio"),
          photoURL,
        }),
      });
      const result = (await response.json()) as {
        error?: { code?: string; message?: string };
      };

      if (response.ok) {
        setProfileSaved(true);
        setStep("app");
      } else if (demoMode && response.status === 503) {
        // No Firebase configured: the tour still has to be walkable.
        setProfileSaved(false);
        setStep("app");
      } else if (response.status === 401) {
        setFormError(tr("로그인이 풀렸어요. 앱을 다시 열고 시도해 주세요."));
      } else {
        setFormError(
          result.error?.message || tr("프로필을 저장하지 못했어요."),
        );
      }
    } catch {
      // Moving on after a failed save used to look like success and then lose
      // everything at the end — only the demo tour may skip ahead.
      if (demoMode) {
        setProfileSaved(false);
        setStep("app");
      } else {
        setFormError(tr("연결이 불안정해요. 잠시 뒤에 다시 시도해 주세요."));
      }
    } finally {
      setPending(false);
    }
  }

  async function finishApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (tool === "other" && !customToolName.trim()) {
      setFormError(tr("사용한 도구 이름을 입력해 주세요."));
      return;
    }
    setPending(true);
    setFormError("");

    // Without a saved profile there is nothing to attach the app to. The demo
    // tour has no backend at all, so only it may show the finished screen.
    if (!profileSaved) {
      setPending(false);
      if (demoMode) {
        setStep("done");
      } else {
        setStep("profile");
        setFormError(
          tr("프로필을 먼저 저장해 주세요. 저장이 끝나야 앱을 올릴 수 있어요."),
        );
      }
      return;
    }

    try {
      const response = await apiFetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: appName,
          description: appDescription,
          url: appUrl || null,
          imageURL: appImageURL,
          faviconURL: appFaviconURL,
          tool,
          customToolName: tool === "other" ? customToolName.trim() : null,
          status,
          isPublished,
        }),
      });
      const result = (await response.json()) as {
        data?: { id?: string };
        error?: { message?: string };
      };
      if (!response.ok) {
        setFormError(result.error?.message || tr("앱을 저장하지 못했어요."));
        return;
      }
      if (appCoverFile && result.data?.id) {
        try {
          const imageURL = await uploadAppCover(appCoverFile, result.data.id);
          await apiFetch(`/api/apps/${result.data.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageURL }),
          });
        } catch {
          setFormError(
            tr(
              "앱은 등록했지만 대표 이미지는 올리지 못했어요. 내 홈에서 다시 바꿀 수 있어요.",
            ),
          );
        }
      }
      setStep("done");
    } catch {
      setFormError(tr("연결이 불안정해요. 잠시 뒤에 다시 시도해 주세요."));
    } finally {
      setPending(false);
    }
  }

  async function inspectApp() {
    setPending(true);
    setFormError("");
    setInspectMessage(tr("앱 정보를 확인하고 있어요…"));
    if (appCoverPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(appCoverPreview);
    }
    setAppImageURL(null);
    setAppFaviconURL(null);
    setAppCoverFile(null);
    setAppCoverPreview(null);

    try {
      const response = await apiFetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: appUrl }),
      });
      const result = (await response.json()) as {
        data?: {
          title?: string;
          description?: string;
          image?: string | null;
          favicon?: string | null;
        };
        error?: { message?: string };
      };
      if (!response.ok) {
        setInspectMessage(
          tr("자동으로 가져오지 못했어요. 직접 입력해도 괜찮아요."),
        );
        setFormError(result.error?.message || "");
        return;
      }
      if (result.data?.title) setAppName(result.data.title.slice(0, 50));
      if (result.data?.description) {
        setAppDescription(result.data.description.slice(0, 140));
      }
      const inspectedImageURL = result.data?.image ?? null;
      setAppImageURL(inspectedImageURL);
      setAppCoverPreview(inspectedImageURL);
      setAppFaviconURL(result.data?.favicon ?? null);
      setInspectMessage(
        inspectedImageURL
          ? tr("앱 정보와 썸네일을 찾았어요")
          : tr("썸네일을 찾지 못했어요. 이미지를 직접 등록해 주세요."),
      );
    } catch {
      setInspectMessage(
        tr("자동으로 가져오지 못했어요. 직접 입력해도 괜찮아요."),
      );
    } finally {
      setPending(false);
    }
  }

  function chooseAppCover(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFormError(tr("JPG, PNG 또는 WebP 이미지를 선택해 주세요."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError(tr("이미지는 5MB 이하로 선택해 주세요."));
      return;
    }
    if (appCoverPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(appCoverPreview);
    }
    setAppCoverFile(file);
    setAppImageURL(null);
    setAppCoverPreview(URL.createObjectURL(file));
    setInspectMessage(tr("직접 등록할 썸네일을 선택했어요"));
    setFormError("");
  }

  async function copyProfileLink() {
    const profileUrl = publicProfileUrl(username);
    await copyText(profileUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="onboarding-shell">
      <header className="onboarding-topbar">
        <BrandLogo />
        <LanguageSwitch />
        <Link className="onboarding-exit" href={profileSaved ? "/home" : "/"}>
          {tr("나중에 하기")}
        </Link>
      </header>

      <main className="onboarding-main">
        <aside className="onboarding-aside">
          <div className="aside-orbit" />
          {step === "profile" && (
            <div className="aside-content">
              <span className="aside-kicker">{tr("반가워요!")}</span>
              <h1>
                {tr("먼저, 당신을")}
                <br />
                {tr("소개해 주세요.")}
              </h1>
              <p>
                {tr("거창한 경력은 필요 없어요.")}
                <br />
                {tr("어떤 것을 만드는 사람인지 한 줄이면 충분해요.")}
              </p>
              <div className="aside-tip">
                <span>💡</span>
                <p>
                  <strong>{tr("이름은 언제든 바꿀 수 있어요.")}</strong>
                  {tr("사용자명은 첫 버전에서 한 번 정하면 바꿀 수 없어요.")}
                </p>
              </div>
            </div>
          )}
          {step === "app" && (
            <div className="aside-content">
              <span className="aside-kicker">{tr("거의 다 됐어요")}</span>
              <h1>
                {tr("첫 앱의 주소를")}
                <br />
                {tr("붙여넣어 주세요.")}
              </h1>
              <p>
                {tr("완성되지 않아도 괜찮아요.")}
                <br />
                {tr("지금 만들고 있는 앱도 당당히 올릴 수 있어요.")}
              </p>
              <div className="aside-app-preview">
                <span className="preview-orb">👽</span>
                <span>
                  <small>{tr("첫 앱 미리 보기")}</small>
                  <strong>{appName || tr("첫 앱을 기다리고 있어요")}</strong>
                </span>
                <CheckIcon />
              </div>
            </div>
          )}
          {step === "done" && (
            <div className="aside-content aside-content-done">
              <span className="aside-kicker">{tr("첫 번째 성취")}</span>
              <h1>
                {tr("이제 당신도")}
                <br />
                {tr("만드는 사람이에요.")}
              </h1>
              <p>
                {tr("첫 앱을 올린 오늘을 기억해둘게요.")}
                <br />
                {tr("다음 앱이 생기면 이곳에 또 모아주세요.")}
              </p>
            </div>
          )}
        </aside>

        <section className="onboarding-panel">
          <ol className="house-steps" aria-label={tr("입주 진행 단계")}>
            <li aria-current={step === "profile" ? "step" : undefined}>
              {tr("01 방 만들기")}
            </li>
            <li aria-current={step === "app" ? "step" : undefined}>
              {tr("02 첫 앱 등록")}
            </li>
            <li aria-current={step === "done" ? "step" : undefined}>
              {tr("03 입주 완료")}
            </li>
          </ol>
          {step === "profile" && (
            <form className="onboarding-form" onSubmit={nextFromProfile}>
              <div className="form-heading">
                <span>{tr("내 프로필")}</span>
                <h2>{tr("어떻게 불러드릴까요?")}</h2>
                <p>{tr("내 앱 페이지 위에 보여지는 정보예요.")}</p>
              </div>

              <div className="avatar-picker">
                <div
                  className="form-avatar"
                  style={
                    photoURL
                      ? {
                          backgroundImage: `url("${photoURL.replace(/["\\]/g, "")}")`,
                          backgroundPosition: "center",
                          backgroundSize: "cover",
                          color: "transparent",
                        }
                      : undefined
                  }
                >
                  {displayName.charAt(0).toUpperCase() || "?"}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => avatarInput.current?.click()}
                  >
                    {tr("사진 바꾸기")}
                  </button>
                  <span>{tr("JPG, PNG 또는 WebP · 최대 5MB")}</span>
                  <input
                    ref={avatarInput}
                    className="visually-hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      void handleAvatar(event.target.files?.[0])
                    }
                  />
                </div>
              </div>

              <label className="field-group">
                <span>{tr("표시 이름")}</span>
                <input
                  name="displayName"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={40}
                  placeholder={tr("어떻게 불러드릴까요?")}
                  required
                />
                <small>{tr("40자까지 입력할 수 있어요")}</small>
              </label>

              <label className="field-group">
                <span>{tr("사용자명")}</span>
                <div className="username-input">
                  <input
                    name="username"
                    value={username}
                    onChange={(event) => {
                      const next = event.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, "");
                      setUsername(next);
                      setUsernameState(
                        next.length >= 3 && next.length <= 24
                          ? "available"
                          : "invalid",
                      );
                    }}
                    onBlur={() => void checkUsername()}
                    minLength={3}
                    maxLength={24}
                    placeholder="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    disabled={profileSaved}
                    required
                  />
                  {usernameState === "available" && <CheckIcon />}
                </div>
                <small
                  className={
                    usernameState === "available"
                      ? "field-success"
                      : usernameState === "checking"
                        ? ""
                        : "field-error"
                  }
                >
                  {usernameState === "available" &&
                    (profileSaved
                      ? tr("이미 정한 사용자명이에요")
                      : tr("사용할 수 있는 사용자명이에요"))}
                  {usernameState === "checking" &&
                    tr("사용 가능 여부를 확인하고 있어요…")}
                  {usernameState === "invalid" &&
                    tr("영문 소문자, 숫자, 하이픈으로 3~24자를 입력해 주세요")}
                  {usernameState === "taken" &&
                    tr("이미 사용 중인 사용자명이에요")}
                </small>
              </label>

              <label className="field-group">
                <span>{tr("한 줄 소개")}</span>
                <textarea
                  name="bio"
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  maxLength={120}
                  rows={3}
                  placeholder={tr(
                    "어떤 아이디어를 만들고 있는지 한 줄로 적어주세요",
                  )}
                />
                <small>
                  {tr("어떤 아이디어를 만들고 있는지 편하게 적어주세요")}
                </small>
              </label>

              {formError && (
                <p className="onboarding-form-error" role="alert">
                  {formError}
                </p>
              )}
              <button
                className="button button-primary form-submit"
                type="submit"
                disabled={pending}
              >
                {pending ? tr("프로필 저장 중…") : tr("첫 앱 추가하기")}
                <ArrowRightIcon />
              </button>
            </form>
          )}

          {step === "app" && (
            <form
              className="onboarding-form app-onboarding-form"
              onSubmit={finishApp}
            >
              <button
                className="back-button"
                type="button"
                onClick={() => setStep("profile")}
              >
                <ChevronLeftIcon />
                {tr("프로필로 돌아가기")}
              </button>
              <div className="form-heading">
                <span>{tr("나의 첫 앱")}</span>
                <h2>{tr("무엇을 만드셨나요?")}</h2>
                <p>{tr("앱 주소를 넣으면 기본 정보를 자동으로 확인해요.")}</p>
              </div>

              <label className="field-group">
                <span>{tr("앱 주소")}</span>
                <div className="inspect-input">
                  <LinkIcon />
                  <input
                    type="url"
                    value={appUrl}
                    onChange={(event) => setAppUrl(event.target.value)}
                    placeholder="https://my-first-app.com"
                    required={status === "live"}
                  />
                  <button type="button" onClick={inspectApp} disabled={pending}>
                    {tr("정보 가져오기")}
                  </button>
                </div>
              </label>

              <div className="inspected-app">
                <label
                  className={`inspected-cover${
                    appCoverPreview ? " has-image" : ""
                  }`}
                >
                  {appCoverPreview ? (
                    <img
                      src={appCoverPreview}
                      alt=""
                      onError={() => {
                        setAppImageURL(null);
                        setAppCoverFile(null);
                        setAppCoverPreview(null);
                        setInspectMessage(
                          tr(
                            "썸네일을 가져오지 못했어요. 이미지를 직접 등록해 주세요.",
                          ),
                        );
                      }}
                    />
                  ) : (
                    <span className="inspected-cover-empty">
                      {tr("이미지 없음")}
                    </span>
                  )}
                  <i>{appCoverPreview ? tr("바꾸기") : tr("등록")}</i>
                  <input
                    className="visually-hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      chooseAppCover(event.target.files?.[0])
                    }
                  />
                </label>
                <div>
                  <span>
                    {appCoverPreview && <CheckIcon />} {inspectMessage}
                  </span>
                  <input
                    className="inspected-name-input"
                    value={appName}
                    onChange={(event) => setAppName(event.target.value)}
                    maxLength={50}
                    aria-label={tr("앱 이름")}
                  />
                  <input
                    className="inspected-description-input"
                    value={appDescription}
                    onChange={(event) => setAppDescription(event.target.value)}
                    maxLength={140}
                    aria-label={tr("앱 설명")}
                  />
                </div>
                <span className="inspected-edit-label">{tr("직접 수정")}</span>
              </div>

              <fieldset className="choice-group">
                <legend>{tr("어떤 도구로 만들었나요?")}</legend>
                <div className="tool-choice-grid">
                  {tools.map(([value, icon, label]) => (
                    <button
                      key={value}
                      className={tool === value ? "is-selected" : ""}
                      type="button"
                      onClick={() => setTool(value)}
                    >
                      <i>{icon}</i>
                      {tr(label)}
                      {tool === value && <CheckIcon />}
                    </button>
                  ))}
                </div>
              </fieldset>

              {tool === "other" && (
                <label className="field-group">
                  <span>{tr("도구 이름")}</span>
                  <input
                    value={customToolName}
                    onChange={(event) => setCustomToolName(event.target.value)}
                    maxLength={30}
                    placeholder={tr("사용한 도구를 입력해 주세요")}
                    required
                  />
                </label>
              )}

              <fieldset className="choice-group">
                <legend>{tr("지금 어떤 상태인가요?")}</legend>
                <div className="status-choice-grid">
                  {[
                    ["live", "●", tr("지금 사용할 수 있어요")],
                    ["building", "◐", tr("아직 만들고 있어요")],
                    ["paused", "○", tr("잠시 쉬고 있어요")],
                  ].map(([value, icon, label]) => (
                    <button
                      key={value}
                      className={status === value ? "is-selected" : ""}
                      type="button"
                      onClick={() => setStatus(value)}
                    >
                      <i>{icon}</i>
                      {tr(label)}
                      {status === value && <CheckIcon />}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="publish-choice">
                <span>
                  <strong>{tr("내 페이지에 바로 공개")}</strong>
                  <small>{tr("끄면 내 홈에서 나중에 공개할 수 있어요.")}</small>
                </span>
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(event) => setIsPublished(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>

              {formError && (
                <p className="onboarding-form-error" role="alert">
                  {formError}
                </p>
              )}
              <button
                className="button button-primary form-submit"
                type="submit"
                disabled={pending}
              >
                {pending ? tr("저장하는 중…") : tr("내 페이지에 추가하기")}
                <SparkleIcon />
              </button>
            </form>
          )}

          {step === "done" && (
            <div className="onboarding-complete">
              <div className="complete-mark">
                <BrandMark />
                <span className="complete-check">
                  <CheckIcon />
                </span>
                <i className="complete-spark-one">✦</i>
                <i className="complete-spark-two">✦</i>
              </div>
              <span className="complete-kicker">{tr("첫 앱 등록 완료")}</span>
              <h2>{tr("첫 앱이 있는 방을 열었어요!")}</h2>
              <p>
                {tr("이제 당신이 만든 것을 다른 사람에게 보여줄 수 있어요.")}
                <br />
                {tr("링크 하나로 시작해볼까요?")}
              </p>
              <div className="complete-url">
                <span>
                  <LinkIcon />
                  {PUBLIC_APP_HOST}/{username || "etime"}
                </span>
                <button type="button" onClick={() => void copyProfileLink()}>
                  {copied ? tr("복사했어요") : tr("링크 복사")}
                  <CheckIcon />
                </button>
              </div>
              <div className="complete-actions">
                <Link
                  className="button button-primary"
                  href={profileHref(username)}
                >
                  {tr("내 페이지 보기")}
                  <ArrowUpRightIcon />
                </Link>
                <Link className="button button-quiet" href="/home">
                  {tr("제작자 홈으로")}
                  <ArrowRightIcon />
                </Link>
              </div>
              <Link className="neighbor-invite" href="/people">
                {tr("이웃의 앱에 첫 응원 보내기")}
                <ArrowRightIcon />
              </Link>
              <div className="complete-google-note">
                {IS_TOSS_APP ? <KeyIcon /> : <GoogleIcon />}
                {IS_TOSS_APP
                  ? tr(
                      "설정에서 복구 키를 만들어 두면 기기를 바꿔도 그대로 열려요",
                    )
                  : profileSaved
                    ? tr("Google 계정으로 안전하게 저장되었어요")
                    : tr("Firebase를 연결하면 Google 계정에 안전하게 저장돼요")}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
