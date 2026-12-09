import { describe, expect, it } from "vitest";
import { isValidEmail, PASSWORD_RULES, passwordIsStrong, returnUrl } from "./authRules";

describe("isValidEmail", () => {
  it.each(["a@b.co", "  name@example.com  "])("accepts %s", (value) => {
    expect(isValidEmail(value)).toBe(true);
  });

  it.each(["", "plain", "a@b", "a @b.co"])("rejects %s", (value) => {
    expect(isValidEmail(value)).toBe(false);
  });
});

describe("password rules", () => {
  it("needs length, a number and mixed case", () => {
    expect(passwordIsStrong("Contract1")).toBe(true);
    expect(passwordIsStrong("Short1")).toBe(false);
    expect(passwordIsStrong("nouppercase1")).toBe(false);
    expect(passwordIsStrong("NoNumbersHere")).toBe(false);
  });

  it("reports each rule separately for the checklist", () => {
    const met = PASSWORD_RULES.filter((rule) => rule.test("abcdefgh")).map((rule) => rule.id);
    expect(met).toEqual(["len"]);
  });
});

describe("returnUrl", () => {
  it("is the current page without query or hash", () => {
    window.history.replaceState(null, "", "/workspace?code=1#x");
    expect(returnUrl()).toBe(`${window.location.origin}/workspace`);
    window.history.replaceState(null, "", "/");
  });
});
