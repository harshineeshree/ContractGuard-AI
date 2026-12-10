import { afterEach, describe, expect, it } from "vitest";
import {
  authErrorMessage,
  cleanAuthParamsFromUrl,
  isEmailNotConfirmed,
  readLinkError,
} from "./authMessages";

describe("isEmailNotConfirmed", () => {
  it.each([
    [{ code: "email_not_confirmed" }, true],
    [{ message: "Email not confirmed" }, true],
    [{ code: "invalid_credentials" }, false],
    [null, false],
  ])("%o → %s", (error, expected) => {
    expect(isEmailNotConfirmed(error)).toBe(expected);
  });
});

describe("authErrorMessage", () => {
  it.each([
    [{ code: "invalid_credentials" }, "don't match an account"],
    [{ message: "Invalid login credentials" }, "don't match an account"],
    [{ code: "email_not_confirmed" }, "Confirm your email first"],
    [{ code: "user_already_exists" }, "already exists"],
    [{ message: "User already registered" }, "already exists"],
    [{ code: "weak_password" }, "stronger password"],
    [{ code: "same_password" }, "haven't used"],
    [{ code: "over_email_send_rate_limit" }, "Too many attempts"],
    [{ message: "email rate limit exceeded" }, "Too many attempts"],
    [{ code: "signup_disabled" }, "can't be created"],
    [{ message: "Failed to fetch" }, "Can't reach the sign-in service"],
    [{ message: "something odd" }, "Something went wrong"],
    [null, "Something went wrong"],
  ])("explains %o", (error, phrase) => {
    expect(authErrorMessage(error)).toContain(phrase);
  });
});

describe("email link errors in the address bar", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("returns nothing for a normal address", () => {
    window.history.replaceState(null, "", "/?tab=1");
    expect(readLinkError()).toBeNull();
  });

  it("explains an expired link from the hash", () => {
    window.history.replaceState(null, "", "/#error=access_denied&error_code=otp_expired");
    expect(readLinkError()).toContain("expired");
  });

  it("explains other failed links from the query", () => {
    window.history.replaceState(null, "", "/?error=server_error&error_description=boom");
    expect(readLinkError()).toBe("That sign-in link didn't work. Try again below.");
  });

  it("removes sign-in codes from the address bar", () => {
    window.history.replaceState(null, "", "/app?code=abc123");
    cleanAuthParamsFromUrl();
    expect(window.location.search).toBe("");
    expect(window.location.pathname).toBe("/app");
  });

  it("leaves other query parameters alone", () => {
    window.history.replaceState(null, "", "/?ref=newsletter");
    cleanAuthParamsFromUrl();
    expect(window.location.search).toBe("?ref=newsletter");
  });
});
