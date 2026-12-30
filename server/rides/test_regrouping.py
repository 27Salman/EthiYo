from datetime import timedelta
from unittest.mock import patch

from .models import Meetup, MeetupReply
from .test_separation import RideScenario


class RegroupingTests(RideScenario):
    def setUp(self):
        super().setUp()
        self.confirm_split(0, 500)

    def confirm_split(self, *offsets):
        self.positions(0, *offsets)
        self.positions(16, *offsets)

    def propose(self, north=240, *, second=16, rider=0, status=201):
        self.login(rider)
        point = dict(name="Station", lat=10 + north / 111195, lng=76)
        with patch("rides.views.now", return_value=self.start + timedelta(seconds=second)):
            response = self.client.post("/api/meetup", point, format="json")
        self.assertEqual(response.status_code, status)
        if status == 201:
            return "/api/meetup/" + str(response.data["id"])

    def reply(self, url, index, reachable, status=200):
        self.login(index)
        result = self.client.put(url, {"reachable": reachable}, format="json")
        self.assertEqual(result.status_code, status)

    def confirm(self, url, status=200, second=16):
        self.login(0)
        with patch("rides.views.now", return_value=self.start + timedelta(seconds=second)):
            self.assertEqual(self.client.post(url).status_code, status)

    def test_compare_longest_distance_for_five_riders(self):
        for name in ("Meera", "Kiran", "Zoya"):
            self.add_rider(name)
        self.start += timedelta(seconds=20)
        self.confirm_split(800, 760, 300, 280, 250)
        self.propose(525)
        for i in range(5):
            option = self.group(16, i)["meetup"]
            comparison = option["comparison"]
            self.assertEqual(comparison["result"], "meetup")
            self.assertEqual(comparison["count"], 5)
            self.assertAlmostEqual(comparison["checkpoint"], 800, places=1)
            self.assertAlmostEqual(comparison["meetup"], 275, places=1)
        self.assertAlmostEqual(self.group(16, 1)["meetup"]["distance"], 235, places=1)

    def test_checkpoint_wins_or_accuracy_makes_difference_inconclusive(self):
        url = self.propose(800)
        state = self.group(16)["meetup"]
        self.assertEqual(state["comparison"]["result"], "checkpoint")
        self.client.delete(url)
        self.propose(490)
        state = self.group(16)["meetup"]
        self.assertEqual(state["comparison"]["result"], "uncertain")

    def test_missing_positions_never_imply_agreement(self):
        url = self.propose()
        self.reply(url, 0, True)
        self.reply(url, 1, True)
        self.add_rider("No GPS")
        comparison = self.group(16, 2)["meetup"]["comparison"]
        self.assertEqual(comparison["result"], "incomplete")
        self.assertEqual(comparison["count"], 2)
        self.assertIsNone(self.group(16, 2)["meetup"]["distance"])
        self.confirm(url, 409)
        self.fix(2, 16, 8000, accuracy=100)
        self.assertEqual(self.group(16)["meetup"]["comparison"], comparison)
        self.reply(url, 2, False)
        self.confirm(url, 409)
        self.reply(url, 2, True)
        self.confirm(url)

    def test_expired_or_rejoined_split_cannot_be_used(self):
        url = self.propose()
        for i in range(2):
            self.reply(url, i, True)
        self.assertIsNone(self.group(37)["meetup"]["comparison"])
        self.confirm(url, 409, second=37)
        self.positions(38, 0, 10)
        self.confirm(url, 409, second=38)
        self.client.delete(url)
        self.propose(second=38, status=409)

    def test_replies_are_per_rider_and_checkpoint_stays_put(self):
        url = self.propose()
        self.reply(url, 0, True)
        self.reply(url, 0, True)
        self.assertEqual(self.group(16)["meetup"]["yes"], 1)
        self.assertIsNone(self.group(16, 1)["meetup"]["reply"])
        self.confirm(url, 409)
        self.reply(url, 1, False)
        self.assertEqual(self.group(16)["meetup"]["no"], 1)
        self.confirm(url, 409)
        self.reply(url, 1, True)
        self.confirm(url)
        self.reply(url, 1, False, 409)
        self.positions(17, 240, 240)
        state = self.group(17)
        self.assertIsNone(state["separation"])
        self.assertTrue(state["meetup"]["confirmed"])
        self.assertEqual(state["target"], "Gate")
        self.assertEqual(state["lat"], 10)
        self.assertFalse(state["riders"][0]["arrived"])
        self.assertAlmostEqual(state["riders"][0]["distance"], 240, places=1)
        self.assertEqual(self.client.delete(url).status_code, 200)
        self.assertIsNone(self.group(17, 1)["meetup"])
        self.assertFalse(MeetupReply.objects.exists())

    def test_host_controls_and_pin_identity(self):
        self.propose(rider=1, status=403)
        self.propose(north=10000000, status=400)
        url = self.propose()
        self.propose(status=409)
        self.reply(url, 1, "yes", 400)
        self.reply(url, 1, True)
        self.assertEqual(self.client.post(url).status_code, 403)
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.login(0)
        self.client.delete(url)
        replacement = self.propose(200)
        self.assertNotEqual(url, replacement)
        self.reply(url, 1, True, 409)
        self.assertEqual(self.group(16)["meetup"]["yes"], 0)

    def test_ride_isolation_and_departure_cleanup(self):
        url = self.propose()
        self.reply(url, 1, True)
        self.client.post("/api/leave")
        self.assertFalse(MeetupReply.objects.exists())
        self.reply(url, 0, True)
        other = self.client.post(
            "/api/start", dict(name="C", title="Other", target="Park", lat=0, lng=0)
        )
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + other.data["token"])
        self.assertIsNone(self.client.get("/api/group").data["meetup"])
        self.assertEqual(self.client.delete(url).status_code, 409)
        self.login(0)
        self.client.post("/api/leave")
        self.assertFalse(Meetup.objects.exists())
        self.assertFalse(MeetupReply.objects.exists())
