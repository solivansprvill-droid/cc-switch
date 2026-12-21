import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AboutSection } from "@/components/settings/AboutSection";
import { toast } from "@/lib/toast";

const update = vi.hoisted(() => ({
  hasUpdate: false,
  updateInfo: null as {
    currentVersion: string;
    availableVersion: string;
  } | null,
  isChecking: false,
  autoUpdateSupported: true,
  autoUpdateDownloading: false,
  readyUpdate: null as { version: string } | null,
  checkUpdate: vi.fn(async () => false),
  resetDismiss: vi.fn(),
  refreshAutoUpdate: vi.fn(async () => {}),
  startAutoDownload: vi.fn(async () => {}),
}));

const api = vi.hoisted(() => ({
  installUpdateAndRestart: vi.fn(async () => true),
  openPortableUpdateDownload: vi.fn(async () => {}),
  checkUpdates: vi.fn(async () => {}),
  openExternal: vi.fn(async () => {}),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { version?: string }) =>
      options?.version !== undefined ? `${key}:${options.version}` : key,
  }),
}));

vi.mock("@/contexts/UpdateContext", () => ({
  useUpdate: () => update,
}));

vi.mock("@/lib/api", () => ({
  settingsApi: api,
  providersApi: { updateTrayMenu: vi.fn(async () => {}) },
}));

vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/WhatsNewDialog", () => ({
  WhatsNewDialog: () => null,
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: vi.fn(async () => "4.0.59"),
}));

const AVAILABLE = {
  currentVersion: "4.0.59",
  availableVersion: "9.9.9",
};

async function renderAbout(autoUpdateEnabled = false) {
  render(
    <AboutSection isPortable={false} autoUpdateEnabled={autoUpdateEnabled} />,
  );
  await screen.findByText("common.version v4.0.59");
}

describe("AboutSection update button", () => {
  beforeEach(() => {
    update.hasUpdate = false;
    update.updateInfo = null;
    update.isChecking = false;
    update.autoUpdateSupported = true;
    update.autoUpdateDownloading = false;
    update.readyUpdate = null;
    update.checkUpdate.mockResolvedValue(false);
  });

  it("disables the button and shows download status during auto download", async () => {
    update.hasUpdate = true;
    update.updateInfo = AVAILABLE;
    update.autoUpdateDownloading = true;
    await renderAbout(true);

    const button = screen.getByRole("button", {
      name: "autoUpdate.downloadingInline",
    });
    expect(button).toBeDisabled();
    // 按钮和说明行显示同一句文案
    expect(screen.getAllByText("autoUpdate.downloadingInline")).toHaveLength(2);

    fireEvent.click(button);
    expect(api.installUpdateAndRestart).not.toHaveBeenCalled();
    expect(update.checkUpdate).not.toHaveBeenCalled();
  });

  it("opens the fork download page instead of installing unsigned updates", async () => {
    update.hasUpdate = true;
    update.updateInfo = AVAILABLE;
    await renderAbout();

    const button = screen.getByRole("button", {
      name: "settings.updateTo:9.9.9",
    });
    expect(button).toBeEnabled();

    await userEvent.click(button);
    expect(api.checkUpdates).toHaveBeenCalledTimes(1);
    expect(api.installUpdateAndRestart).not.toHaveBeenCalled();
    expect(update.resetDismiss).toHaveBeenCalled();
  });

  it("disables the button while checking for updates", async () => {
    update.isChecking = true;
    await renderAbout();

    expect(
      screen.getByRole("button", { name: "settings.checking" }),
    ).toBeDisabled();
  });

  it("runs an update check when no update is pending", async () => {
    await renderAbout();

    await userEvent.click(
      screen.getByRole("button", { name: "settings.checkForUpdates" }),
    );
    expect(update.checkUpdate).toHaveBeenCalledTimes(1);
  });

  it("can open Releases without waiting for an API check or downloading anything", async () => {
    update.isChecking = true;
    await renderAbout();
    expect(api.checkUpdates).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("button", { name: "dbUpgrade.openReleases" }),
    );
    expect(api.checkUpdates).toHaveBeenCalledTimes(1);
    expect(update.checkUpdate).not.toHaveBeenCalled();
    expect(api.installUpdateAndRestart).not.toHaveBeenCalled();
  });

  it.each(["HTTP 403", "offline"])(
    "offers a manual fallback after %s without automatically opening the browser",
    async (message) => {
      update.checkUpdate.mockRejectedValueOnce(new Error(message));
      await renderAbout();
      await userEvent.click(
        screen.getByRole("button", { name: "settings.checkForUpdates" }),
      );
      expect(api.checkUpdates).not.toHaveBeenCalled();
      expect(api.openExternal).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledWith(
        "settings.checkUpdateFailed",
        expect.objectContaining({
          action: {
            label: "dbUpgrade.openReleases",
            onClick: expect.any(Function),
          },
        }),
      );
      const action = vi.mocked(toast.error).mock.calls.at(-1)?.[1]?.action;
      if (!action || typeof action !== "object" || !("onClick" in action)) {
        throw new Error("Missing release action");
      }
      action.onClick({} as React.MouseEvent<HTMLButtonElement>);
      expect(api.checkUpdates).toHaveBeenCalledTimes(1);
      expect(api.installUpdateAndRestart).not.toHaveBeenCalled();
    },
  );

  it("shows an error if the system cannot open the release page", async () => {
    api.checkUpdates.mockRejectedValueOnce(new Error("Browser unavailable"));
    await renderAbout();
    await userEvent.click(
      screen.getByRole("button", { name: "dbUpgrade.openReleases" }),
    );
    expect(toast.error).toHaveBeenCalledWith(
      "settings.openReleaseNotesFailed",
      expect.objectContaining({ description: "Browser unavailable" }),
    );
  });

  it("shows both stores, attribution, the license and a selectable QQ contact", async () => {
    await renderAbout();
    expect(screen.getByText("AI配置切换器")).toBeVisible();
    expect(screen.getByText("基于 CC Switch 开源项目修改")).toBeVisible();
    expect(screen.getByText(/QQ：1211650425/)).toBeVisible();
    expect(screen.getByText(/MIT License · Copyright/)).toBeVisible();
    for (const [name, url] of [
      ["人工智能小铺", "https://wzyp.cn/shop/86CA7TA7"],
      ["人工智能小铺2", "https://www.16688.com.cn/shop/X8888"],
      ["settings.github", "https://github.com/solivansprvill-droid/cc-switch"],
      [
        "settings.officialWebsite",
        "https://ai-config-switcher.malehaamshf.workers.dev",
      ],
    ]) {
      await userEvent.click(screen.getByRole("button", { name }));
      expect(api.openExternal).toHaveBeenLastCalledWith(url);
    }
  });
});
