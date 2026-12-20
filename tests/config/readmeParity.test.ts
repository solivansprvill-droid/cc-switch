import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// README 是整页文档，没有逐句回退：哪份漏改了，读者就看到一份半新半旧的页面。
// 逐个核对章节、语言导航、产品链接、安装包和常见问题。
const ROOT = path.resolve(__dirname, "../..");

const READMES = [
  ["README.md", "English"],
  ["README_ZH.md", "简体中文"],
  ["README_ZH-TW.md", "繁體中文"],
  ["README_JA.md", "日本語"],
  ["README_KO.md", "한국어"],
  ["README_TR.md", "Türkçe"],
  ["README_RU.md", "Русский"],
  ["README_DE.md", "Deutsch"],
] as const;

const REPOSITORY = "https://github.com/solivansprvill-droid/cc-switch";
const SITE = "https://ai-config-switcher.malehaamshf.workers.dev";
const SHOPS = [
  ["人工智能小铺", "https://wzyp.cn/shop/86CA7TA7"],
  ["人工智能小铺2", "https://www.16688.com.cn/shop/X8888"],
] as const;

const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

const headingLevels = (text: string) =>
  [...text.matchAll(/^(#{1,4}) /gm)].map((m) => m[1].length);

const htmlLinks = (text: string) =>
  [...text.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);

const version = JSON.parse(read("package.json")).version as string;
const packages = [
  "Windows-x64.msi",
  "Windows-x64-Portable.zip",
  "macOS-universal.dmg",
  "Linux-x86_64.deb",
  "Linux-x86_64.rpm",
  "Linux-x86_64.AppImage",
].map((suffix) => `AI-Config-Switcher-v${version}-${suffix}`);

const english = read("README.md");

describe.each(READMES)("%s", (file) => {
  it("exists", () => {
    expect(existsSync(path.join(ROOT, file))).toBe(true);
  });

  const text = existsSync(path.join(ROOT, file)) ? read(file) : "";

  it("links every other README from its language switcher", () => {
    const switcher = text
      .split("\n")
      .find(
        (line) => line.includes("(CHANGELOG.md)") && line.includes("README"),
      );
    expect(switcher, "language switcher line").toBeDefined();
    for (const [other, name] of READMES) {
      if (other === file) {
        expect(switcher).toContain(name);
        expect(switcher).not.toContain(`(${other})`);
      } else {
        expect(switcher).toContain(`[${name}](${other})`);
      }
    }
  });

  it("keeps the same heading structure as the English README", () => {
    expect(headingLevels(text)).toEqual(headingLevels(english));
  });

  it("links exactly the two stores in the contact section", () => {
    const contact = text.split(/^## /m)[1];
    const links = [...contact.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(
      ([, label, url]) => [label, url],
    );
    expect(links).toEqual(SHOPS);
    expect(contact).toContain("QQ: 1211650425");
  });

  it("shows the product, website, repository and license", () => {
    expect(text).toMatch(/^# AI配置切换器$/m);
    expect(text).toContain('src="src/assets/icons/logo.svg"');
    expect(text).toContain(`](${SITE})`);
    expect(text).toContain(`](${REPOSITORY})`);
    expect(text).toContain(`](${REPOSITORY}/releases/latest)`);
    expect(text).toContain("CC Switch");
    expect(text).toContain("[MIT](LICENSE)");
  });

  it("links each package and checksum file from the same release", () => {
    const assets = [...packages, "SHA256SUMS"];
    const prefix = `${REPOSITORY}/releases/download/v${version}/`;
    for (const asset of assets) {
      expect(text).toContain(`[${asset}](${prefix}${asset})`);
    }
    const allowed = new Set([
      SITE,
      ...SHOPS.map(([, url]) => url),
      REPOSITORY,
      `${REPOSITORY}/releases/latest`,
      ...assets.map((asset) => prefix + asset),
    ]);
    for (const [, link] of text.matchAll(/\]\((https?:\/\/[^)]+)\)/g)) {
      expect(allowed.has(link), link).toBe(true);
    }
  });

  it("keeps the complete feature matrix and FAQ", () => {
    const rows = (doc: string) =>
      [...doc.matchAll(/^\| ([^|]+?) \|(?:[^|]*\|){9}$/gm)]
        .map(([, name]) => name.trim().replace(/^\[([^\]]+)\]\([^)]+\)$/, "$1"))
        .slice(2);
    expect(rows(text)).toEqual(rows(english));
    expect(rows(text).length).toBeGreaterThanOrEqual(19);
    const questions = (text.match(/^<details>$/gm) ?? []).length;
    expect(questions).toBeGreaterThanOrEqual(15);
    expect(questions).toEqual((english.match(/^<details>$/gm) ?? []).length);
    expect(text.match(/^<\/details>$/gm)).toHaveLength(questions);
  });

  it("keeps every HTML link and image in the same order as the English README", () => {
    expect(htmlLinks(text)).toEqual(htmlLinks(english));
  });
});
