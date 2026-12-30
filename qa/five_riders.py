"""Run through browser_test.py --five-riders with synthetic foreground GPS."""

from playwright.sync_api import expect


def open_vote(host, click):
    click(host, "Start stop vote")
    dialog = host.get_by_role("dialog")
    picker = dialog.locator(".poll-picker .leafmap")
    expect(picker.locator(".bike")).to_have_count(5)
    picker.click()
    dialog.get_by_label("Stop 1 name").fill("Hill Café")
    click(dialog, "Add stop")
    picker.click(position={"x": 90, "y": 130})
    dialog.get_by_label("Stop 2 name").fill("Fuel station")
    expect(picker.locator(".vote-pin")).to_have_count(2)
    click(dialog, "Open vote")
    expect(dialog).not_to_be_visible()


def vote_on_stop(tabs, click):
    host, meera, zoya = tabs["Asha"], tabs["Meera"], tabs["Zoya"]
    expect(meera.get_by_role("button", name="Start stop vote")).to_have_count(0)
    click(meera, "Request a break")
    expect(host.locator(".break-bar")).to_contain_text("1 rider needs a break")
    open_vote(host, click)
    for tab in tabs.values():
        expect(tab.locator(".ballot")).to_contain_text("0 of 5 responded", timeout=12000)
        expect(tab.locator(".map .vote-pin")).to_have_count(2)
        assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth")
    print("Five riders saw the same three choices and Meera requested a break")

    zoya.context.set_offline(True)
    expect(zoya.locator(".ballot")).to_contain_text("Last known vote", timeout=15000)
    expect(zoya.get_by_role("button", name="Vote for River Gate")).to_be_disabled()
    click(host, "Vote for Hill Café")
    click(tabs["Nikhil"], "Vote for Hill Café")
    click(meera, "Abstain")
    click(tabs["Kiran"], "Vote for River Gate")
    close = host.get_by_role("button", name="Close vote")
    expect(host.locator(".ballot")).to_contain_text("4 of 5 responded · 1 abstained")
    expect(close).to_be_disabled()

    zoya.context.set_offline(False)
    expect(zoya.locator(".ballot")).to_contain_text("4 of 5 responded", timeout=15000)
    click(zoya, "Vote for River Gate")
    for tab in tabs.values():
        expect(tab.locator(".ballot h3")).to_have_text("Tied vote", timeout=12000)
        expect(tab.locator(".ballot-choice")).to_contain_text(["2 votes", "2 votes", "0 votes"])
    expect(close).to_be_disabled()
    print("Zoya reconnected. The 2–2 tie with one abstention blocked closure.")

    click(meera, "Vote for Hill Café")
    expect(host.locator(".ballot")).to_contain_text("5 of 5 responded · 0 abstained")
    click(host, "Close vote")
    for tab in tabs.values():
        expect(tab.locator(".ballot h3")).to_have_text("Hill Café", timeout=12000)
        expect(tab.locator(".ballot-choice")).to_contain_text(["2 votes", "3 votes", "0 votes"])
        expect(tab.locator(".details h2")).to_have_text("River Gate")
        expect(tab.locator(".map .meetup-pin")).to_have_count(0)
        expect(tab.locator(".break-bar")).to_contain_text("1 rider needs a break")
        assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth")
    print("All five saw Hill Café win 3–2. The checkpoint and break request stayed intact.")
    click(meera, "Clear my request")
    expect(host.locator(".break-bar")).not_to_contain_text("needs a break")
    expect(host.get_by_role("button", name="Propose as meetup")).to_be_visible(timeout=40000)
    click(host, "Propose as meetup")
    expect(host.locator(".regroup h3")).to_have_text("Hill Café")
    click(host, "Clear result")
    click(host, "Remove poll")
    for tab in tabs.values():
        expect(tab.locator(".ballot")).to_have_count(0, timeout=12000)
        expect(tab.locator(".regroup h3")).to_have_text("Hill Café")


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
    vote_on_stop(tabs, click)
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
