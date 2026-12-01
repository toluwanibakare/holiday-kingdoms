# Screenshot helper for Holiday Kingdoms.
# Usage: python shot.py <name> [--phone] [--join CODE] [--name NAME]
# Creates a room as the given player and screenshots the resulting screen.
import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://localhost:5173"
OUT = "/home/hatch/workspace/netlify-unwrapped/holiday-kingdoms/screenshots"

async def main():
    name = sys.argv[1]
    phone = "--phone" in sys.argv
    join_code = None
    player = "Toluwani"
    for a in sys.argv[2:]:
        if a.startswith("--join="):
            join_code = a.split("=", 1)[1]
        if a.startswith("--name="):
            player = a.split("=", 1)[1]
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(
            viewport={"width": 390, "height": 844} if phone else {"width": 1280, "height": 800}
        )
        await page.goto(BASE)
        await page.wait_for_timeout(1200)
        if join_code:
            await page.get_by_text("Join with a code").click()
            await page.get_by_placeholder("4 letters, e.g. SNOW").fill(join_code)
        await page.get_by_placeholder("e.g. Toluwani").fill(player)
        await page.wait_for_timeout(300)
        if join_code:
            await page.get_by_text("Join the kingdom").click()
        else:
            await page.get_by_text("Create my kingdom").click()
        await page.wait_for_timeout(1500)
        # Dismiss Santa's gift bag so the screen behind it is visible.
        try:
            await page.get_by_text("Open the bag").click(timeout=2000)
            await page.wait_for_timeout(500)
            await page.get_by_text("Thank you, Santa").click(timeout=2000)
            await page.wait_for_timeout(800)
        except Exception:
            pass
        await page.screenshot(path=f"{OUT}/{name}.png")
        print(f"saved {OUT}/{name}.png")
        await browser.close()

asyncio.run(main())
