from django.conf import settings
from django.urls import path, re_path
from django.views.static import serve
from rides import views

urlpatterns = [
    path("api/start", views.start),
    path("api/join", views.join),
    path("api/group", views.group),
    path("api/location", views.location),
    path("api/checkin", views.checkin),
    path("api/leave", views.leave),
    path("", serve, {"path": "index.html", "document_root": settings.WEB}),
    re_path(r"^(?P<path>(?!api/).+)$", serve, {"document_root": settings.WEB}),
]
