/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { LogoMark } from "@/components/brand/LogoMark";

const master = fs.readFileSync(
  path.join(process.cwd(), "public/livemakers-logo-mark.svg"),
  "utf8",
);
const appIcon = fs.readFileSync(
  path.join(process.cwd(), "app/icon.svg"),
  "utf8",
);

describe("locked LiveMakers logo mark", () => {
  it("keeps the canonical path and three circle coordinates", () => {
    expect(master).toContain('d="M14 12H24V42H48V52H14Z"');
    expect(master).toContain('cx="45" cy="19" r="7"');
    expect(master).toContain('cx="34.5" cy="29" r="4"');
    expect(master).toContain('cx="28.5" cy="37.5" r="2.6"');
    expect(master.match(/currentColor/g)).toHaveLength(4);
  });

  it("renders the same four elements inline as decorative currentColor art", () => {
    const { container } = render(<LogoMark />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.querySelectorAll("path")).toHaveLength(1);
    expect(svg.querySelectorAll("circle")).toHaveLength(3);
    expect(svg.querySelector("path")).toHaveAttribute(
      "d",
      "M14 12H24V42H48V52H14Z",
    );
  });

  it("uses the lime ground (#8AE617) and black mark for app icons", () => {
    expect(appIcon).toContain('fill="#8AE617"');
    expect(appIcon.match(/fill="#000000"/g)).toHaveLength(4);
    expect(
      fs.statSync(path.join(process.cwd(), "app/apple-icon.png")).size,
    ).toBeGreaterThan(1_000);
  });

  it("draws the lime tile with a black mark when tile is set", () => {
    const { container } = render(<LogoMark tile />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("data-logo-tile");
    expect(svg.querySelector("rect")).toHaveAttribute("rx", "10");
    expect(svg.querySelector("rect")).toHaveAttribute("fill", "#8AE617");
    expect(
      [...svg.querySelectorAll("path, circle")].map((el) => el.getAttribute("fill")),
    ).toEqual(["#000000", "#000000", "#000000", "#000000"]);
  });
});
