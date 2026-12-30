from playwright.sync_api import sync_playwright, expect
import os
import re
import sys

BASE = "http://127.0.0.1:" + str(int(os.getenv("ETHIYO_TEST_PORT", "8000")))

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("ETHIYO_CHROMIUM"))

    def openpage(w=412, camera=True):
        ctx = b.new_context(
            viewport={"width": w, "height": 915},
            permissions=["geolocation"] + (["camera"] if camera else []),
            geolocation={"latitude": 10.01, "longitude": 76.32, "accuracy": 8},
        )
        p = ctx.new_page()
        if camera:
            p.add_init_script(
                """navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement("canvas");c.width=640;c.height=480;setInterval(()=>{c.getContext("2d").fillRect(0,0,640,480)},100);return c.captureStream(15)}"""
            )
        p.add_init_script(
            """window.testLatitude = 10.01;
            navigator.geolocation.getCurrentPosition = success => success({
                coords: {latitude: window.testLatitude, longitude: 76.32, accuracy: 8},
                timestamp: Date.now()
            })"""
        )
        if not camera:
            p.add_init_script(
                "navigator.mediaDevices.getUserMedia=async()=>{throw Error('Blocked')}"
            )
        p.set_default_timeout(7000)
        p.on("pageerror", lambda ex: print("ERROR", ex))
        p.route("https://tile.openstreetmap.org/**", lambda r: r.abort())
        p.goto(BASE)
        p.wait_for_timeout(550)
        return p

    def click(p, txt):
        p.get_by_role("button", name=txt, exact=True).click()

    if "--five-riders" in sys.argv:
        from five_riders import review_meetup

        review_meetup(openpage, click)
        b.close()
        sys.exit(0)

    d = openpage(1360, False)
    click(d, "Simulate arrival")
    click(d, "Try camera check-in")
    expect(d.get_by_role("dialog").get_by_role("alert")).to_be_visible()
    click(d, "Close")
    p = openpage()
    click(p, "Simulate arrival")
    click(p, "Try camera check-in")
    click(p, "Take photo")
    click(p, "Finish practice")
    expect(p.get_by_text("+25 practice points earned")).to_be_visible()
    print("Practice passed")
    # openpage intercepts the tiles so this checks identification without
    # downloading any map data from the public server.
    with p.expect_request("https://tile.openstreetmap.org/**") as first_tile:
        click(p, "New ride")
    assert first_tile.value.headers.get("referer") == BASE + "/"
    print("Map origin passed")
    p.get_by_placeholder("Salman").fill("A")
    p.get_by_placeholder("Sunday ride").fill("Test ride")
    p.get_by_placeholder("Meet-up spot").fill("Kochi")
    click(p, "Use my GPS")
    click(p, "Create ride")
    expect(p.get_by_text("Test ride")).to_be_visible()
    code = p.locator(".titlebar button").last.inner_text()
    click(p, "Share my location")
    click(d, "Join ride")
    d.get_by_placeholder("Salman").fill("B")
    d.get_by_placeholder("8-character code").fill(code)
    d.get_by_role("dialog").get_by_role("button", name="Join ride").click()
    expect(d.get_by_text("Test ride")).to_be_visible()
    expect(p.get_by_text("2 riders")).to_be_visible()
    d.evaluate("window.testLatitude = 10.014")
    click(d, "Share my location")
    for tab in (p, d):
        expect(tab.locator(".leafmap .bike")).to_have_count(2)
        expect(tab.get_by_text("Riders separated")).to_have_count(0)
    print("Both riders visible on both maps")
    for tab in (p, d):
        alert = tab.get_by_role("region", name="Separation alert")
        expect(alert).to_contain_text("A and B are 445 m apart", timeout=35000)
        expect(tab.locator(".rider-gap")).to_have_count(1)
        expect(tab.locator(".cluster")).to_have_text(["Group 1", "Group 2"])
        assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(d.get_by_role("button", name="Compare a stop")).to_have_count(0)
    click(p, "Compare a stop")
    picker = p.locator(".stop-picker .leafmap")
    expect(picker.locator(".bike")).to_have_count(2)
    picker.click()
    p.get_by_label("Stop name").fill("River Gate")
    click(p, "Share proposed stop")
    for tab in (p, d):
        plan = tab.get_by_role("region", name="Regroup plan")
        expect(plan).to_contain_text("River Gate")
        expect(plan).to_contain_text("reduces the maximum")
        expect(plan).to_contain_text("2 pending")
        expect(tab.locator(".map .meetup-pin")).to_have_count(1)
        assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth")
    click(p, "I can reach it")
    expect(d.locator(".meetup-actions")).to_contain_text("1 can reach it · 1 pending")
    d.context.set_offline(True)
    expect(d.get_by_text("Last known plan")).to_be_visible(timeout=12000)
    expect(d.get_by_role("button", name="I can reach it")).to_have_count(0)
    expect(d.locator(".compare")).to_have_count(0)
    d.context.set_offline(False)
    expect(d.get_by_text("Proposed meetup")).to_be_visible(timeout=12000)
    # A long outage requires a fresh, sustained split before the host can confirm.
    expect(d.locator(".compare")).to_contain_text("reduces the maximum", timeout=35000)
    print("Regroup plan recovered after disconnect")
    click(d, "I can’t")
    expect(p.locator(".meetup-actions")).to_contain_text("1 can reach it · 1 can’t")
    expect(p.get_by_role("button", name="Confirm meetup")).to_have_count(0)
    click(d, "I can reach it")
    click(p, "Confirm meetup")
    for tab in (p, d):
        expect(tab.get_by_text("Meetup confirmed")).to_be_visible()
        expect(tab.locator(".details h2")).to_have_text("Kochi")
    print("Both riders compared the stop, one declined, then both agreed")
    d.evaluate("window.testLatitude = 10.01")
    for tab in (p, d):
        expect(tab.locator(".separation")).to_have_count(0, timeout=14000)
        expect(tab.locator(".rider-gap")).to_have_count(0)
        expect(tab.locator(".cluster")).to_have_count(0)
        expect(tab.locator(".map .meetup-pin")).to_have_count(1)
    click(p, "End meetup")
    click(p, "Clear for everyone")
    for tab in (p, d):
        expect(tab.locator(".map .meetup-pin")).to_have_count(0)
        expect(tab.get_by_role("region", name="Regroup plan")).to_have_count(0)
    print("Both riders saw the gap and the alert cleared on regrouping")
    p.get_by_text("Photo check-in", exact=True).wait_for(timeout=30000)
    click(p, "Photo check-in")
    click(p, "Take photo")
    click(p, "Submit check-in")
    expect(p.get_by_text("+25 ride points earned")).to_be_visible()
    # The roster appends the reading age and accuracy while GPS is fresh.
    expect(d.locator(".crew .row small").first).to_have_text(
        re.compile(r"^Checked in(?:\s*·|$)")
    )
    click(p, "Stop sharing")
    expect(p.get_by_text("Resume sharing")).to_be_visible()
    click(p, "End ride")
    click(p, "End for everyone")
    expect(d.get_by_text("Valparai ride")).to_be_visible()
    print("Live flow OK")
    b.close()
