import { afterEach, describe, expect, it, vi } from "vitest";
import { linkIconSvg } from "../src/lib/icons.js";

// Start of the icon's path data, so a wrong icon fails the match.
const GITHUB_PATH = 'd="M12 .297c-6.63 0-12 5.373-12 12';

describe("linkIconSvg", () => {
  afterEach(() => vi.restoreAllMocks());

  it("renders the named icon", async () => {
    expect(await linkIconSvg({ id: "github", icon: "SiGithub" })).toContain(GITHUB_PATH);
  });

  it("takes Fa names from fa6, not fa", async () => {
    // FaXTwitter exists only in fa6.
    expect(await linkIconSvg({ id: "x", icon: "FaXTwitter" })).toMatch(/^<svg/);
  });

  it("renders at 1em so the wrapper font size controls it", async () => {
    expect(await linkIconSvg({ id: "email", icon: "MdEmail" })).toMatch(/height="1em" width="1em"/);
  });

  it.each([
    [{ id: "github" }, 'missing "icon"'],
    [{ id: "github", icon: "MdNope" }, 'named "MdNope"'],
    [{ id: "github", icon: "XyGithub" }, 'named "XyGithub"'],
    [{ id: "github", icon: "github" }, 'named "github"'],
    [{ id: "github", icon: 42 }, 'named "42"'],
  ])("returns null and warns for %o", async (link, message) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await linkIconSvg(link)).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(message));
  });
});
