# Screenshot driver for Holiday Kingdoms: drives three browser pages through a
# real game (host on desktop, two joiners on desktop + phone) and captures each
# screen at desktop (1280x800) and phone (390x844) widths.
#
# The host actually PLAYS each round (trivia answers come from the question
# bank, scramble words are solved by anagram, memory/ludo/scrabble/ayo/whot are
# played with simple solvers), then buys buildings in every build phase until
# the kingdom owns a cottage, a bakery and a market. The kingdom screenshots
# are taken at that build phase, so the village shows bought buildings.
#
# Usage: ~/workspace/dev3pack/video/venv/bin/python scripts/shots-flow.py
# Servers must be running: Vite on 5173, game server on 8787.
import asyncio
import json
import re
import subprocess
import sys
import time
from collections import Counter

from playwright.async_api import async_playwright

BASE = "http://localhost:5173"
OUT = "/home/hatch/workspace/netlify-unwrapped/holiday-kingdoms/screenshots"
ROOT = "/home/hatch/workspace/netlify-unwrapped/holiday-kingdoms"

TRIVIA = {}       # question text -> correct option text
WORDS_BY_KEY = {}  # sorted letters -> word
WORDLIST = set()  # uppercase valid words for Scrabble


def load_banks():
    subprocess.run(
        [f"{ROOT}/node_modules/.bin/tsx", "/tmp/dump-banks.ts"],
        cwd=ROOT, check=True, capture_output=True,
    )
    banks = json.load(open("/tmp/hk-banks.json"))
    for q in banks["trivia"]:
        TRIVIA[q["q"]] = q["answer"]
    for w in banks["words"]:
        WORDS_BY_KEY["".join(sorted(w))] = w
    for w in json.load(open(f"{ROOT}/src/shared/wordlist.json")):
        WORDLIST.add(w.upper())
    print(f"banks loaded: {len(TRIVIA)} trivia, {len(WORDS_BY_KEY)} words, {len(WORDLIST)} scrabble words")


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


async def build_started(page):
    try:
        if await page.get_by_text("Build phase after round").count() > 0:
            return True
        if await page.get_by_text("Final build phase").count() > 0:
            return True
    except Exception:
        pass
    return False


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


# ---- Round solvers: the host plays for real, so it earns coins/bricks. ----

async def play_trivia(page):
    deadline = time.monotonic() + 55
    answered = set()
    while time.monotonic() < deadline:
        if await build_started(page):
            return
        q = await page.evaluate(
            """(bank) => {
              for (const p of document.querySelectorAll('p')) {
                const t = p.textContent.trim();
                if (bank[t]) return { q: t, answer: bank[t] };
              }
              return null;
            }""",
            TRIVIA,
        )
        if q and q["q"] not in answered:
            clicked = await page.evaluate(
                """(answer) => {
                  const b = [...document.querySelectorAll('button')]
                    .find(x => !x.disabled && x.textContent.trim() === answer);
                  if (b) { b.click(); return true; }
                  return false;
                }""",
                q["answer"],
            )
            if clicked:
                answered.add(q["q"])
        await page.wait_for_timeout(900)


async def play_scramble(page):
    scrambled_list = await page.evaluate(
        """() => {
          const out = [];
          for (const inp of document.querySelectorAll('input')) {
            if (inp.placeholder !== 'Your answer') continue;
            const card = inp.closest('div.rounded-3xl');
            if (!card) continue;
            const letters = [...card.querySelectorAll('span')]
              .filter(s => /^[A-Z]$/.test(s.textContent.trim()))
              .map(s => s.textContent.trim()).join('');
            if (letters) out.push(letters);
          }
          return out;
        }"""
    )
    for scrambled in scrambled_list:
        word = WORDS_BY_KEY.get("".join(sorted(scrambled)))
        if not word:
            continue
        await page.evaluate(
            """(args) => {
              const { scrambled, word } = args;
              for (const inp of document.querySelectorAll('input')) {
                if (inp.placeholder !== 'Your answer') continue;
                const card = inp.closest('div.rounded-3xl');
                if (!card) continue;
                const letters = [...card.querySelectorAll('span')]
                  .filter(s => /^[A-Z]$/.test(s.textContent.trim()))
                  .map(s => s.textContent.trim()).join('');
                if (letters !== scrambled) continue;
                const setter = Object.getOwnPropertyDescriptor(
                  window.HTMLInputElement.prototype, 'value').set;
                setter.call(inp, word);
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                const btn = [...card.querySelectorAll('button')]
                  .find(b => b.textContent.trim() === 'Check');
                if (btn) btn.click();
                return true;
              }
              return false;
            }""",
            {"scrambled": scrambled, "word": word},
        )
        await page.wait_for_timeout(500)
        if await build_started(page):
            return


async def play_memory(page):
    read_js = """() => {
      const grid = document.querySelector('.grid-cols-4');
      if (!grid) return null;
      return [...grid.querySelectorAll('button')]
        .map(b => ({ text: b.textContent.trim(), disabled: b.disabled }));
    }"""
    click_js = """(i) => {
      const grid = document.querySelector('.grid-cols-4');
      if (!grid) return false;
      const btns = [...grid.querySelectorAll('button')];
      if (btns[i] && !btns[i].disabled) { btns[i].click(); return true; }
      return false;
    }"""
    known = {}  # emoji -> tile index, seen before and face down now
    matched = set()
    deadline = time.monotonic() + 42
    while time.monotonic() < deadline and len(matched) < 16:
        state = await page.evaluate(read_js)
        if not state or all(s["disabled"] for s in state):
            break
        unknown = [i for i, s in enumerate(state)
                   if i not in matched and i not in known.values() and s["text"] == "❄️"]
        if not unknown:
            unknown = [i for i, s in enumerate(state)
                       if i not in matched and s["text"] == "❄️"]
        if not unknown:
            break
        i = unknown[0]
        await page.evaluate(click_js, i)
        await page.wait_for_timeout(400)
        state = await page.evaluate(read_js)
        emoji = state[i]["text"]
        if emoji == "❄️":
            await page.wait_for_timeout(300)
            continue
        if emoji in known and known[emoji] != i:
            j = known.pop(emoji)
            await page.evaluate(click_js, j)
            await page.wait_for_timeout(500)
            matched.add(i)
            matched.add(j)
            continue
        known[emoji] = i
        state = await page.evaluate(read_js)
        unknown2 = [k for k, s in enumerate(state)
                    if k not in matched and k not in known.values() and s["text"] == "❄️"]
        if not unknown2:
            await page.wait_for_timeout(900)
            continue
        k = unknown2[0]
        await page.evaluate(click_js, k)
        await page.wait_for_timeout(400)
        state = await page.evaluate(read_js)
        ek = state[k]["text"]
        if ek == emoji:
            matched.add(i)
            matched.add(k)
            known.pop(emoji, None)
        elif ek in known:
            # k matches a tile seen before; i and k flip back first.
            await page.wait_for_timeout(900)
            j = known.pop(ek)
            await page.evaluate(click_js, k)
            await page.wait_for_timeout(300)
            await page.evaluate(click_js, j)
            await page.wait_for_timeout(500)
            matched.add(k)
            matched.add(j)
        else:
            known[ek] = k
            await page.wait_for_timeout(900)


async def play_ludo(page):
    deadline = time.monotonic() + 55
    while time.monotonic() < deadline:
        if await build_started(page):
            return
        try:
            btn = page.get_by_text("Roll the die")
            if await btn.count() > 0 and await btn.first.is_enabled():
                await btn.first.click(timeout=1000)
        except Exception:
            pass
        await page.wait_for_timeout(700)


async def play_scrabble(page):
    tiles = await page.evaluate(
        """() => {
          const input = [...document.querySelectorAll('input')]
            .find(i => i.placeholder === 'Type a word');
          if (!input) return null;
          const panel = input.closest('div.rounded-3xl');
          if (!panel) return null;
          return [...panel.querySelectorAll('span')]
            .filter(s => /^[A-Z]$/.test(s.textContent.trim()))
            .map(s => s.textContent.trim());
        }"""
    )
    if not tiles:
        return
    tc = Counter(tiles)

    def can_form(word):
        wc = Counter(word)
        return all(wc[c] <= tc[c] for c in wc)

    cands = sorted(
        (w for w in WORDLIST if 2 <= len(w) <= 7 and can_form(w)),
        key=len, reverse=True,
    )
    played = set()
    for word in cands[:10]:
        if word in played:
            continue
        played.add(word)
        await page.evaluate(
            """(word) => {
              const input = [...document.querySelectorAll('input')]
                .find(i => i.placeholder === 'Type a word');
              if (!input) return false;
              const setter = Object.getOwnPropertyDescriptor(
                window.HTMLInputElement.prototype, 'value').set;
              setter.call(input, word);
              input.dispatchEvent(new Event('input', { bubbles: true }));
              const panel = input.closest('div.rounded-3xl');
              const btn = [...panel.querySelectorAll('button')]
                .find(b => b.textContent.trim() === 'Play word');
              if (btn) { btn.click(); return true; }
              return false;
            }""",
            word,
        )
        await page.wait_for_timeout(400)
        if await build_started(page):
            return


async def play_ayo(page):
    deadline = time.monotonic() + 55
    while time.monotonic() < deadline:
        if await build_started(page):
            return
        await page.evaluate(
            """() => {
              const btns = [...document.querySelectorAll('button')]
                .filter(b => !b.disabled && /●/.test(b.textContent));
              if (btns.length === 0) return false;
              btns[0].click();
              return true;
            }"""
        )
        await page.wait_for_timeout(600)


async def play_whot(page):
    deadline = time.monotonic() + 55
    while time.monotonic() < deadline:
        if await build_started(page):
            return
        # A played Whot card (20) asks for a shape call first.
        try:
            picker = page.locator("text=Call a shape for your Whot card")
            if await picker.count() > 0:
                await page.evaluate(
                    """() => {
                      const b = [...document.querySelectorAll('button')]
                        .find(x => x.textContent.trim() === '●');
                      if (b) b.click();
                    }"""
                )
                await page.wait_for_timeout(400)
                continue
        except Exception:
            pass
        await page.evaluate(
            """() => {
              const label = [...document.querySelectorAll('*')]
                .find(e => e.children.length === 0 && e.textContent.trim() === 'Top card');
              if (!label) return;
              const topSpan = label.parentElement.querySelector('span');
              const m = topSpan ? topSpan.textContent.trim().match(/(.)\\s*(\\d+)/) : null;
              if (!m) return;
              const topIcon = m[1], topNum = m[2];
              const hand = [...document.querySelectorAll('button')]
                .filter(b => b.className.includes('h-24 w-16') && !b.disabled);
              for (const c of hand) {
                const mm = c.textContent.trim().match(/(.)\\s*(\\d+)/);
                if (!mm) continue;
                if (mm[1] === topIcon || mm[2] === topNum) { c.click(); return; }
              }
              const draw = [...document.querySelectorAll('button')]
                .find(b => b.textContent.includes('Draw a card'));
              if (draw && !draw.disabled) draw.click();
            }"""
        )
        await page.wait_for_timeout(800)


async def play_ballpool(page):
    try:
        btn = page.get_by_text("Finish and send my score")
        if await btn.count() > 0:
            await btn.first.click(timeout=2000)
    except Exception:
        pass


async def play_round(page, rnd):
    title = ""
    for _ in range(20):
        try:
            title = await page.evaluate(
                """() => {
                  const el = [...document.querySelectorAll('span')]
                    .find(e => /· pays (coins|bricks)/.test(e.textContent));
                  return el ? el.textContent.split('·')[0].trim() : '';
                }"""
            )
            if title:
                break
        except Exception:
            pass
        await page.wait_for_timeout(500)
    print(f"round {rnd}: {title}")
    try:
        if "Trivia" in title:
            await play_trivia(page)
        elif "Scramble" in title:
            await play_scramble(page)
        elif "Memory" in title:
            await play_memory(page)
        elif "Ludo" in title:
            await play_ludo(page)
        elif "Scrabble" in title:
            await play_scrabble(page)
        elif "Ayo" in title:
            await play_ayo(page)
        elif "Whot" in title:
            await play_whot(page)
        elif "Ball Pool" in title:
            await play_ballpool(page)
    except Exception as e:
        print(f"NOTE: solver for {title} stopped early: {e}")
    # Round 5 ends in the final build phase, whose heading is different.
    try:
        if rnd == 5:
            await wait_text(page, "Final build phase", timeout=150000)
        else:
            await wait_text(page, "Build phase after round", timeout=150000)
    except Exception:
        print(f"NOTE: build phase after round {rnd} did not appear")


async def buy_buildings(page):
    """Buy what the host can afford, cottage first, then bakery, market,
    tower, castle. The build grid Buy buttons are unique by cost."""
    for coins, bricks in [(10, 0), (25, 10), (40, 20), (50, 30), (100, 60)]:
        await page.evaluate(
            """(args) => {
              const [c, b] = args;
              const btn = [...document.querySelectorAll('button')]
                .find(x => !x.disabled && x.textContent.includes('Buy')
                  && x.textContent.includes('🪙 ' + c)
                  && x.textContent.includes('🧱 ' + b));
              if (btn) { btn.click(); return true; }
              return false;
            }""",
            [coins, bricks],
        )
        await page.wait_for_timeout(500)


async def owned_all(page):
    text = await page.evaluate("() => document.body.innerText")
    # The build grid shows "Cottage x3" when three are owned, not "x1".
    return (re.search(r"Cottage x\d+", text) is not None
            and re.search(r"Bakery x\d+", text) is not None
            and re.search(r"Market x\d+", text) is not None)


async def owned_summary(page):
    text = await page.evaluate("() => document.body.innerText")
    return dict(re.findall(r"(Cottage|Bakery|Market|Tower|Castle) x(\d+)", text))


async def scroll_village_into_view(page):
    await page.evaluate(
        """() => {
          const el = document.querySelector('[data-village-scene]');
          if (el) {
            const r = el.getBoundingClientRect();
            window.scrollTo(0, window.scrollY + r.top - 110);
          }
        }"""
    )
    await page.wait_for_timeout(400)


async def shoot_kingdom(host):
    # Desktop: village scrolled into view with the gold top bar above it.
    await host.set_viewport_size({"width": 1280, "height": 800})
    await scroll_village_into_view(host)
    await host.screenshot(path=f"{OUT}/kingdom-desktop.png")
    # Phone width: the same kingdom, same page, resized, so the phone
    # shot shows the bought buildings too (the joiner has none).
    await host.set_viewport_size({"width": 390, "height": 844})
    await scroll_village_into_view(host)
    await host.screenshot(path=f"{OUT}/kingdom-phone.png")
    await host.set_viewport_size({"width": 1280, "height": 800})
    await host.wait_for_timeout(400)


async def main():
    load_banks()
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

        # Play rounds, buying buildings in each build phase, until the
        # kingdom owns a cottage, a bakery and a market. Then shoot it.
        kingdom_done = False
        for rnd in range(1, 6):
            await play_round(host, rnd)
            for pg in (host, joiner_d, joiner_p):
                await dismiss_gift(pg)
            await host.wait_for_timeout(1000)
            for pg in (host, joiner_d, joiner_p):
                await dismiss_gift(pg)
            await buy_buildings(host)
            print(f"after round {rnd}: owned={await owned_summary(host)}")
            if await owned_all(host):
                await shoot_kingdom(host)
                print(f"kingdom shots saved after round {rnd}")
                kingdom_done = True
                break
            if rnd < 5:
                try:
                    await wait_text(host, f"Round {rnd + 1} of 5", timeout=90000)
                except Exception:
                    print(f"NOTE: round {rnd + 1} did not start in time")
                    break
        if not kingdom_done:
            await shoot_kingdom(host)
            print("kingdom shots saved at the final build phase (not all three buildings owned)")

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
