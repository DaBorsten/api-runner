import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { CheckCircle, Download, RefreshCw, X, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFocusTrap } from "../hooks/useFocusTrap";
import type { ThemeMode } from "../hooks/useTheme";
import { SegmentedControl } from "./SegmentedControl";

type UpdateStatus = "idle" | "checking" | "up-to-date" | "available" | "error";

const RELEASES_URL = "https://github.com/DaBorsten/api-runner/releases/latest";

interface SettingsPopupProps {
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  onClose: () => void;
}

export function SettingsPopup({
  theme,
  onThemeChange,
  onClose,
}: SettingsPopupProps) {
  const { t, i18n } = useTranslation();
  const overlayRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const THEME_OPTIONS: { value: ThemeMode; label: string }[] = useMemo(
    () => [
      { value: "light", label: t("theme_light") },
      { value: "dark", label: t("theme_dark") },
      { value: "system", label: t("theme_system") },
    ],
    [t],
  );

  const LANG_OPTIONS = useMemo(
    () => [
      { value: "de", label: t("langGerman") },
      { value: "en", label: t("langEnglish") },
    ],
    [t],
  );

  const [version, setVersion] = useState("");
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>("idle");
  const [okLeaving, setOkLeaving] = useState(false);
  // Skip the text blur-in on first render, only animate after a check.
  const [hasChecked, setHasChecked] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [pendingUpdate, setPendingUpdate] = useState<Update | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  // deb/rpm koennen sich nicht selbst ersetzen -> nur Link auf die Release-Seite
  const [canSelfUpdate, setCanSelfUpdate] = useState(true);

  useEffect(() => {
    invoke<boolean>("can_self_update")
      .then(setCanSelfUpdate)
      .catch((e) => {
        console.error("Failed to query self-update capability:", e);
      });
  }, []);

  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(onClose, 180);
  }, [onClose]);

  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch((e) => {
        console.error("Failed to get app version:", e);
      });
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleClose]);

  useFocusTrap(popupRef, !isClosing);

  // Up-to-date state shows briefly inside the button, then reverts.
  useEffect(() => {
    if (updateStatus !== "up-to-date") return;
    const leave = setTimeout(() => setOkLeaving(true), 3000);
    const reset = setTimeout(() => {
      setOkLeaving(false);
      setUpdateStatus("idle");
      setStatusMsg("");
    }, 3250); // 3000 + exit animation duration
    return () => {
      clearTimeout(leave);
      clearTimeout(reset);
    };
  }, [updateStatus]);

  async function handleCheckForUpdates() {
    setHasChecked(true);
    setOkLeaving(false);
    setUpdateStatus("checking");
    setStatusMsg("");
    setPendingUpdate(null);
    try {
      const update = await check();
      if (update) {
        setUpdateStatus("available");
        setStatusMsg(t("updateAvailable", { version: update.version }));
        setPendingUpdate(update);
      } else {
        setUpdateStatus("up-to-date");
        setStatusMsg(t("upToDate"));
      }
    } catch (err) {
      setUpdateStatus("error");
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMsg(`${t("updateFailed")}: ${msg}`);
      console.error("[updater]", err);
    }
  }

  async function handleInstall() {
    if (!pendingUpdate) return;
    if (!canSelfUpdate) {
      await openUrl(RELEASES_URL);
      return;
    }
    setIsInstalling(true);
    setDownloadProgress(0);
    try {
      const progress = { downloaded: 0, total: 0 };
      await pendingUpdate.downloadAndInstall((event) => {
        if (event.event === "Started")
          progress.total = event.data.contentLength ?? 0;
        else if (event.event === "Progress") {
          progress.downloaded += event.data.chunkLength;
          if (progress.total > 0)
            setDownloadProgress(
              Math.round((progress.downloaded / progress.total) * 100),
            );
        }
      });
      await relaunch();
    } catch (err) {
      setUpdateStatus("error");
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMsg(`${t("installFailed")}: ${msg}`);
      console.error("[updater install]", err);
      setIsInstalling(false);
      setDownloadProgress(null);
    }
  }

  return (
    <div
      className={`sp-overlay${isClosing ? " sp-overlay--closing" : ""}`}
      ref={overlayRef}
      onClick={(e) => {
        if (e.target === overlayRef.current) handleClose();
      }}
    >
      <div className="sp-popup" ref={popupRef}>
        {/* Header */}
        <div className="sp-header">
          <span className="sp-title">{t("settings")}</span>
          <button className="sp-close" onClick={handleClose} title={t("close")}>
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="sp-body">
          {/* Theme row */}
          <div className="sp-row">
            <div className="sp-row-left">
              <span className="sp-row-label">{t("appearance")}</span>
              <span className="sp-row-desc">{t("appearanceDesc")}</span>
            </div>
            <SegmentedControl
              options={THEME_OPTIONS}
              value={theme}
              onChange={onThemeChange}
            />
          </div>

          {/* Divider */}
          <div className="sp-divider" />

          {/* Language row */}
          <div className="sp-row">
            <div className="sp-row-left">
              <span className="sp-row-label">{t("language")}</span>
              <span className="sp-row-desc">{t("languageDesc")}</span>
            </div>
            <SegmentedControl
              options={LANG_OPTIONS}
              value={i18n.language}
              onChange={(lng) => void i18n.changeLanguage(lng)}
            />
          </div>

          {/* Divider */}
          <div className="sp-divider" />

          {/* Version row */}
          <div className="sp-row">
            <div className="sp-row-left">
              <span className="sp-row-label">{t("version")}</span>
              <span className="sp-row-desc">API Runner</span>
            </div>
            <span className="sp-version-badge">{version || "…"}</span>
          </div>
        </div>

        {/* Footer — update button */}
        <div className="sp-footer">
          {!isInstalling && updateStatus !== "available" && (
            <button
              className="sp-update-btn"
              onClick={() => void handleCheckForUpdates()}
              disabled={updateStatus === "checking"}
            >
              {updateStatus === "up-to-date" ? (
                <CheckCircle
                  size={13}
                  className={`sp-ok-icon ${okLeaving ? "sp-slide-out" : "sp-slide-in"}`}
                />
              ) : (
                <RefreshCw
                  size={13}
                  className={updateStatus === "checking" ? "sp-spin" : ""}
                />
              )}
              <span
                key={updateStatus}
                aria-live="polite"
                className={
                  okLeaving
                    ? "sp-blur-out"
                    : hasChecked
                      ? "sp-blur-in"
                      : ""
                }
              >
                {updateStatus === "checking"
                  ? t("checking")
                  : updateStatus === "up-to-date"
                    ? t("upToDate")
                    : t("checkForUpdates")}
              </span>
            </button>
          )}
          {updateStatus === "available" && !isInstalling && (
            <button
              className="sp-update-btn sp-update-btn--available"
              onClick={() => void handleInstall()}
            >
              <Download size={13} />
              {canSelfUpdate ? t("installNow") : t("openDownloadPage")}
            </button>
          )}

          {isInstalling && (
            <div className="sp-progress-wrap">
              <div className="sp-progress-bar">
                <div
                  className="sp-progress-fill"
                  style={{ width: `${downloadProgress ?? 0}%` }}
                />
              </div>
              <span className="sp-progress-label">
                {downloadProgress ?? 0}%
              </span>
            </div>
          )}

          {statusMsg && !isInstalling && updateStatus !== "up-to-date" && (
            <div className={`sp-status sp-status--${updateStatus}`}>
              {updateStatus === "error" && <XCircle size={13} />}
              {updateStatus === "available" && <Download size={13} />}
              <span>{statusMsg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
