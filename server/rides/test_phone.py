import time

from django.conf import settings
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from config.phone import COOKIE


@override_settings(
    ROOT_URLCONF="config.phone_urls",
    MIDDLEWARE=[*settings.MIDDLEWARE, "config.phone.phone_gate"],
    PHONE_CODE="123456789012",
    PHONE_SESSION="temporary-session",
    PHONE_END=time.time() + 7200,
)
class PhoneTest(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.addCleanup(cache.delete, "phone-test-attempts")

    def unlock(self, code="1234 5678 9012"):
        self.client.get("/", secure=True)
        return self.client.post(
            "/",
            {"code": code, "csrfmiddlewaretoken": self.client.cookies["csrftoken"].value},
            secure=True,
            HTTP_ORIGIN="https://testserver",
        )

    def test_locked(self):
        for path in ["/api/group", "/admin/", "/_next/static/app.js", "/icon.svg"]:
            self.assertEqual(self.client.get(path, secure=True).status_code, 403)
        self.assertEqual(self.client.get("/").status_code, 403)
        self.assertEqual(self.unlock("0000").status_code, 403)
        self.assertNotIn(COOKIE, self.client.cookies)
        self.assertEqual(
            self.client.post("/", {"code": settings.PHONE_CODE}, secure=True,
                             HTTP_ORIGIN="https://testserver").status_code, 403
        )

    def test_only_ride_client_after_unlock(self):
        response = self.unlock()
        self.assertEqual(response.status_code, 302)
        cookie = response.cookies[COOKIE]
        self.assertTrue(cookie["secure"] and cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Strict")
        for path in ["/admin/", "/two-riders.html", "/two-riders.js"]:
            self.assertEqual(self.client.get(path, secure=True).status_code, 404)
        ride = dict(title="Trip", target="Gate", name="Rider", lat=10, lng=76)
        for origin, status in [("https://other.test", 403), ("https://testserver", 201)]:
            result = self.client.post("/api/start", ride, secure=True, HTTP_ORIGIN=origin)
            self.assertEqual(result.status_code, status)
        with self.settings(PHONE_END=0):
            self.assertEqual(self.client.get("/", secure=True).status_code, 403)
            self.assertEqual(self.client.get("/api/group", secure=True).status_code, 403)

    def test_attempt_limit(self):
        cache.set("phone-test-attempts", 20, 60)
        self.assertEqual(self.unlock().status_code, 429)
