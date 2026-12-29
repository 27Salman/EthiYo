from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse

from .models import Ride, Rider


class AdminTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = get_user_model().objects.create_superuser("owner", password=None)
        cls.ride = Ride.objects.create(
            title="Sunday loop",
            target="Gate",
            code="NOTSHOWN",
            lat=10.124579,
            lng=76.345678,
        )
        cls.rider = Rider.objects.create(
            ride=cls.ride,
            name="Test rider",
            host=True,
            arrived=True,
            token_digest="a" * 64,
            lat=10.888777,
            lng=76.111999,
        )
        cls.detail = reverse("admin:rides_ride_change", args=[cls.ride.pk])

    def test_guest_and_staff_without_permission(self):
        self.assertEqual(self.client.get(self.detail).status_code, 302)
        staff = get_user_model().objects.create_user("limited", is_staff=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.get(self.detail).status_code, 403)

    def test_support_summary(self):
        self.client.force_login(self.owner)
        listing = self.client.get(reverse("admin:rides_ride_changelist"))
        self.assertContains(listing, "Sunday loop")
        row = listing.context["cl"].result_list[0]
        self.assertEqual((row.total, row.present), (1, 1))
        detail = self.client.get(self.detail)
        self.assertContains(detail, "Test rider")
        for page in (detail, listing):
            for value in (
                self.ride.code,
                self.rider.token_digest,
                self.ride.lat,
                self.ride.lng,
                self.rider.lat,
                self.rider.lng,
            ):
                self.assertNotContains(page, str(value))

    def test_read_only_ride(self):
        self.client.force_login(self.owner)
        self.assertEqual(
            self.client.post(self.detail, {"title": "Edit"}).status_code, 403
        )
        self.assertEqual(
            self.client.get(reverse("admin:rides_ride_add")).status_code, 403
        )
        delete = reverse("admin:rides_ride_delete", args=[self.ride.pk])
        self.assertEqual(self.client.post(delete, {"post": "yes"}).status_code, 403)
        self.ride.refresh_from_db()
        self.assertEqual(self.ride.title, "Sunday loop")

    def test_local_admin_assets(self):
        self.assertEqual(self.client.get("/static/admin/css/base.css").status_code, 200)
