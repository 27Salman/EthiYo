from datetime import timedelta
from io import BytesIO
from unittest.mock import patch
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils.timezone import now
from PIL import Image
from rest_framework.test import APITestCase
from .models import Reward, Ride, Rider


class RideTest(APITestCase):
    def setUp(self):
        self.details = dict(
            title="Hill ride", target="Gate", name="Sam", lat=10.0, lng=76.0
        )
        response = self.client.post("/api/start", self.details)
        self.assertEqual(response.status_code, 201)
        self.key = response.data["token"]
        self.login(self.key)
        self.time = now()
        self.data = dict(lat=10, lng=76, accuracy=12)

    def login(self, token):
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + token)

    def fix(self, seconds, **kwargs):
        t = self.time + timedelta(seconds=seconds)
        data = dict(self.data, captured=t.timestamp() * 1000)
        data.update(kwargs)
        with patch("rides.views.now", return_value=t):
            return self.client.post("/api/location", data, format="json")

    def arrive(self):
        self.assertFalse(self.fix(-16).data["arrived"])
        self.assertTrue(self.fix(0).data["arrived"])

    def photo(self):
        out = BytesIO()
        Image.new("RGB", (200, 200)).save(out, "JPEG")
        return self.client.post(
            "/api/checkin", {"photo": SimpleUploadedFile("test.jpg", out.getvalue())}
        )

    def test_group_private(self):
        code = self.client.get("/api/group").data["code"]
        self.client.credentials()
        self.assertEqual(self.client.get("/api/group").status_code, 403)
        self.assertEqual(
            self.client.post("/api/join", dict(code="0", name="A")).status_code, 404
        )
        key = self.client.post("/api/join", dict(code=code.lower(), name="B")).data[
            "token"
        ]
        self.login(key)
        self.fix(0)
        self.assertIsNone(self.client.get("/api/group").data["code"])
        self.login(self.key)
        self.assertEqual(self.client.get("/api/group").data["riders"][1]["lat"], 10)
        self.client.post("/api/leave")
        self.assertFalse(Ride.objects.exists())
        self.login(key)
        self.assertEqual(self.client.get("/api/group").status_code, 403)

    def test_no_early_or_duplicate_claim(self):
        self.assertEqual(self.photo().status_code, 400)
        self.arrive()
        self.assertEqual(self.photo().status_code, 201)
        self.assertEqual(self.photo().status_code, 409)
        self.assertEqual(Reward.objects.count(), 1)

    def test_invalid_photo(self):
        self.arrive()
        result = self.client.post(
            "/api/checkin", {"photo": SimpleUploadedFile("x.jpg", b"fake")}
        )
        self.assertEqual(result.status_code, 400)
        self.assertFalse(Reward.objects.exists())

    def test_quality_and_continuity(self):
        self.fix(0)
        self.assertFalse(self.fix(10).data["arrived"])
        self.assertFalse(self.fix(18, accuracy=60).data["arrived"])
        self.assertFalse(self.fix(21).data["arrived"])
        self.assertFalse(self.fix(45).data["arrived"])
        self.assertFalse(self.fix(61, lat=10.00085).data["arrived"])
        self.assertFalse(self.fix(65, lng=75).data["arrived"])
        self.assertEqual(self.fix(69, lat=100).status_code, 400)
        self.assertEqual(self.fix(72, captured=50).status_code, 400)

    def test_delayed_fix_expires_from_capture(self):
        self.fix(-16)
        captured = (self.time - timedelta(seconds=10)).timestamp() * 1000
        self.assertTrue(self.fix(0, captured=captured).data["arrived"])
        with patch("rides.views.now", return_value=self.time + timedelta(seconds=11)):
            rider = self.client.get("/api/group").data["riders"][0]
            self.assertAlmostEqual(rider["age"], 21, places=4)
            self.assertFalse(rider["arrived"])
            self.assertEqual(self.photo().status_code, 400)
        self.assertFalse(self.fix(11).data["arrived"])
        self.assertTrue(self.fix(26).data["arrived"])

    def test_fast_clock_does_not_extend_freshness(self):
        captured = (self.time + timedelta(seconds=10)).timestamp() * 1000
        self.fix(0, captured=captured)
        with patch("rides.views.now", return_value=self.time + timedelta(seconds=21)):
            rider = self.client.get("/api/group").data["riders"][0]
            self.assertEqual(rider["age"], 21)

    def test_expired_fix(self):
        self.arrive()
        with patch("rides.views.now", return_value=self.time + timedelta(seconds=30)):
            self.assertEqual(self.photo().status_code, 400)

    def test_stop_erases(self):
        self.arrive()
        self.client.delete("/api/location")
        self.assertIsNone(Rider.objects.get().lat)
        self.assertEqual(self.photo().status_code, 400)

    def test_same_fix_cannot_establish_arrival(self):
        self.fix(0)
        self.assertEqual(
            self.fix(16, captured=self.time.timestamp() * 1000).status_code, 400
        )
        self.assertFalse(Rider.objects.get().arrived)
