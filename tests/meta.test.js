import { describe, expect, it } from "vitest";
import { buildDescription } from "../src/lib/meta.js";

const links = [{ label: "github" }, { label: "email" }];
const MISSING = "(no bio)";

describe("buildDescription", () => {
  it("ends the bio with a period and lists link labels", () => {
    expect(buildDescription("Watches too many movies", links, MISSING)).toBe(
      "Watches too many movies. github, email in one terminal.",
    );
  });

  it.each(["Done.", "Really?", "Hello!", "Still building..."])("keeps existing end punctuation in %s", (bio) => {
    expect(buildDescription(bio, null, MISSING)).toBe(bio);
  });

  // An empty BIO_URL response is trimmed to "".
  it.each([[null], [""]])("uses the missing-bio text as is when the bio is %j", (bio) => {
    expect(buildDescription(bio, links, MISSING)).toBe("(no bio) github, email in one terminal.");
  });

  it.each([
    ["no links", null],
    ["an error object", { error: "not found" }],
    ["an empty list", []],
  ])("leaves out links when LINKS_URL returns %s", (_, bad) => {
    expect(buildDescription("Hi", bad, MISSING)).toBe("Hi.");
  });
});
