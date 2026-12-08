"use client";
import { LanguageSwitch, useHouseLanguage } from "@/components/house-language";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { AppCover } from "@/components/app-cover";
import { BrandLogo } from "@/components/brand-logo";
import { ShareProfileSheet } from "@/components/share-profile-sheet";
import { ConfirmSheet, type ConfirmRequest } from "@/components/confirm-sheet";
import { LoadError, Skeleton, useLoadStatus } from "@/components/ui/load-state";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  GripIcon,
  HomeIcon,
  MoreIcon,
  PlusIcon,
  AlertIcon,
  ShareIcon,
  SignOutIcon,
  SparkleIcon,
  UsersIcon,
} from "@/components/icons";
import {
  getFirebaseClientServices,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import { demoApps, statusLabel } from "@/lib/mock-data";
import { IS_TOSS_APP } from "@/lib/platform";
import { profileHref, publicProfileUrl } from "@/lib/routes";
import { copyText } from "@/lib/toss/bridge";
import { uploadAppCover } from "@/lib/firebase/upload-image";
import { useSheetDrag } from "@/lib/ui/use-sheet-drag";
import { getToolTone, TOOL_LABELS } from "@/lib/utils/tool-labels";
import type { VibeTool } from "@/types/app";
import { apiFetch } from "@/lib/api/client";

export default function DashboardPage() {
  const { tr, t } = useHouseLanguage();
  const demoMode = !isFirebaseClientConfigured;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareProfileUrl, setShareProfileUrl] = useState("");
  const [shareSession, setShareSession] = useState(0);
  const [sheetStep, setSheetStep] = useState<"url" | "details">("url");
  const [sheetUrl, setSheetUrl] = useState("");
  const [sheetName, setSheetName] = useState("");
  const [sheetDescription, setSheetDescription] = useState("");
  const [sheetImageURL, setSheetImageURL] = useState<string | null>(null);
  const [sheetFaviconURL, setSheetFaviconURL] = useState<string | null>(null);
  const [sheetCoverFile, setSheetCoverFile] = useState<File | null>(null);
  const [sheetCoverPreview, setSheetCoverPreview] = useState<string | null>(
    null,
  );
  const [sheetTool, setSheetTool] = useState("claude-code");
  const [sheetCustomToolName, setSheetCustomToolName] = useState("");
  const [sheetStatus, setSheetStatus] = useState<
    "live" | "building" | "paused"
  >("live");
  const [sheetPublished, setSheetPublished] = useState(true);
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [sheetPending, setSheetPending] = useState(false);
  const [sheetError, setSheetError] = useState("");
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState("");
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(
    null,
  );
  const [apps, setApps] = useState(demoMode ? demoApps : []);
  const [profile, setProfile] = useState({
    username: demoMode ? "etime" : "",
    displayName: demoMode ? "E-time" : "",
    photoURL: null as string | null,
  });
  const [usingSavedApps, setUsingSavedApps] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [loadStatus, setLoadStatus] = useLoadStatus(
    reloadToken,
    demoMode ? "ready" : "loading",
  );
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const router = useRouter();
  const appsRef = useRef(apps);
  const { sheetRef: addSheetRef, dragHandleProps: addSheetDragHandleProps } =
    useSheetDrag<HTMLElement>({
      open: sheetOpen,
      onDismiss: closeSheet,
    });

  useEffect(() => {
    appsRef.current = apps;
  }, [apps]);

  useEffect(() => {
    if (demoMode) return;
    let cancelled = false;

    async function loadApps() {
      const [response, profileResponse] = await Promise.all([
        apiFetch("/api/apps", { cache: "no-store" }).catch(() => null),
        apiFetch("/api/profile", { cache: "no-store" }).catch(() => null),
      ]);
      if (profileResponse?.ok && !cancelled) {
        const profileResult = (await profileResponse.json()) as {
          data?: {
            username?: string;
            displayName?: string;
            photoURL?: string | null;
          };
        };
        if (profileResult.data?.username && profileResult.data.displayName) {
          setProfile({
            username: profileResult.data.username,
            displayName: profileResult.data.displayName,
            photoURL: profileResult.data.photoURL ?? null,
          });
        }
      }
      if (cancelled) return;
      if (!response?.ok) {
        // A dropped request is not an empty account — say which one it is.
        setLoadStatus("error");
        return;
      }
      const result = (await response.json()) as {
        data?: Array<{
          id: string;
          name: string;
          description: string;
          tool: string;
          customToolName: string | null;
          status: "live" | "building" | "paused";
          imageURL: string | null;
          faviconURL: string | null;
          url: string | null;
          isPublished: boolean;
          isFirstApp: boolean;
          health?: "ok" | "unreachable";
          stats?: { outboundClicks?: number; cheers?: number };
        }>;
      };
      if (cancelled) return;
      if (!result.data) {
        setLoadStatus("error");
        return;
      }

      const covers = ["alien", "coin", "quiet"] as const;
      setApps(
        result.data.map((app, index) => ({
          id: app.id,
          name: app.name,
          description: app.description,
          tool:
            app.customToolName || TOOL_LABELS[app.tool as VibeTool] || app.tool,
          toolTone: getToolTone(app.tool as VibeTool, app.customToolName),
          status: app.status,
          cover: covers[index % covers.length],
          clicks: Number(app.stats?.outboundClicks ?? 0),
          cheers: Number(app.stats?.cheers ?? 0),
          isFirst: app.isFirstApp,
          imageURL: app.imageURL,
          faviconURL: app.faviconURL,
          url: app.url,
          isPublished: app.isPublished,
          health: app.health ?? "ok",
        })),
      );
      setUsingSavedApps(true);
      setLoadStatus("ready");
      void refreshAppHealth();
    }

    /**
     * Re-probes stale app links in the background.
     *
     * Vibe-coded apps get un-deployed constantly, and nobody notices their own
     * dead link. Piggybacking on dashboard visits spreads the work out without
     * needing a scheduler.
     */
    async function refreshAppHealth() {
      const response = await apiFetch("/api/apps/health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }).catch(() => null);
      if (!response?.ok || cancelled) return;

      const result = (await response.json().catch(() => null)) as {
        data?: Record<string, "ok" | "unreachable">;
      } | null;
      const health = result?.data;
      if (!health || !Object.keys(health).length || cancelled) return;

      setApps((current) =>
        current.map((app) =>
          health[app.id] ? { ...app, health: health[app.id] } : app,
        ),
      );
    }

    void loadApps();
    return () => {
      cancelled = true;
    };
  }, [demoMode, reloadToken, setLoadStatus]);

  const totals = useMemo(
    () => ({
      clicks: apps.reduce((sum, app) => sum + app.clicks, 0),
      cheers: apps.reduce((sum, app) => sum + app.cheers, 0),
    }),
    [apps],
  );

  function showToast(message: string) {
    setToastMessage(message);
    window.setTimeout(() => setToastMessage(""), 2200);
  }

  function openAddSheet() {
    setEditingAppId(null);
    setSheetStep("url");
    setSheetUrl("");
    setSheetName("");
    setSheetDescription("");
    setSheetImageURL(null);
    setSheetFaviconURL(null);
    setSheetCoverFile(null);
    setSheetCoverPreview(null);
    setSheetTool("claude-code");
    setSheetCustomToolName("");
    setSheetStatus("live");
    setSheetPublished(true);
    setSheetError("");
    setSheetOpen(true);
  }

  function openEditSheet(app: (typeof apps)[number]) {
    setEditingAppId(app.id);
    setSheetStep("details");
    setSheetUrl(app.url ?? "");
    setSheetName(app.name);
    setSheetDescription(app.description);
    setSheetImageURL(app.imageURL ?? null);
    setSheetFaviconURL(app.faviconURL ?? null);
    setSheetCoverFile(null);
    setSheetCoverPreview(app.imageURL ?? null);
    const toolValue = Object.entries(TOOL_LABELS).find(
      ([, label]) => label === app.tool,
    )?.[0];
    setSheetTool(toolValue ?? "other");
    setSheetCustomToolName(toolValue ? "" : app.tool);
    setSheetStatus(app.status);
    setSheetPublished(app.isPublished !== false);
    setSheetError("");
    setActiveMenu(null);
    setSheetOpen(true);
  }

  function closeSheet() {
    if (sheetPending) return;
    setSheetOpen(false);
    setSheetError("");
  }

  async function inspectSheetUrl() {
    if (!sheetUrl.trim()) {
      setSheetError(tr("앱 주소를 입력해 주세요."));
      return;
    }
    setSheetPending(true);
    setSheetError("");
    if (sheetCoverPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(sheetCoverPreview);
    }
    setSheetImageURL(null);
    setSheetFaviconURL(null);
    setSheetCoverFile(null);
    setSheetCoverPreview(null);

    try {
      const response = await apiFetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sheetUrl }),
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
      if (result.data?.title) setSheetName(result.data.title.slice(0, 50));
      if (result.data?.description) {
        setSheetDescription(result.data.description.slice(0, 140));
      }
      const inspectedImageURL = result.data?.image ?? null;
      setSheetImageURL(inspectedImageURL);
      setSheetCoverPreview(inspectedImageURL);
      setSheetFaviconURL(result.data?.favicon ?? null);
      if (!response.ok) {
        setSheetError(
          result.error?.message ||
            tr("자동으로 정보를 찾지 못했어요. 직접 입력해도 괜찮아요."),
        );
      }
      setSheetStep("details");
    } catch {
      try {
        setSheetName(new URL(sheetUrl).hostname.replace(/^www\./, ""));
      } catch {
        setSheetName(tr("새로운 앱"));
      }
      setSheetStep("details");
      setSheetError(tr("자동으로 정보를 찾지 못했어요. 직접 입력해 주세요."));
    } finally {
      setSheetPending(false);
    }
  }

  function chooseSheetCover(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSheetError(tr("이미지 파일을 선택해 주세요."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSheetError(tr("이미지는 5MB 이하로 선택해 주세요."));
      return;
    }
    if (sheetCoverPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(sheetCoverPreview);
    }
    setSheetCoverFile(file);
    setSheetCoverPreview(URL.createObjectURL(file));
    setSheetError("");
  }

  async function saveSheetApp() {
    if (!sheetName.trim()) {
      setSheetError(tr("앱 이름을 입력해 주세요."));
      return;
    }
    if (sheetStatus === "live" && !sheetUrl.trim()) {
      setSheetError(tr("지금 사용할 수 있는 앱에는 주소가 필요해요."));
      return;
    }
    if (sheetTool === "other" && !sheetCustomToolName.trim()) {
      setSheetError(tr("사용한 도구 이름을 입력해 주세요."));
      return;
    }

    setSheetPending(true);
    setSheetError("");
    const payload: Record<string, unknown> = {
      name: sheetName,
      description: sheetDescription,
      url: sheetUrl || null,
      imageURL: sheetImageURL,
      faviconURL: sheetFaviconURL,
      tool: sheetTool,
      customToolName: sheetTool === "other" ? sheetCustomToolName.trim() : null,
      status: sheetStatus,
      isPublished: sheetPublished,
    };

    try {
      const response = await fetch(
        editingAppId ? `/api/apps/${editingAppId}` : "/api/apps",
        {
          method: editingAppId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as {
        data?: { id?: string };
        error?: { message?: string };
      };

      if (!response.ok && ![401, 503].includes(response.status)) {
        throw new Error(result.error?.message || tr("앱을 저장하지 못했어요."));
      }

      const savedId = editingAppId || result.data?.id || null;
      let savedImageURL = sheetImageURL;
      let imageUploadFailed = false;
      let imageErrorText = "";
      if (sheetCoverFile && savedId) {
        try {
          savedImageURL = await uploadAppCover(sheetCoverFile, savedId);
          const imageRes = await apiFetch(`/api/apps/${savedId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageURL: savedImageURL }),
          });
          if (!imageRes.ok && ![401, 503].includes(imageRes.status)) {
            throw new Error(tr("이미지 주소를 저장하지 못했어요."));
          }
        } catch (caught) {
          imageUploadFailed = true;
          imageErrorText =
            caught instanceof Error ? caught.message : String(caught);
          console.error(tr("앱 커버 업로드 실패:"), caught);
        }
      }

      if (editingAppId) {
        setApps((current) =>
          current.map((app) =>
            app.id === editingAppId
              ? {
                  ...app,
                  name: sheetName,
                  description: sheetDescription,
                  url: sheetUrl || null,
                  tool:
                    sheetTool === "other"
                      ? sheetCustomToolName.trim()
                      : (TOOL_LABELS[sheetTool as VibeTool] ?? sheetTool),
                  toolTone: getToolTone(
                    sheetTool as VibeTool,
                    sheetCustomToolName,
                  ),
                  status: sheetStatus,
                  imageURL: savedImageURL,
                  faviconURL: sheetFaviconURL,
                  isPublished: sheetPublished,
                }
              : app,
          ),
        );
      } else {
        const index = apps.length;
        const covers = ["alien", "coin", "quiet"] as const;
        setApps((current) => [
          ...current,
          {
            id: result.data?.id || `demo-${Date.now()}`,
            name: sheetName,
            description: sheetDescription,
            url: sheetUrl || null,
            tool:
              sheetTool === "other"
                ? sheetCustomToolName.trim()
                : (TOOL_LABELS[sheetTool as VibeTool] ?? sheetTool),
            status: sheetStatus,
            toolTone: getToolTone(sheetTool as VibeTool, sheetCustomToolName),
            cover: covers[index % covers.length],
            clicks: 0,
            cheers: 0,
            imageURL: savedImageURL || sheetCoverPreview,
            faviconURL: sheetFaviconURL,
            isPublished: sheetPublished,
          },
        ]);
      }
      if (imageUploadFailed) {
        setSheetError(
          `이미지를 올리지 못했어요: ${imageErrorText || tr("알 수 없는 오류")}`,
        );
        showToast(tr("앱 정보는 저장했지만 이미지는 올리지 못했어요"));
      } else {
        setSheetOpen(false);
        showToast(
          editingAppId ? tr("앱 정보를 수정했어요") : tr("새 앱을 추가했어요"),
        );
      }
    } catch (caught) {
      setSheetError(
        caught instanceof Error
          ? caught.message
          : tr("앱을 저장하지 못했어요."),
      );
    } finally {
      setSheetPending(false);
    }
  }

  async function togglePublished(appId: string) {
    const target = apps.find((app) => app.id === appId);
    if (!target) return;
    const nextPublished = target.isPublished === false;
    setApps((current) =>
      current.map((app) =>
        app.id === appId ? { ...app, isPublished: nextPublished } : app,
      ),
    );
    setActiveMenu(null);
    if (usingSavedApps) {
      await apiFetch(`/api/apps/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: nextPublished }),
      }).catch(() => null);
    }
    showToast(
      nextPublished
        ? tr("앱을 다시 공개했어요")
        : tr("페이지에서 앱을 숨겼어요"),
    );
  }

  function removeApp(appId: string, name: string) {
    setActiveMenu(null);
    setConfirmRequest({
      title: t(`“${name}” 앱을 삭제할까요?`, `Delete “${name}”?`),
      description: tr("이 작업은 되돌릴 수 없어요."),
      confirmLabel: tr("삭제하기"),
      destructive: true,
      onConfirm: () => void confirmRemoveApp(appId),
    });
  }

  async function confirmRemoveApp(appId: string) {
    setApps((current) => current.filter((app) => app.id !== appId));
    if (usingSavedApps) {
      await apiFetch(`/api/apps/${appId}`, { method: "DELETE" }).catch(
        () => null,
      );
    }
    showToast(tr("앱을 삭제했어요"));
  }

  async function copyCrossPromotionPrompt() {
    const prompt = t(`이 앱의 하단 또는 About 영역에 다음 버튼을 추가해줘.\n\n버튼 문구:\n"제가 만든 다른 앱 보기"\n\n연결 주소:\n${publicProfileUrl(profile.username)}\n\n현재 앱의 디자인과 자연스럽게 어울리게 만들고,\n모바일에서도 잘 보이게 해줘.\n새 창에서 열리도록 설정해줘.`, `Add a mobile-friendly “Visit my room” button in the footer or About section linking to ${publicProfileUrl(profile.username)} in a new tab.`);
    await copyText(prompt);
    showToast(tr("AI 도구용 프롬프트를 복사했어요"));
  }

  function moveApp(index: number, offset: number) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= apps.length) return;

    setApps((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      persistAppOrder(next);
      return next;
    });
  }

  function persistAppOrder(orderedApps: typeof apps) {
    if (!usingSavedApps) return;
    void apiFetch("/api/apps/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appIds: orderedApps.map((app) => app.id) }),
    });
  }

  function startDragging(event: React.DragEvent<HTMLElement>, appId: string) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", appId);
    setDraggedAppId(appId);
  }

  function dragOverApp(
    event: React.DragEvent<HTMLElement>,
    targetAppId: string,
  ) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (!draggedAppId || draggedAppId === targetAppId) return;

    setApps((current) => {
      const from = current.findIndex((app) => app.id === draggedAppId);
      const to = current.findIndex((app) => app.id === targetAppId);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      appsRef.current = next;
      return next;
    });
  }

  function finishDragging() {
    if (!draggedAppId) return;
    persistAppOrder(appsRef.current);
    setDraggedAppId(null);
    showToast(tr("앱 순서를 바꿨어요"));
  }

  function openCrossPromotion() {
    setShareOpen(false);
    window.requestAnimationFrame(() => {
      document
        .getElementById("cross-promotion")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function openShareSheet() {
    setShareProfileUrl(publicProfileUrl(profile.username));
    setShareSession((current) => current + 1);
    setShareOpen(true);
  }

  function handleLogout() {
    if (loggingOut) return;
    setProfileMenuOpen(false);
    setConfirmRequest({
      title: tr("로그아웃할까요?"),
      // An anonymous Toss account has no provider to sign back in with, so
      // signing out without a recovery key strands the page for good.
      description: IS_TOSS_APP
        ? tr("복구 키를 저장하지 않았다면 이 페이지로 다시 돌아올 수 없어요.")
        : tr("언제든 Google 계정으로 다시 로그인할 수 있어요."),
      confirmLabel: tr("로그아웃"),
      destructive: IS_TOSS_APP,
      onConfirm: () => void confirmLogout(),
    });
  }

  async function confirmLogout() {
    setLoggingOut(true);
    try {
      const services = getFirebaseClientServices();
      if (services) await signOut(services.auth).catch(() => undefined);
      await apiFetch("/api/auth/session", { method: "DELETE" }).catch(
        () => null,
      );
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-rail">
        <BrandLogo />
        <nav aria-label={tr("제작자 메뉴")}>
          <Link className="is-current" href="/home">
            <HomeIcon />
            {tr("내 홈")}
          </Link>
          <Link href="/people">
            <UsersIcon />
            {tr("둘러보기")}
          </Link>
          <Link href={profileHref(profile.username)}>
            <EyeIcon />
            {tr("내 페이지 보기")}
          </Link>
          <Link href="/settings">
            <SparkleIcon />
            {tr("프로필 설정")}
          </Link>
        </nav>
        <div className="dashboard-profile-wrap">
          <button
            type="button"
            className="dashboard-profile"
            aria-haspopup="menu"
            aria-expanded={profileMenuOpen}
            onClick={() => setProfileMenuOpen((open) => !open)}
          >
            <span
              className="dashboard-avatar"
              style={
                profile.photoURL
                  ? {
                      backgroundImage: `url("${profile.photoURL.replace(/["\\]/g, "")}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      color: "transparent",
                    }
                  : undefined
              }
            >
              {!profile.photoURL && profile.displayName.charAt(0).toUpperCase()}
            </span>
            <span>
              <strong>{profile.displayName}</strong>
              <small>@{profile.username}</small>
            </span>
            <MoreIcon />
          </button>
          {profileMenuOpen && (
            <>
              <button
                className="profile-menu-backdrop"
                aria-hidden="true"
                tabIndex={-1}
                onClick={() => setProfileMenuOpen(false)}
              />
              <div className="profile-menu" role="menu">
                <Link
                  href="/settings"
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <SparkleIcon />
                  {tr("프로필 설정")}
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="is-destructive"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  <SignOutIcon />
                  {loggingOut ? tr("로그아웃 중…") : tr("로그아웃")}
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-mobile-header">
          <BrandLogo compact />
          <div className="dashboard-mobile-profile">
            <button
              type="button"
              className="dashboard-avatar"
              style={
                profile.photoURL
                  ? {
                      backgroundImage: `url("${profile.photoURL.replace(/["\\]/g, "")}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      color: "transparent",
                    }
                  : undefined
              }
              aria-label={tr("프로필 메뉴")}
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              onClick={() => setProfileMenuOpen((open) => !open)}
            >
              {!profile.photoURL && profile.displayName.charAt(0).toUpperCase()}
            </button>
            {profileMenuOpen && (
              <>
                <button
                  className="profile-menu-backdrop"
                  aria-hidden="true"
                  tabIndex={-1}
                  onClick={() => setProfileMenuOpen(false)}
                />
                <div className="profile-menu" role="menu">
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <SparkleIcon />
                    {tr("프로필 설정")}
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    className="is-destructive"
                    onClick={handleLogout}
                    disabled={loggingOut}
                  >
                    <SignOutIcon />
                    {loggingOut ? tr("로그아웃 중…") : tr("로그아웃")}
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-welcome">
            <div>
              <div className="studio-language">
                <span className="dashboard-date">MY STUDIO</span>
                <LanguageSwitch />
              </div>
              <h1>
                {profile.displayName}
                {tr("님의 작업실")}
              </h1>
              <p>
                <strong>
                  {apps.length}
                  {tr("개의 앱")}
                </strong>
                {tr("을 한곳에서 관리하고 있어요.")}
              </p>
            </div>
            <div className="dashboard-header-actions">
              <button
                className="button button-primary"
                type="button"
                onClick={openAddSheet}
              >
                <PlusIcon />
                {tr("앱 추가")}
              </button>
              <Link
                className="button button-quiet"
                href={profileHref(profile.username)}
              >
                <EyeIcon />
                {tr("내 페이지 보기")}
              </Link>
              <button
                className="button button-quiet"
                type="button"
                onClick={openShareSheet}
              >
                <CopyIcon />
                {tr("링크 복사")}
              </button>
            </div>
          </section>

          <Link className="neighbor-invite" href="/people">
            {tr("이웃의 방을 방문하고, 마음에 든 앱을 소개해 보세요.")}
            <ArrowRightIcon width={18} />
          </Link>
          <div className="dashboard-overview">
            <section className="dashboard-milestone">
              <span className="milestone-emoji">
                {apps.length >= 3 ? "✦" : "↗"}
              </span>
              <div>
                <span>{apps.length ? "COLLECTION" : "GET STARTED"}</span>
                <strong>
                  {apps.length >= 3
                    ? t(
                        `앱 ${apps.length}개를 모았어요`,
                        `${apps.length} apps in your room`,
                      )
                    : apps.length
                      ? tr("첫 앱을 등록했어요")
                      : tr("첫 앱을 추가해 보세요")}
                </strong>
                <p>
                  {apps.length >= 3
                    ? tr("아이디어가 멋진 컬렉션으로 자라고 있어요.")
                    : apps.length
                      ? tr("이제 다른 사람에게 보여줄 준비가 됐어요.")
                      : tr("링크 하나면 나만의 앱 페이지가 완성돼요.")}
                </p>
              </div>
              <span className="milestone-progress">
                <i
                  style={
                    {
                      "--milestone-progress": `${(Math.min(apps.length, 3) / 3) * 100}%`,
                    } as React.CSSProperties
                  }
                />
                {Math.min(apps.length, 3)} / 3
              </span>
            </section>

            <div className="dashboard-overview-details">
              <section className="stats-grid" aria-label={tr("내 앱 요약")}>
                <article>
                  <span className="stats-icon stats-icon-blue">
                    <SparkleIcon />
                  </span>
                  <span>
                    <small>{tr("등록한 앱")}</small>
                    <strong>
                      {apps.length}
                      <i>{tr("개")}</i>
                    </strong>
                  </span>
                </article>
                <article>
                  <span className="stats-icon stats-icon-mint">
                    <EyeIcon />
                  </span>
                  <span>
                    <small>{tr("앱 열기")}</small>
                    <strong>
                      {totals.clicks}
                      <i>{tr("회")}</i>
                    </strong>
                  </span>
                  {!usingSavedApps && <em>+24</em>}
                </article>
                <article>
                  <span className="stats-icon stats-icon-orange">👏</span>
                  <span>
                    <small>{tr("받은 응원")}</small>
                    <strong>
                      {totals.cheers}
                      <i>{tr("개")}</i>
                    </strong>
                  </span>
                  {!usingSavedApps && <em>+8</em>}
                </article>
              </section>

              <section
                className="dashboard-achievements"
                aria-label={tr("나의 작은 성취")}
              >
                {[
                  ["🎉", tr("첫 앱"), apps.length >= 1],
                  ["👀", tr("첫 열기"), totals.clicks >= 1],
                  ["👏", tr("첫 응원"), totals.cheers >= 1],
                  ["✨", tr("앱 3개"), apps.length >= 3],
                ].map(([emoji, label, completed]) => (
                  <article
                    className={completed ? "is-completed" : ""}
                    key={String(label)}
                  >
                    <span>{String(emoji)}</span>
                    <strong>{String(label)}</strong>
                    {completed ? <CheckIcon /> : <i>·</i>}
                  </article>
                ))}
              </section>
            </div>
          </div>

          <section className="dashboard-apps-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>{tr("내가 만든 앱")}</h2>
                <p>{tr("끌어서 공개 페이지에 보일 순서를 바꿀 수 있어요.")}</p>
              </div>
              <button
                className="button button-quiet"
                type="button"
                onClick={openAddSheet}
              >
                <PlusIcon />
                {tr("새 앱 추가")}
              </button>
            </div>

            <div className="dashboard-app-list">
              {loadStatus === "loading" && (
                <Skeleton className="skeleton-app-card" count={3} />
              )}

              {loadStatus === "error" && (
                <LoadError
                  title={tr("앱 목록을 불러오지 못했어요")}
                  description={tr(
                    "연결을 확인하고 다시 시도해 주세요. 등록한 앱은 그대로 있어요.",
                  )}
                  onRetry={() => setReloadToken((token) => token + 1)}
                />
              )}

              {loadStatus === "ready" && apps.length === 0 && (
                <div className="dashboard-empty-apps">
                  <span>
                    <SparkleIcon />
                  </span>
                  <h3>{tr("아직 등록한 앱이 없어요.")}</h3>
                  <p>
                    {tr("처음 만든 앱 주소를 붙여넣어 보세요.")}
                    <br />
                    {tr("나만의 앱 페이지가 바로 완성됩니다.")}
                  </p>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={openAddSheet}
                  >
                    <PlusIcon />
                    {tr("첫 앱 추가하기")}
                  </button>
                </div>
              )}
              {apps.map((app, index) => (
                <article
                  className={`dashboard-app-row${
                    draggedAppId === app.id ? " is-dragging" : ""
                  }`}
                  key={app.id}
                  onDragOver={(event) => dragOverApp(event, app.id)}
                  onDrop={(event) => event.preventDefault()}
                >
                  <span
                    className="drag-handle"
                    draggable
                    onDragStart={(event) => startDragging(event, app.id)}
                    onDragEnd={finishDragging}
                    title={`${app.name} 끌어서 순서 변경`}
                    aria-label={`${app.name} 끌어서 순서 변경`}
                  >
                    <GripIcon />
                  </span>
                  <AppCover kind={app.cover} compact imageURL={app.imageURL} />
                  <div className="dashboard-app-info">
                    <div>
                      <h3>{app.name}</h3>
                      {app.isFirst && (
                        <span className="first-app-badge">
                          {tr("나의 첫 앱")}
                        </span>
                      )}
                    </div>
                    <p>
                      <span className={`tool-badge tool-badge-${app.toolTone}`}>
                        {app.tool}
                      </span>
                      <span className={`status-pill status-${app.status}`}>
                        <i />
                        {tr(statusLabel[app.status])}
                      </span>
                      {app.health === "unreachable" && (
                        <span className="app-health-warning">
                          <AlertIcon />
                          {tr("링크가 열리지 않아요")}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="dashboard-app-reactions">
                    <span>
                      <EyeIcon /> {app.clicks}
                    </span>
                    <span>👏 {app.cheers}</span>
                  </div>
                  <span
                    className={`published-pill${app.isPublished === false ? " is-hidden" : ""}`}
                  >
                    <i />{" "}
                    {app.isPublished === false ? tr("숨김") : tr("공개 중")}
                  </span>
                  <button
                    className="row-edit-button"
                    type="button"
                    onClick={() => openEditSheet(app)}
                  >
                    {tr("수정")}
                  </button>
                  <div className="row-order-controls">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveApp(index, -1)}
                      aria-label={`${app.name} 위로 이동`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={index === apps.length - 1}
                      onClick={() => moveApp(index, 1)}
                      aria-label={`${app.name} 아래로 이동`}
                    >
                      ↓
                    </button>
                  </div>
                  <button
                    className="row-more-button"
                    type="button"
                    aria-label={`${app.name} 메뉴`}
                    aria-expanded={activeMenu === app.id}
                    onClick={() =>
                      setActiveMenu((current) =>
                        current === app.id ? null : app.id,
                      )
                    }
                  >
                    <MoreIcon />
                  </button>
                  {activeMenu === app.id && (
                    <div className="row-app-menu">
                      <button type="button" onClick={() => openEditSheet(app)}>
                        {tr("수정하기")}
                      </button>
                      <button
                        className="mobile-order-action"
                        type="button"
                        disabled={index === 0}
                        onClick={() => {
                          moveApp(index, -1);
                          setActiveMenu(null);
                        }}
                      >
                        {tr("위로 이동")}
                      </button>
                      <button
                        className="mobile-order-action"
                        type="button"
                        disabled={index === apps.length - 1}
                        onClick={() => {
                          moveApp(index, 1);
                          setActiveMenu(null);
                        }}
                      >
                        {tr("아래로 이동")}
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePublished(app.id)}
                      >
                        {app.isPublished === false
                          ? tr("페이지에 다시 공개")
                          : tr("페이지에서 숨기기")}
                      </button>
                      <button
                        className="is-destructive"
                        type="button"
                        onClick={() => removeApp(app.id, app.name)}
                      >
                        {tr("삭제하기")}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="cross-promo-card" id="cross-promotion">
            <span className="cross-promo-icon">
              <ArrowUpRightIcon />
            </span>
            <div>
              <strong>{tr("내 앱에서 다른 앱들도 소개해보세요")}</strong>
              <p>
                {tr(
                  "AI 코딩 도구에 붙여넣을 버튼 추가 프롬프트를 만들어드려요.",
                )}
              </p>
            </div>
            <button
              className="button button-quiet"
              type="button"
              onClick={copyCrossPromotionPrompt}
            >
              {tr("프롬프트 복사")}
              <ArrowRightIcon />
            </button>
          </section>
        </div>
      </main>

      <MobileBottomNav active="home" username={profile.username} />

      <ConfirmSheet
        request={confirmRequest}
        onClose={() => setConfirmRequest(null)}
      />

      <div
        className={`sheet-scrim${sheetOpen ? " is-visible" : ""}`}
        onClick={closeSheet}
      />
      <section
        ref={addSheetRef}
        className={`add-app-sheet${sheetOpen ? " is-visible" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!sheetOpen}
        aria-labelledby="add-app-sheet-title"
      >
        <div
          className="sheet-handle"
          aria-hidden="true"
          {...addSheetDragHandleProps}
        />
        <div className="sheet-heading">
          <div>
            <span>
              {editingAppId
                ? tr("앱 수정")
                : sheetStep === "url"
                  ? tr("01 / 02 · 앱 주소")
                  : tr("02 / 02 · 소개 확인")}
            </span>
            <h2 id="add-app-sheet-title">
              {sheetStep === "url"
                ? tr("만든 앱 주소를 붙여넣어 주세요.")
                : editingAppId
                  ? tr("앱 정보를 수정해 주세요.")
                  : tr("가져온 정보를 확인해 주세요.")}
            </h2>
            <p>
              {sheetStep === "url"
                ? tr("앱 이름과 이미지는 자동으로 찾아드릴게요.")
                : tr("모든 정보는 직접 바꿀 수 있어요.")}
            </p>
          </div>
          <button type="button" onClick={closeSheet} aria-label={tr("닫기")}>
            ×
          </button>
        </div>
        {sheetStep === "url" ? (
          <>
            <label className="sheet-url-input">
              <ShareIcon />
              <input
                type="url"
                placeholder="https://my-new-app.com"
                value={sheetUrl}
                onChange={(event) => setSheetUrl(event.target.value)}
              />
            </label>
            {sheetError && <p className="sheet-error">{sheetError}</p>}
            <button
              className="button button-primary sheet-submit"
              type="button"
              onClick={inspectSheetUrl}
              disabled={sheetPending}
            >
              {sheetPending ? tr("앱 정보 확인 중…") : tr("앱 정보 가져오기")}
              <ArrowRightIcon />
            </button>
            <p className="sheet-help">
              {tr("정보를 찾지 못해도 직접 입력해서 계속 등록할 수 있어요.")}
            </p>
            <button
              className="sheet-skip-url"
              type="button"
              onClick={() => {
                setSheetStatus("building");
                setSheetStep("details");
                setSheetError("");
              }}
            >
              {tr("아직 주소가 없어요 · 만드는 중인 앱으로 등록")}
            </button>
          </>
        ) : (
          <div className="sheet-details">
            <div className="sheet-cover-picker">
              <label className="sheet-cover-preview sheet-cover-drop">
                {sheetCoverPreview ? (
                  <img
                    src={sheetCoverPreview}
                    alt=""
                    onError={() => {
                      setSheetImageURL(null);
                      setSheetCoverFile(null);
                      setSheetCoverPreview(null);
                    }}
                  />
                ) : (
                  <span>{tr("이미지 없음")}</span>
                )}
                <input
                  className="visually-hidden"
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    chooseSheetCover(event.target.files?.[0])
                  }
                />
              </label>
              <div>
                <strong>{tr("대표 이미지")}</strong>
                <p aria-live="polite">
                  {sheetCoverFile
                    ? tr("새 이미지가 선택됐어요. 저장하면 반영됩니다.")
                    : sheetCoverPreview
                      ? tr(
                          "자동으로 찾은 이미지를 바꾸거나 새 이미지를 올릴 수 있어요.",
                        )
                      : tr(
                          "썸네일을 가져오지 못했어요. 이미지 선택에서 직접 등록해 주세요.",
                        )}
                </p>
                <label className="sheet-cover-button">
                  {sheetCoverFile ? tr("다른 이미지 선택") : tr("이미지 선택")}
                  <input
                    className="visually-hidden"
                    type="file"
                    accept="image/*"
                    onChange={(event) =>
                      chooseSheetCover(event.target.files?.[0])
                    }
                  />
                </label>
              </div>
            </div>
            <label className="field-group">
              <span>{tr("앱 주소")}</span>
              <input
                type="url"
                value={sheetUrl}
                onChange={(event) => setSheetUrl(event.target.value)}
                placeholder="https://my-new-app.com"
              />
            </label>
            <label className="field-group">
              <span>{tr("앱 이름")}</span>
              <input
                value={sheetName}
                onChange={(event) => setSheetName(event.target.value)}
                maxLength={50}
              />
            </label>
            <label className="field-group">
              <span>{tr("한 줄 설명")}</span>
              <textarea
                value={sheetDescription}
                onChange={(event) => setSheetDescription(event.target.value)}
                maxLength={140}
                rows={3}
              />
            </label>
            <div className="sheet-detail-grid">
              <label className="field-group">
                <span>{tr("만든 도구")}</span>
                <select
                  value={sheetTool}
                  onChange={(event) => setSheetTool(event.target.value)}
                >
                  {Object.entries(TOOL_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-group">
                <span>{tr("현재 상태")}</span>
                <select
                  value={sheetStatus}
                  onChange={(event) =>
                    setSheetStatus(
                      event.target.value as "live" | "building" | "paused",
                    )
                  }
                >
                  <option value="live">{tr("지금 사용할 수 있어요")}</option>
                  <option value="building">{tr("아직 만들고 있어요")}</option>
                  <option value="paused">{tr("잠시 쉬고 있어요")}</option>
                </select>
              </label>
            </div>
            {sheetTool === "other" && (
              <label className="field-group">
                <span>{tr("도구 이름")}</span>
                <input
                  value={sheetCustomToolName}
                  onChange={(event) =>
                    setSheetCustomToolName(event.target.value)
                  }
                  maxLength={30}
                  placeholder={tr("사용한 도구를 입력해 주세요")}
                />
              </label>
            )}
            <label className="publish-choice">
              <span>
                <strong>{tr("내 페이지에 공개")}</strong>
                <small>{tr("끄면 나만 홈에서 볼 수 있어요.")}</small>
              </span>
              <input
                type="checkbox"
                checked={sheetPublished}
                onChange={(event) => setSheetPublished(event.target.checked)}
              />
              <i aria-hidden="true" />
            </label>
            {sheetError && <p className="sheet-error">{sheetError}</p>}
            <div className="sheet-detail-actions">
              {!editingAppId && (
                <button
                  className="button button-quiet"
                  type="button"
                  onClick={() => setSheetStep("url")}
                  disabled={sheetPending}
                >
                  {tr("주소 다시 입력")}
                </button>
              )}
              <button
                className="button button-primary"
                type="button"
                onClick={saveSheetApp}
                disabled={sheetPending}
              >
                {sheetPending
                  ? tr("저장하는 중…")
                  : editingAppId
                    ? tr("수정 내용 저장")
                    : tr("내 페이지에 추가")}
                <CheckIcon />
              </button>
            </div>
          </div>
        )}
      </section>

      <ShareProfileSheet
        key={shareSession}
        open={shareOpen}
        username={profile.username}
        displayName={profile.displayName}
        profileUrl={shareProfileUrl}
        onClose={() => setShareOpen(false)}
        onNotice={showToast}
        onCrossPromotion={openCrossPromotion}
      />

      <div
        className={`copy-toast${toastMessage ? " is-visible" : ""}`}
        role="status"
      >
        <span>
          <CheckIcon />
        </span>
        {toastMessage}
        <CopyIcon />
      </div>
    </div>
  );
}
