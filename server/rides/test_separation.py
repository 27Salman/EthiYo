from datetime import timedelta
from unittest.mock import patch

from django.utils.timezone import now
from rest_framework.test import APITestCase

from .models import Ride


class RideScenario(APITestCase):
    def setUp(self):
        self.start = now().replace(microsecond=0)
        self.tokens = []
        self.ids = []
        self.add_rider("A")
        self.add_rider("B")

    def add_rider(self, name):
        if self.tokens:
            code = self.group(0)["code"]
            result = self.client.post("/api/join", dict(name=name, code=code))
        else:
            ride = dict(name=name, title="Coast", target="Gate", lat=10, lng=76)
            result = self.client.post("/api/start", ride)
        self.tokens.append(result.data["token"])
        self.ids.append(self.group(0, len(self.tokens) - 1)["me"])

    def login(self, index):
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + self.tokens[index])

    def group(self, second, index=0):
        self.login(index)
        with patch("rides.views.now", return_value=self.start + timedelta(seconds=second)):
            return self.client.get("/api/group").data

    def fix(self, index, second, north, accuracy=8, delay=0):
        self.login(index)
        time = self.start + timedelta(seconds=second)
        data = dict(
            lat=10 + north / 111195, lng=76, accuracy=accuracy,
            captured=(time.timestamp() - delay) * 1000,
        )
        with patch("rides.views.now", return_value=time):
            response = self.client.post("/api/location", data, format="json")
        self.assertEqual(response.status_code, 200)

    def positions(self, second, *offsets):
        for index, offset in enumerate(offsets):
            self.fix(index, second, offset)


class SeparationTests(RideScenario):
    def test_two_devices_confirm_and_clear_the_same_warning(self):
        # Both are the same distance from the checkpoint, on opposite sides.
        self.positions(0, -250, 250)
        self.assertIsNone(self.group(16)["separation"])
        self.fix(0, 16, -250)
        self.assertIsNone(self.group(16)["separation"])
        self.fix(1, 16, 250)
        split = self.group(16)["separation"]
        self.assertEqual(self.group(16, 1)["separation"], split)
        self.assertEqual(split["closest"], self.ids)
        self.assertAlmostEqual(split["distance"], 500, places=1)
        self.fix(1, 17, -200)
        self.assertIsNone(self.group(17)["separation"])
        self.assertIsNone(Ride.objects.get().split_since)

    def test_accuracy_and_brief_drift(self):
        self.positions(0, 0, 315)  # Combined errors leave a gap under 300 m.
        self.positions(16, 0, 315)
        self.assertIsNone(self.group(16)["separation"])
        self.fix(1, 17, 800)
        self.fix(1, 23, 100)
        self.positions(32, 0, 800)
        self.assertIsNone(self.group(32)["separation"])
        self.fix(1, 33, 800, accuracy=51)
        self.assertIsNone(Ride.objects.get().split_since)

    def test_stale_or_delayed_fixes_do_not_confirm(self):
        self.positions(0, 0, 600)
        self.fix(0, 16, 0)
        self.fix(1, 16, 600, delay=10)
        self.assertIsNone(self.group(16)["separation"])
        self.fix(1, 18, 600)
        self.assertIsNotNone(self.group(18)["separation"])
        self.assertIsNone(self.group(37)["separation"])
        self.positions(40, 0, 600)
        self.assertIsNone(self.group(40)["separation"])

    def test_stop_sharing_and_leave_reset_the_timer(self):
        self.positions(0, 0, 500)
        self.positions(16, 0, 500)
        self.login(1)
        self.client.delete("/api/location")
        self.assertEqual(Ride.objects.get().split_groups, [])
        self.assertIsNone(self.group(17)["separation"])
        self.fix(1, 18, 500)
        self.assertIsNone(self.group(18)["separation"])
        self.login(1)
        self.client.post("/api/leave")
        self.assertEqual(Ride.objects.get().split_groups, [])

    def test_connected_convoy_then_two_pairs(self):
        self.add_rider("C")
        self.add_rider("D")
        for second in (0, 16):
            self.positions(second, 0, 220, 440, 660)
        self.assertIsNone(self.group(16)["separation"])
        for second in (20, 36):
            self.positions(second, 0, 220, 710, 800)
        split = self.group(36)["separation"]
        self.assertEqual(split["groups"], [self.ids[:2], self.ids[2:]])
        self.assertEqual(split["closest"], self.ids[1:3])
        self.assertAlmostEqual(split["distance"], 490, places=1)

    def test_stale_bridge_cannot_confirm_a_new_split(self):
        self.add_rider("C")
        self.positions(0, 0, 600, 300)
        self.positions(16, 0, 600)
        self.assertIsNone(self.group(21)["separation"])
        self.positions(22, 0, 600)
        self.assertIsNone(self.group(22)["separation"])
        self.positions(38, 0, 600)
        self.assertEqual(self.group(38)["separation"]["closest"], self.ids[:2])
