import { describe, expect, it } from "vitest";
import { buildDescription } from "../src/lib/meta.js";

const links = [{ label: "github" }, { label: "email" }];

describe("buildDescription", () => {
  it("ends the bio with a period and lists link labels", () => {
    expect(buildDescription("Watches too many movies", links, "[ bio missing ]")).toBe(
      "Watches too many movies. github, email in one terminal.",
    );
  });

  it.each(["Done.", "Really?", "Still building..."])("keeps existing end punctuation in %s", (bio) => {
    expect(buildDescription(bio, null, "[ bio missing ]")).toBe(bio);
  });

  it("uses the missing-bio text as is when the bio did not load", () => {
    expect(buildDescription(null, links, "[ bio missing ]")).toBe(
      "[ bio missing ] github, email in one terminal.",
    );
  });

  it.each([null, { error: "not found" }, []])("leaves out links when the list is %j", (bad) => {
    expect(buildDescription("Hi", bad, "[ bio missing ]")).toBe("Hi.");
  });
});
