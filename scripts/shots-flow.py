# Screenshot driver for Holiday Kingdoms: drives three browser pages through a
# real game (host on desktop, two joiners on desktop + phone) and captures each
# screen at desktop (1280x800) and phone (390x844) widths.
# Usage: ~/workspace/dev3pack/video/venv/bin/python scripts/shots-flow.py
# Servers must be running: Vite on 5173, game server on 8787.
import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://localhost:5173"
OUT = "/home/hatch/workspace/netlify-unwrapped/holiday-kingdoms/screenshots"


async def dismiss_gift(page):
    """Click through Santa's gift bag modal if it is showing."""
    try:
        await page.get_by_text("Open the bag").click(timeout=1500)
        await page.wait_for_timeout(400)
        await page.get_by_text("Thank you, Santa").click(timeout=1500)
        await page.wait_for_timeout(400)
    except Exception:
        pass


async def wait_text(page, text, timeout=90000):
    await page.get_by_text(text).first.wait_for(state="visible", timeout=timeout)


async def click_duel_for(page, name):
    """Click the Duel button in the rival row for the given player name.
    The row is the closest div.rounded-2xl around the button, which holds
    only that one rival. Walking further up would reach the whole panel,
    which lists every rival, and could click the wrong person's button."""
    ok = await page.evaluate(
        """(name) => {
          const btns = [...document.querySelectorAll('button')]
            .filter(b => b.textContent.includes('Duel'));
          for (const b of btns) {
            const row = b.closest('div.rounded-2xl');
            if (row && row.textContent.includes(name)) { b.click(); return true; }
          }
          return false;
        }""",
        name,
    )
    return ok


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        host = await browser.new_page(viewport={"width": 1280, "height": 800})
        joiner_d = await browser.new_page(viewport={"width": 1280, "height": 800})
        joiner_p = await browser.new_page(viewport={"width": 390, "height": 844})

        # Host creates a room.
        await host.goto(BASE)
        await host.wait_for_timeout(1200)
        await host.get_by_placeholder("e.g. Toluwani").fill("Toluwani")
        await host.get_by_text("Create my kingdom").click()
        await wait_text(host, "Share this code so your family can join.")
        await dismiss_gift(host)
        code = await host.evaluate(
            """() => {
              const el = [...document.querySelectorAll('p')]
                .find(p => /^[A-Z]{4}$/.test(p.textContent.trim()));
              return el ? el.textContent.trim() : '';
            }"""
        )
        if len(code) != 4:
            print(f"FAILED to read room code, got {code!r}")
            sys.exit(1)
        print(f"room code: {code}")
        await host.screenshot(path=f"{OUT}/lobby-desktop.png")

        # Desktop joiner: join screen, then join.
        await joiner_d.goto(BASE)
        await joiner_d.wait_for_timeout(1200)
        await joiner_d.get_by_text("Join with a code").click()
        await joiner_d.get_by_placeholder("e.g. Toluwani").fill("Ada")
        await joiner_d.get_by_placeholder("4 letters, e.g. SNOW").fill(code)
        await joiner_d.wait_for_timeout(400)
        await joiner_d.screenshot(path=f"{OUT}/join-desktop.png")
        await joiner_d.get_by_text("Join the kingdom").click()
        await wait_text(joiner_d, "Share this code so your family can join.")
        await dismiss_gift(joiner_d)

        # Phone joiner: join screen, then join.
        await joiner_p.goto(BASE)
        await joiner_p.wait_for_timeout(1200)
        await joiner_p.get_by_text("Join with a code").click()
        await joiner_p.get_by_placeholder("e.g. Toluwani").fill("Funmi")
        await joiner_p.get_by_placeholder("4 letters, e.g. SNOW").fill(code)
        await joiner_p.wait_for_timeout(400)
        await joiner_p.screenshot(path=f"{OUT}/join-phone.png")
        await joiner_p.get_by_text("Join the kingdom").click()
        await wait_text(joiner_p, "Share this code so your family can join.")
        await dismiss_gift(joiner_p)
        await joiner_p.screenshot(path=f"{OUT}/lobby-phone.png")

        # Host starts the game once all three are in the lobby.
        await host.wait_for_timeout(1000)
        await host.get_by_text("Start the game").click()
        await wait_text(host, "Round 1 of 5")
        # Starting the game delivers a fresh Santa gift bag on every page.
        # Dismiss it first or it covers the mini-game in the shot.
        for pg in (host, joiner_p):
            await dismiss_gift(pg)
        await host.wait_for_timeout(1500)
        await host.screenshot(path=f"{OUT}/minigame-desktop.png")
        await joiner_p.screenshot(path=f"{OUT}/minigame-phone.png")
        print("mini-game shots saved")

        # Wait for the build phase, dismiss gift bags, shoot the kingdom view.
        await wait_text(host, "Build phase after round 1")
        for pg in (host, joiner_d, joiner_p):
            await dismiss_gift(pg)
        await host.wait_for_timeout(800)
        await host.screenshot(path=f"{OUT}/kingdom-desktop.png")
        await joiner_p.screenshot(path=f"{OUT}/kingdom-phone.png")
        print("kingdom shots saved")

        # Leaderboard: scroll it into view, then shoot.
        for pg, name in ((host, "leaderboard-desktop"), (joiner_p, "leaderboard-phone")):
            try:
                await pg.get_by_text("Leaderboard").first.scroll_into_view_if_needed()
                await pg.wait_for_timeout(500)
            except Exception:
                pass
            await pg.screenshot(path=f"{OUT}/{name}.png")
        print("leaderboard shots saved")

        # Duel: host challenges Funmi (phone). Funmi accepts, both see the duel.
        ok = await click_duel_for(host, "Funmi")
        if not ok:
            print("FAILED to find Funmi's Duel button")
            sys.exit(1)
        await wait_text(joiner_p, "challenged you to a duel")
        await joiner_p.get_by_text("Accept").click()
        await wait_text(host, "Duel, question 1 of 3")
        await host.wait_for_timeout(1200)
        await host.screenshot(path=f"{OUT}/duel-desktop.png")
        await joiner_p.screenshot(path=f"{OUT}/duel-phone.png")
        print("duel shots saved")

        # Answer the duel questions fast on both pages so it resolves.
        for _ in range(3):
            for pg in (host, joiner_p):
                try:
                    btns = pg.locator("div.fixed button")
                    if await btns.count() > 0:
                        await btns.first.click(timeout=1000)
                except Exception:
                    pass
            await asyncio.sleep(1.5)
        await host.wait_for_timeout(2000)

        # Host ends the game, crowning the Holiday Monarch.
        try:
            await host.get_by_text("End the game now (host)").click(timeout=5000)
        except Exception:
            print("NOTE: end-game button not found, waiting for the build timer")
            await host.wait_for_timeout(45000)
        await wait_text(host, "Holiday Monarch")
        await host.wait_for_timeout(1200)
        await host.screenshot(path=f"{OUT}/end-desktop.png")
        await joiner_p.screenshot(path=f"{OUT}/end-phone.png")
        print("end shots saved")

        # Rematch works from the end screen.
        try:
            await host.get_by_text("Rematch in the same room").click(timeout=3000)
            await wait_text(host, "Share this code so your family can join.", timeout=10000)
            print("rematch returns to the lobby: OK")
        except Exception:
            print("NOTE: rematch check did not complete in the screenshot run")

        await browser.close()
        print("all screenshot steps done")


asyncio.run(main())
