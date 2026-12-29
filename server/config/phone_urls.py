"""Only the ride API and built client. No admin, demos or directory browsing."""

from django.conf import settings
from django.urls import path, re_path
from django.views.static import serve

from .urls import ride_urls

urlpatterns = [
    *ride_urls,
    path("", serve, {"path": "index.html", "document_root": settings.WEB}),
    path("icon.svg", serve, {"path": "icon.svg", "document_root": settings.WEB}),
    re_path(
        r"^_next/static/(?P<path>.+)$",
        serve,
        {"document_root": settings.WEB / "_next" / "static"},
    ),
]
