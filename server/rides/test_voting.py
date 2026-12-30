from .models import StopPoll, StopVote
from .test_separation import RideScenario


class StopVotingTests(RideScenario):
    cafe = dict(name="Hill Café", lat=10.01, lng=76)
    fuel = dict(name="Fuel stop", lat=10.02, lng=76)

    def open_poll(self, *stops):
        self.login(0)
        response = self.client.post("/api/poll", {"stops": stops or [self.cafe]}, format="json")
        self.assertEqual(response.status_code, 201)
        self.url = "/api/poll/" + str(response.data["id"])

    def vote(self, rider, choice, status=200):
        self.login(rider)
        response = self.client.put(self.url, {"choice": choice}, format="json")
        self.assertEqual(response.status_code, status)

    def close(self, status=200):
        self.login(0)
        self.assertEqual(self.client.post(self.url).status_code, status)

    def test_five_riders_tie_then_revise_without_moving_checkpoint(self):
        for name in ["Meera", "Kiran", "Zoya"]:
            self.add_rider(name)
        self.open_poll(self.cafe, self.fuel)
        self.assertEqual(self.group(0)["poll"]["pending"], 5)
        for i, choice in enumerate([1, 1, "abstain", 0]):
            self.vote(i, choice)
        self.close(409)
        self.vote(4, 0)
        self.vote(4, 0)  # retry after a lost acknowledgement
        poll = self.group(0, 2)["poll"]
        self.assertTrue(poll["tied"])
        self.assertEqual(poll["counts"], [2, 2, 0])
        self.assertEqual(poll["mine"], "abstain")
        self.assertEqual(poll["abstained"], 1)
        self.assertEqual(StopVote.objects.count(), 5)
        self.close(409)
        self.vote(2, 1)
        self.close()
        self.assertFalse(StopVote.objects.exists())
        self.vote(4, 2, 409)
        for i in range(5):
            group = self.group(0, i)
            self.assertEqual(group["target"], "Gate")
            self.assertIsNone(group["meetup"])
            result = group["poll"]
            self.assertTrue(result["closed"])
            self.assertEqual(result["winner"], 1)
            self.assertEqual(result["counts"], [2, 3, 0])
            self.assertIsNone(result["mine"])

    def test_missing_votes_and_abstentions_are_different(self):
        self.open_poll()
        self.vote(0, "abstain")
        data = self.group(0, 1)["poll"]
        self.assertIsNone(data["mine"])
        self.assertEqual(data["pending"], 1)
        self.assertEqual(data["abstained"], 1)
        self.close(409)
        self.vote(1, "abstain")
        self.close()
        self.assertIsNone(self.group(0)["poll"]["winner"])

    def test_break_request_independent_of_votes_and_location(self):
        self.login(1)
        for _ in range(2):
            self.assertEqual(self.client.put("/api/break", {"requested": True}, format="json").status_code, 200)
        self.assertEqual(self.group(0)["breaks"], dict(count=1, mine=False))
        self.assertNotIn("needs_break", self.group(0)["riders"][1])
        self.open_poll()
        self.vote(0, 0)
        self.vote(1, 0)
        self.close()
        self.client.delete(self.url)
        self.assertEqual(self.group(0, 1)["breaks"], dict(count=1, mine=True))
        self.client.put("/api/break", {"requested": False}, format="json")
        self.assertEqual(self.group(0)["breaks"]["count"], 0)

    def test_membership_changes_only_affect_open_poll(self):
        self.open_poll()
        self.vote(0, 0)
        self.vote(1, 1)
        self.add_rider("Later")
        self.login(1)
        self.client.post("/api/leave")
        data = self.group(0)["poll"]
        self.assertEqual(data["counts"], [1, 0])
        self.assertEqual(data["pending"], 1)
        self.close(409)
        self.vote(2, 0)
        self.close()
        self.login(2)
        self.client.post("/api/leave")
        self.add_rider("New")
        self.assertEqual(self.group(0)["poll"]["counts"], [2, 0])
        self.assertEqual(self.group(0)["poll"]["winner"], 0)
        self.client.post("/api/leave")
        self.assertFalse(StopPoll.objects.exists())

    def test_no_foreign_or_delayed_ballots(self):
        self.open_poll()
        old = self.url
        self.vote(1, 0)
        self.assertEqual(self.client.delete(old).status_code, 403)
        self.assertEqual(self.client.post(old).status_code, 403)
        self.login(0)
        self.assertEqual(self.client.delete(old).status_code, 200)
        self.assertFalse(StopVote.objects.exists())
        self.open_poll(self.fuel)
        self.assertEqual(self.client.put(old, {"choice": 1}, format="json").status_code, 409)
        other = self.client.post(
            "/api/start", dict(name="Other", title="Trip", target="Park", lat=0, lng=0)
        )
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + other.data["token"])
        self.assertEqual(self.client.put(self.url, {"choice": 1}, format="json").status_code, 409)
        self.assertEqual(self.client.delete(self.url).status_code, 409)
        self.assertEqual(self.group(0)["poll"]["pending"], 2)

    def test_validate_all_options_and_ballots(self):
        def post(stops):
            return self.client.post("/api/poll", {"stops": stops}, format="json").status_code

        self.client.credentials()
        self.assertEqual(post([self.cafe]), 403)
        self.login(1)
        self.assertEqual(post([self.cafe]), 403)
        self.login(0)
        for invalid in [
            [], [self.cafe] * 4, [dict(self.cafe, name="   ")],
            [dict(self.cafe, name=" gAtE ")], [dict(self.cafe, lat=10)],
            [dict(self.cafe, lat=91)], [dict(self.cafe, lng="NaN")],
            [self.cafe, dict(self.fuel, name=self.cafe["name"])],
        ]:
            with self.subTest(stops=invalid):
                self.assertEqual(post(invalid), 400)
        self.open_poll()
        self.assertEqual(post([self.fuel]), 409)
        for invalid in [-1, 2, 1.5, True, None, "0", "maybe", {}]:
            self.vote(0, invalid, 400)
        self.assertFalse(StopVote.objects.exists())
