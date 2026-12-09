// Guards the motion rules: only the four duration tokens, enter with
// ease-out, and only transform/opacity in transitions and keyframes.
import { describe, expect, it } from "vitest";
import appCss from "../../App.css?raw";
import componentsCss from "../components.css?raw";
import motionCss from "../motion.css?raw";
import iconsSource from "../icons.tsx?raw";
import baseCss from "../base.css?raw";
import tokens from "../tokens.css?raw";

const stylesheets = {
  "components.css": componentsCss,
  "motion.css": motionCss,
  "App.css": appCss,
};

describe("design tokens", () => {
  it("defines exactly the four motion durations", () => {
    const durations = [...tokens.matchAll(/--motion-(\d+):\s*(\d+)ms/g)].map((m) => [m[1], m[2]]);
    expect(durations).toEqual([
      ["100", "100"],
      ["150", "150"],
      ["200", "200"],
      ["300", "300"],
    ]);
  });

  it("defines the core colour roles for light and dark", () => {
    for (const role of ["desk", "paper", "ink", "accent", "highlight", "danger", "success"]) {
      const count = tokens.match(new RegExp(`--color-${role}:`, "g"))?.length ?? 0;
      expect(count, role).toBe(2);
    }
  });
});

describe.each(Object.entries(stylesheets))("%s", (_name, css) => {
  it("only transitions transform or opacity", () => {
    const transitions = [...css.matchAll(/transition:\s*([^;]+);/g)].map((m) => m[1]);
    for (const value of transitions) {
      const properties = value.split(",").map((part: string) => part.trim().split(/\s+/)[0]);
      for (const property of properties) {
        expect(["transform", "opacity"], value).toContain(property);
      }
    }
  });

  it("uses duration tokens instead of raw times for transitions", () => {
    const transitions = [...css.matchAll(/transition:\s*([^;]+);/g)].map((m) => m[1]);
    for (const value of transitions) {
      expect(value, value).not.toMatch(/\d+m?s/);
    }
  });

  it("never uses bounce or elastic easing", () => {
    // A cubic-bezier with a y value above 1 or below 0 overshoots.
    const curves = [...css.matchAll(/cubic-bezier\(([^)]+)\)/g)].map((m) => m[1].split(",").map(Number));
    for (const [, y1, , y2] of curves) {
      expect(y1).toBeGreaterThanOrEqual(0);
      expect(y1).toBeLessThanOrEqual(1);
      expect(y2).toBeGreaterThanOrEqual(0);
      expect(y2).toBeLessThanOrEqual(1);
    }
  });
});

describe("token references", () => {
  // Variables set inline by components rather than in tokens.css.
  const INLINE = new Set(["--ds-stagger"]);
  const defined = new Set([...tokens.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]));

  it.each(
    Object.entries({ ...stylesheets, "base.css": baseCss, "icons.tsx": iconsSource })
  )("%s only uses tokens that exist", (_name, source) => {
    const used = [...source.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]);
    const missing = used.filter((name) => !defined.has(name) && !INLINE.has(name));
    expect(missing).toEqual([]);
  });
});

describe("keyframes", () => {
  it("animate only transform and opacity", () => {
    const motion = stylesheets["motion.css"];
    const bodies = [...motion.matchAll(/@keyframes [\w-]+\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]);
    expect(bodies.length).toBeGreaterThan(0);
    for (const body of bodies) {
      const properties = [...body.matchAll(/([a-z-]+):/g)].map((m) => m[1]);
      for (const property of properties) {
        expect(["transform", "opacity"]).toContain(property);
      }
    }
  });
});
