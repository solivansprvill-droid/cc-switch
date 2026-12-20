import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SHOPS } from "@/config/shops";
import { ApiKeySection } from "@/components/providers/forms/shared/ApiKeySection";

const { openExternal } = vi.hoisted(() => ({
  openExternal: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/lib/api", () => ({ settingsApi: { openExternal } }));

const { copyText } = vi.hoisted(() => ({
  copyText: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/lib/clipboard", () => ({ copyText }));

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/toast", () => ({ toast }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function renderSection(
  props: Partial<React.ComponentProps<typeof ApiKeySection>> = {},
) {
  return render(
    <ApiKeySection
      value=""
      onChange={() => {}}
      category="third_party"
      shouldShowLink
      websiteUrl="https://example.com/keys"
      partnerPromotionKey="kimi"
      {...props}
    />,
  );
}

describe("ApiKeySection", () => {
  it("keeps the key console separate and opens both shops without sending form data", async () => {
    openExternal.mockClear();
    renderSection({ value: "user-key", hint: "Keep this hint" });

    expect(
      screen.getByRole("link", { name: /providerForm\.getApiKey/ }),
    ).toHaveAttribute("href", "https://example.com/keys");
    expect(screen.getByText("Keep this hint")).toBeVisible();
    for (const { name, url } of SHOPS) {
      const shop = screen.getByRole("link", { name });
      expect(shop).toHaveAttribute("href", url);
      await userEvent.click(shop);
      expect(openExternal).toHaveBeenCalledWith(url);
    }
    expect(openExternal).toHaveBeenCalledTimes(2);
  });

  it("opens the API Key website via settingsApi.openExternal", async () => {
    openExternal.mockClear();
    renderSection();

    const link = screen.getByRole("link", { name: /providerForm\.getApiKey/ });
    expect(link).not.toHaveAttribute("target");
    await userEvent.click(link);

    expect(openExternal).toHaveBeenCalledWith("https://example.com/keys");
  });

  it("hides the shops on official login forms", () => {
    renderSection({ category: "official", shouldShowLink: false });
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("does not present a relay home page as a key console", () => {
    renderSection({
      partnerPromotionKey: undefined,
      websiteUrl: "https://relay.example/",
    });
    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual(SHOPS.map(({ url }) => url));
  });

  it("turns off autocorrect and auto-capitalization on the key input", () => {
    const { container } = renderSection({ value: "sk-test" });
    const input = container.querySelector("input");

    expect(input).toHaveAttribute("autocorrect", "off");
    expect(input).toHaveAttribute("autocapitalize", "off");
    expect(input).toHaveAttribute("spellcheck", "false");
  });

  it("copies the whole key from the label row", async () => {
    copyText.mockClear();
    renderSection({ value: "sk-abcdef1234567890" });

    await userEvent.click(screen.getByRole("button", { name: /common\.copy/ }));

    expect(copyText).toHaveBeenCalledWith("sk-abcdef1234567890");
  });

  it("copies the trimmed key, matching what forms save", async () => {
    copyText.mockClear();
    renderSection({ value: "  sk-abcdef1234567890\n" });

    await userEvent.click(screen.getByRole("button", { name: /common\.copy/ }));

    expect(copyText).toHaveBeenCalledWith("sk-abcdef1234567890");
  });

  it("hides the copy button while the key is empty", () => {
    renderSection({ value: "" });

    expect(
      screen.queryByRole("button", { name: /common\.copy/ }),
    ).not.toBeInTheDocument();
  });

  it("shows the failure toast when copying fails", async () => {
    copyText.mockRejectedValueOnce(new Error("clipboard denied"));
    toast.error.mockClear();
    renderSection({ value: "sk-abcdef1234567890" });

    await userEvent.click(screen.getByRole("button", { name: /common\.copy/ }));

    expect(toast.error).toHaveBeenCalledWith("apiKeyInput.copyFailed");
  });

  it("hides the copy button when the input is disabled", () => {
    renderSection({ value: "sk-abcdef1234567890", category: "official" });

    expect(
      screen.queryByRole("button", { name: /common\.copy/ }),
    ).not.toBeInTheDocument();
  });

  it("hides the copy button when the key is whitespace only", () => {
    renderSection({ value: "   " });

    expect(
      screen.queryByRole("button", { name: /common\.copy/ }),
    ).not.toBeInTheDocument();
  });
});
