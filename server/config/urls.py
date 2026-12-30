from django.conf import settings
from django.contrib import admin
from django.contrib.staticfiles.views import serve as serve_static
from django.urls import path, re_path
from django.views.static import serve
from rides import views

ride_urls = [
    path("api/start", views.start),
    path("api/join", views.join),
    path("api/group", views.group),
    path("api/poll", views.start_poll),
    path("api/poll/<int:pk>", views.manage_poll),
    path("api/break", views.request_break),
    path("api/meetup", views.propose_meetup),
    path("api/meetup/<int:pk>", views.manage_meetup),
    path("api/location", views.location),
    path("api/checkin", views.checkin),
    path("api/leave", views.leave),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    # Only serve the bundled admin assets on this local development server.
    re_path(r"^static/(?P<path>admin/.+)$", serve_static, {"insecure": True}),
    *ride_urls,
    path("", serve, {"path": "index.html", "document_root": settings.WEB}),
    re_path(r"^(?P<path>(?!api/).+)$", serve, {"document_root": settings.WEB}),
]
