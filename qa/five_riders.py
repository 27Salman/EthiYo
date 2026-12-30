"""Run through browser_test.py --five-riders with synthetic foreground GPS."""

from playwright.sync_api import expect


def review_meetup(openpage, click):
    # Name, metres north of the checkpoint and viewport width in pixels.
    crew = [
        ("Asha", 760, 412),
        ("Nikhil", 800, 1360),
        ("Meera", 300, 375),
        ("Kiran", 280, 390),
        ("Zoya", 250, 360),
    ]
    tabs = {}
    code = None
    for name, north, width in crew:
        tab = tabs[name] = openpage(width, False)
        click(tab, "Join ride" if code else "New ride")
        tab.get_by_placeholder("Salman").fill(name)
        if code:
            tab.get_by_placeholder("8-character code").fill(code)
            tab.get_by_role("dialog").get_by_role("button", name="Join ride").click()
        else:
            tab.get_by_placeholder("Sunday ride").fill("Weekend ride")
            tab.get_by_placeholder("Meet-up spot").fill("River Gate")
            click(tab, "Use my GPS")
            click(tab, "Create ride")
        expect(tab.get_by_text("Weekend ride")).to_be_visible(timeout=15000)
        if not code:
            code = tab.locator(".titlebar button").last.inner_text()
        tab.evaluate("metres => window.testLatitude = 10.01 + metres / 111195", north)
        click(tab, "Share my location")

    host, kiran, zoya = tabs["Asha"], tabs["Kiran"], tabs["Zoya"]
    expect(host.locator(".separation")).to_contain_text("460 m apart", timeout=42000)
    click(host, "Compare a stop")
    picker = host.locator(".stop-picker .leafmap")
    expect(picker.locator(".bike")).to_have_count(5)
    picker.click()
    host.get_by_label("Stop name").fill("Lot A")
    click(host, "Share proposed stop")
    for tab in tabs.values():
        expect(tab.locator(".regroup")).to_contain_text("5 pending", timeout=15000)
        expect(tab.locator(".compare")).to_contain_text("reduces the maximum")
        assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth")
    print("All five riders saw the proposed stop and distance comparison")

    for name, tab in tabs.items():
        click(tab, "I can’t" if name == "Zoya" else "I can reach it")
    expect(host.locator(".meetup-actions")).to_contain_text(
        "4 can reach it · 1 can’t", timeout=11000
    )
    expect(host.get_by_role("button", name="Confirm meetup")).to_have_count(0)
    click(kiran, "Stop sharing")
    expect(host.locator(".regroup")).to_contain_text("Comparison paused", timeout=14000)
    expect(zoya.locator(".compare")).to_contain_text(
        "Only 4 of 5 positions are reliable", timeout=40000
    )
    expect(kiran.locator(".meetup-place")).not_to_contain_text("from you")
    print("A refusal blocked confirmation and incomplete GPS paused recommendations")

    click(zoya, "I can reach it")
    click(host, "Confirm meetup")
    for tab in tabs.values():
        expect(tab.get_by_text("Meetup confirmed")).to_be_visible(timeout=12000)
    expect(kiran.get_by_text("Position removed.", exact=False)).to_be_visible()
    click(host, "End ride")
    click(host, "End for everyone")
    for tab in tabs.values():
        expect(tab.get_by_text("Valparai ride")).to_be_visible(timeout=12000)
    print("Five riders confirmed the meetup without resuming location sharing")
