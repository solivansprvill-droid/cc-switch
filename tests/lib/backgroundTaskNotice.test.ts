import { beforeEach, describe, expect, it, vi } from "vitest";

const warning = vi.fn();
const success = vi.fn();
const checkUpdates = vi.fn(async () => {});
const getModelsDevSyncConfig = vi.fn();
const saveModelsDevSyncConfig = vi.fn();

vi.mock("@/lib/toast", () => ({
  toast: { warning, success, error: vi.fn() },
}));
vi.mock("@/lib/api/usage", () => ({
  usageApi: { getModelsDevSyncConfig, saveModelsDevSyncConfig },
}));
vi.mock("@/lib/api/settings", () => ({ settingsApi: { checkUpdates } }));

async function load() {
  vi.resetModules();
  return import("@/lib/backgroundTaskNotice");
}

type Options = {
  action: { label: string; onClick: () => void };
  cancel?: { onClick: () => void };
  description: string;
};
const lastOptions = () => warning.mock.calls.at(-1)?.[1] as Options;

describe("notifyBackgroundTaskFailed", () => {
  beforeEach(() => {
    warning.mockReset();
    success.mockReset();
    checkUpdates.mockClear();
    getModelsDevSyncConfig.mockReset();
    saveModelsDevSyncConfig.mockReset();
    localStorage.clear();
  });

  it("names the failed task and shows each task at most once per launch", async () => {
    const { notifyBackgroundTaskFailed } = await load();
    notifyBackgroundTaskFailed("updateCheck", new Error("offline"));
    notifyBackgroundTaskFailed("updateCheck", new Error("offline"));
    notifyBackgroundTaskFailed(
      "modelsDevSync",
      new Error(
        "error sending request for url (https://api.github.com/repos/solivansprvill-droid/cc-switch/releases/latest)",
      ),
    );

    const { default: i18n } = await import("@/i18n");
    expect(warning.mock.calls.map((call) => call[0])).toEqual([
      i18n.t("backgroundTask.updateCheckFailed.title"),
      i18n.t("backgroundTask.modelsDevSyncFailed.title"),
    ]);
    // 连接层失败的原文换成一句话
    expect(lastOptions().description).toContain(
      i18n.t("backgroundTask.networkError"),
    );
    expect(lastOptions().description).not.toContain("offline");
  });

  it("only opens the release page after the user clicks the fallback", async () => {
    const { notifyBackgroundTaskFailed } = await load();
    notifyBackgroundTaskFailed("updateCheck", "HTTP 403");
    const { default: i18n } = await import("@/i18n");
    expect(lastOptions().action.label).toBe(i18n.t("dbUpgrade.openReleases"));
    expect(checkUpdates).not.toHaveBeenCalled();
    lastOptions().action.onClick();
    expect(checkUpdates).toHaveBeenCalledTimes(1);
  });

  it("stays quiet in later launches after the user mutes the update check", async () => {
    const first = await load();
    first.notifyBackgroundTaskFailed("updateCheck", "offline");
    lastOptions().cancel?.onClick();

    const next = await load();
    next.notifyBackgroundTaskFailed("updateCheck", "offline");
    expect(warning).toHaveBeenCalledTimes(1);
  });

  it("turns off models.dev auto sync from the notice", async () => {
    const config = {
      autoSyncEnabled: true,
      includeCommonModels: true,
      selectedModelKeys: ["a"],
      excludedCommonModelKeys: [],
      lastSyncAt: null,
      lastSyncError: null,
    };
    getModelsDevSyncConfig.mockResolvedValue({ config, configPath: "/x" });
    saveModelsDevSyncConfig.mockResolvedValue(undefined);

    const { notifyBackgroundTaskFailed } = await load();
    notifyBackgroundTaskFailed("modelsDevSync", "offline", {
      source: "modelinfo.dev",
    });
    expect(lastOptions().description).toContain("modelinfo.dev");
    lastOptions().action.onClick();

    await vi.waitFor(() => expect(success).toHaveBeenCalled());
    expect(saveModelsDevSyncConfig).toHaveBeenCalledWith({
      ...config,
      autoSyncEnabled: false,
    });
  });
});
