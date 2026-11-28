"""Check the resident portal's pages on a phone and on a desktop, and keep a picture of each.

    python scripts/portal_check.py BASE EMAIL PASSWORD OUT ROUTE... [--width N] [--signed-out]
                                   [--click TEXT]... [--motion] [--screen]

BASE      where the site is served, e.g. http://localhost:5201
EMAIL     the resident to sign in as (use a test account, never a real resident's)
PASSWORD  their password
OUT       a folder for the screenshots
ROUTE     pages to visit. A bare name is under /portal ("charges" is /portal/charges, "" is
          /portal itself); a route starting with "/" is taken from the site's root ("/login").
          A query string is kept ("charges?sky=night").

--width N      check only N pixels wide, instead of 390 and 1440
--signed-out   do not sign in (for the sign-in page itself)
--click TEXT   after the first look, press the control with this text and look again
--motion       leave animations running (they are stilled by default so pictures are steady)
--screen       keep a picture of the screen only, not the whole page (for something that covers the screen)

For each page and width it saves OUT/<route>-<width>.png (the whole page) and prints: errors the
page raised, how far it scrolls sideways, the smallest text on show, the shortest link, button or
field, and controls that carry no word. It exits 1 if any page raised an error, scrolls sideways,
shows text under 15px, or has a control under 44px tall.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

MIN_TEXT = 15
MIN_CONTROL = 44

# What the page is asked about itself. Sizes are as drawn on screen, so text inside a scaled
# drawing (an SVG) is measured at the size it is actually seen.
AUDIT = r"""
() => {
  const shown = (el) => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const box = el.getBoundingClientRect();
    return box.width > 1 && box.height > 1;
  };
  const words = (el) => (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const where = (el) => {
    const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '';
    return el.tagName.toLowerCase() + cls;
  };

  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    const el = node.parentElement;
    if (!text || !el || el.closest('script, style, noscript, [aria-hidden="true"]') || !shown(el)) continue;
    let size = parseFloat(getComputedStyle(el).fontSize);
    if (el instanceof SVGGraphicsElement) {
      const matrix = el.getScreenCTM();
      if (matrix) size *= Math.hypot(matrix.a, matrix.b);
    }
    texts.push({ size: Math.round(size * 10) / 10, text: text.slice(0, 50), where: where(el) });
  }
  texts.sort((a, b) => a.size - b.size);

  const controls = [];
  const wordless = [];
  let inline = 0;
  for (const el of document.querySelectorAll('a[href], button, [role="button"], input:not([type="hidden"]), select, textarea, summary')) {
    if (!shown(el)) continue;
    const field = el.matches('input, select, textarea');
    const tick = el.matches('input[type="checkbox"], input[type="radio"]');
    // a tick box is pressed through its label; a link in running text is as tall as its line
    const target = tick ? el.closest('label') ?? el : el;
    if (!field && getComputedStyle(el).display === 'inline') {
      inline += 1;
      continue;
    }
    const label = field
      ? [...(el.labels ?? [])].map(words).join(' ') || el.getAttribute('aria-label') || el.getAttribute('placeholder') || ''
      : words(el);
    const height = Math.round(target.getBoundingClientRect().height * 10) / 10;
    controls.push({ height, text: label.slice(0, 50), where: where(el) });
    if (!label) wordless.push(where(el));
  }
  controls.sort((a, b) => a.height - b.height);

  const root = document.documentElement;
  return {
    overflow: Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth,
    texts: texts.slice(0, 40),
    controls: controls.slice(0, 40),
    wordless,
    inline,
  };
}
"""


def file_name(route: str) -> str:
    name = re.sub(r"[^a-zA-Z0-9]+", "-", route).strip("-")
    return name or "home"


def url_for(base: str, route: str) -> str:
    if route.startswith("/"):
        return base + route
    return f"{base}/portal/{route}" if route and not route.startswith("?") else f"{base}/portal{route}"


def report(title: str, found: dict, errors: list[str]) -> bool:
    """Print what was found on one page; True when the page passes."""
    small_text = [t for t in found["texts"] if t["size"] < MIN_TEXT]
    small_controls = [c for c in found["controls"] if c["height"] < MIN_CONTROL]
    ok = not errors and found["overflow"] <= 1 and not small_text and not small_controls

    print(f"\n{title}  {'OK' if ok else 'FAIL'}")
    print(f"  errors: {len(errors) or 'none'}")
    for error in errors[:6]:
        print(f"    {error[:220]}")
    print(f"  sideways scroll: {found['overflow']}px")
    if found["texts"]:
        smallest = found["texts"][0]
        print(f"  smallest text: {smallest['size']}px  \"{smallest['text']}\"  {smallest['where']}")
    for text in small_text[1:]:
        print(f"    also {text['size']}px  \"{text['text']}\"  {text['where']}")
    if found["controls"]:
        shortest = found["controls"][0]
        print(f"  shortest control: {shortest['height']}px  \"{shortest['text']}\"  {shortest['where']}")
    for control in small_controls[1:]:
        print(f"    also {control['height']}px  \"{control['text']}\"  {control['where']}")
    print(f"  controls without a word: {', '.join(found['wordless']) or 'none'}")
    if found["inline"]:
        print(f"  links in running text (not measured): {found['inline']}")
    return ok


def main() -> int:
    # page text may hold characters the console's own encoding lacks (a Windows terminal, a redirected file)
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("base")
    parser.add_argument("email")
    parser.add_argument("password")
    parser.add_argument("out")
    parser.add_argument("routes", nargs="+")
    parser.add_argument("--width", type=int)
    parser.add_argument("--signed-out", action="store_true")
    parser.add_argument("--click", action="append", default=[])
    parser.add_argument("--motion", action="store_true")
    parser.add_argument("--screen", action="store_true")
    args = parser.parse_args()

    base = args.base.rstrip("/")
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    widths = [args.width] if args.width else [390, 1440]
    all_ok = True

    with sync_playwright() as play:
        browser = play.chromium.launch()
        state = None
        if not args.signed_out:
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            page.goto(f"{base}/login", wait_until="networkidle")
            page.fill('input[type="email"]', args.email)
            page.fill('input[type="password"]', args.password)
            page.click('button[type="submit"]')
            try:
                page.wait_for_url(re.compile(r"/(portal|admin)"), timeout=15000)
            except Exception:
                print("Sign-in failed: the page did not open the portal. Check the address, email and password.")
                return 2
            page.wait_for_load_state("networkidle")
            if page.locator('input[type="password"]').count() >= 2:
                print("This account must choose its own password first: sign in once by hand, then run this again.")
                return 2
            state = context.storage_state()
            context.close()

        for width in widths:
            phone = width < 900
            context = browser.new_context(
                viewport={"width": width, "height": 844 if phone else 900},
                is_mobile=phone,
                has_touch=phone,
                storage_state=state,
                reduced_motion="no-preference" if args.motion else "reduce",
            )
            page = context.new_page()
            errors: list[str] = []
            page.on("pageerror", lambda error: errors.append(f"page error: {error}"))

            def on_console(message) -> None:
                # signed out, the page asks who is signed in and is told no one (401): that is the answer, not a fault
                expected = args.signed_out and "status of 401" in message.text
                if message.type == "error" and not expected:
                    errors.append(f"console: {message.text}")

            page.on("console", on_console)

            for route in args.routes:
                errors.clear()
                page.goto(url_for(base, route), wait_until="networkidle")
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(700)
                name = file_name(route)
                page.screenshot(path=str(out / f"{name}-{width}.png"), full_page=not args.screen)
                all_ok &= report(f"{url_for(base, route)}  at {width}px", page.evaluate(AUDIT), list(errors))

                for step, text in enumerate(args.click, start=1):
                    errors.clear()
                    # a button or a link by its name, or the heading of a part that opens (a <summary>)
                    target = (
                        page.get_by_role("button", name=text)
                        .or_(page.get_by_role("link", name=text))
                        .or_(page.locator("summary").filter(has_text=text))
                        .first
                    )
                    if target.count() == 0:
                        print(f"\n  nothing to press called \"{text}\" on this page")
                        all_ok = False
                        continue
                    target.click()
                    page.wait_for_timeout(900)
                    page.screenshot(path=str(out / f"{name}-{width}-step{step}.png"), full_page=not args.screen)
                    all_ok &= report(f"  after pressing \"{text}\"", page.evaluate(AUDIT), list(errors))
            context.close()
        browser.close()

    print("\nAll pages pass." if all_ok else "\nSome pages fail: see FAIL above.")
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
