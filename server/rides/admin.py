"""Ride support views. Membership credentials and coordinates stay out of the UI."""

from django.contrib import admin
from django.db.models import Count, Q

from .models import Ride, Rider

admin.site.site_title = "EthiYo"
admin.site.site_header = "EthiYo administration"


class RideSummary(admin.ModelAdmin):
    list_display = ("title", "target", "participants", "arrivals", "created")
    fields = ("title", "target", "participants", "arrivals", "created")
    readonly_fields = fields
    search_fields = ("title", "target")
    ordering = ("-created",)
    actions = None

    def get_queryset(self, request):
        return (
            super()
            .get_queryset(request)
            .annotate(
                total=Count("riders"),
                present=Count("riders", filter=Q(riders__arrived=True)),
            )
        )

    @admin.display(ordering="total")
    def participants(self, obj):
        return obj.total

    @admin.display(ordering="present")
    def arrivals(self, obj):
        return obj.present

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class Roster(admin.TabularInline):
    model = Rider
    fields = ("name", "host", "arrived", "updated")
    readonly_fields = fields
    extra = 0
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Ride)
class RideAdmin(RideSummary):
    inlines = (Roster,)
