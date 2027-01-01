/* @vitest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FollowBox } from "@/components/articles/FollowBox";
import ja from "@/messages/ja.json";

const COPY = {
  heading: ja.follow.heading,
  body: ja.follow.body,
  xButton: ja.follow.xButton.replace("{handle}", "LiveMakersCom"),
  googleButton: ja.follow.googleButton,
};

vi.mock("next/script", () => ({ default: () => null }));

type PreferredSourceQueue = { push: (...callbacks: unknown[]) => void };

function renderBox() {
  return render(<FollowBox copy={COPY} />);
}

afterEach(() => {
  delete (window as unknown as { PREFERRED_SOURCE?: unknown }).PREFERRED_SOURCE;
});

describe("FollowBox (記事末のフォロー枠)", () => {
  it("links to the X follow intent for @LiveMakersCom in a new tab", () => {
    renderBox();
    const link = screen.getByRole("link", { name: /@LiveMakersCom/ });
    expect(link).toHaveAttribute(
      "href",
      "https://x.com/intent/follow?screen_name=LiveMakersCom",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("falls back to the preferred-sources deeplink when Google's script is not ready", () => {
    renderBox();
    const link = screen.getByRole("link", { name: /優先ソース/ });
    expect(link).toHaveAttribute(
      "href",
      "https://www.google.com/preferences/source?q=livemakers.com",
    );
    // スクリプト未読込でクリックしても既定動作 (直リンク) を止めない
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("hands the click to Google's preferred-source flow once the script is ready", () => {
    const addPreferredSource = vi.fn();
    const init = vi.fn();
    const queue: PreferredSourceQueue = {
      push: (...callbacks) =>
        callbacks.forEach((callback) =>
          (callback as (api: unknown) => void)({ init, addPreferredSource }),
        ),
    };
    (window as unknown as { PREFERRED_SOURCE: PreferredSourceQueue }).PREFERRED_SOURCE =
      queue;

    renderBox();
    const link = screen.getByRole("link", { name: /優先ソース/ });
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(event);

    expect(init).toHaveBeenCalledWith({ lang: "ja" });
    expect(addPreferredSource).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("puts the newsletter and YouTube sign-up above X and Google when given (2027-01-01)", () => {
    const { container } = render(
      <FollowBox
        copy={COPY}
        subscribe={{
          newsletterTitle: ja.follow.newsletterTitle,
          newsletterBody: ja.follow.newsletterBody,
          newsletterButton: ja.follow.newsletterButton,
          youtubeTitle: ja.follow.youtubeTitle,
          youtubeBody: ja.follow.youtubeBody,
          youtubeButton: ja.follow.youtubeButton,
          youtubeLink: ja.follow.youtubeLink,
        }}
      />,
    );
    expect([...container.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual([
      "https://livemakers.substack.com/subscribe?utm_source=livemakers.com&utm_medium=site&utm_campaign=article",
      "https://www.youtube.com/@LiveMakersCom?sub_confirmation=1&utm_source=livemakers.com&utm_medium=site&utm_campaign=article",
      "https://x.com/intent/follow?screen_name=LiveMakersCom",
      "https://www.google.com/preferences/source?q=livemakers.com",
    ]);
  });

  it("shows only X and Google without the sign-up copy (English pages)", () => {
    const { container } = renderBox();
    expect(container.querySelector("[data-subscribe]")).toBeNull();
    expect(container.querySelectorAll("a")).toHaveLength(2);
  });

  it("keeps modifier clicks as plain links (new-tab intent)", () => {
    const addPreferredSource = vi.fn();
    (window as unknown as { PREFERRED_SOURCE: PreferredSourceQueue }).PREFERRED_SOURCE = {
      push: (...callbacks) =>
        callbacks.forEach((callback) =>
          (callback as (api: unknown) => void)({ init: vi.fn(), addPreferredSource }),
        ),
    };
    renderBox();
    fireEvent.click(screen.getByRole("link", { name: /優先ソース/ }), {
      metaKey: true,
    });
    expect(addPreferredSource).not.toHaveBeenCalled();
  });
});
