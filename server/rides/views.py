"""Guest ride API. Each browser holds an opaque credential in session storage."""

import hashlib
import math
import secrets
import warnings
from datetime import timedelta
from django.db import transaction
from django.utils.timezone import now
from PIL import Image
from rest_framework import serializers as s
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError
from .models import Ride, Rider, Reward

RADIUS, MAX_ERROR, DWELL, MAX_GAP = 100, 50, 15, 20


class Coordinates(s.Serializer):
    lat = s.FloatField(min_value=-90, max_value=90)
    lng = s.FloatField(min_value=-180, max_value=180)

    def validate(self, attrs):
        for value in attrs.values():
            if isinstance(value, float) and not math.isfinite(value):
                raise ValidationError("Invalid coordinates.")
        return attrs


class Create(Coordinates):
    title = s.CharField(max_length=60)
    name = s.CharField(max_length=30)
    target = s.CharField(max_length=60)


class Join(s.Serializer):
    name = s.CharField(max_length=30)
    code = s.CharField(max_length=8)


class Fix(Coordinates):
    accuracy = s.FloatField(min_value=0.01, max_value=10000000)
    captured = s.FloatField()


def parse(schema, request):
    form = schema(data=request.data)
    form.is_valid(raise_exception=True)
    return form.validated_data


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def current(request):
    key = request.headers.get("Authorization", "").removeprefix("Bearer ")
    rider = (
        Rider.objects.select_related("ride").filter(token_digest=digest(key)).first()
    )
    if not rider:
        raise PermissionDenied("Ride ended or session unavailable.")
    return rider


def register(ride, name, host):
    key = secrets.token_urlsafe(32)
    Rider.objects.create(ride=ride, name=name, host=host, token_digest=digest(key))
    return Response({"token": key}, status=201)


@api_view(["POST"])
@transaction.atomic
def start(request):
    info = parse(Create, request)
    name = info.pop("name")
    code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8))
    return register(Ride.objects.create(code=code, **info), name, True)


@api_view(["POST"])
@transaction.atomic
def join(request):
    info = parse(Join, request)
    ride = Ride.objects.filter(code=info["code"].upper()).first()
    if not ride:
        return Response({"detail": "Check your ride code with the host."}, status=404)
    if ride.riders.count() >= 15:
        return Response({"detail": "This ride is full."}, status=409)
    return register(ride, info["name"], False)


def age(rider, time):
    if not rider.updated:
        return None
    received_age = (time - rider.updated).total_seconds()
    if rider.captured is None:
        return received_age
    # A delayed upload must not extend freshness. A fast phone clock cannot either.
    return max(received_age, time.timestamp() - rider.captured / 1000)


@api_view(["GET"])
def group(request):
    me = current(request)
    ride = me.ride
    time = now()
    riders = []
    for r in ride.riders.select_related("reward").order_by("id"):
        seconds = age(r, time)
        riders.append(
            dict(
                id=r.id,
                name=r.name,
                lat=r.lat,
                lng=r.lng,
                accuracy=r.accuracy,
                distance=r.distance,
                age=seconds,
                arrived=r.arrived and seconds is not None and seconds <= MAX_GAP,
                points=r.reward.points if hasattr(r, "reward") else 0,
            )
        )
    return Response(
        dict(
            title=ride.title,
            target=ride.target,
            lat=ride.lat,
            lng=ride.lng,
            code=ride.code if me.host else None,
            host=me.host,
            me=me.id,
            riders=riders,
        ),
        headers={"Cache-Control": "no-store"},
    )


def metres(a, b, c, d):
    x = math.sin(math.radians(c - a) / 2) ** 2
    y = (
        math.cos(math.radians(a))
        * math.cos(math.radians(c))
        * math.sin(math.radians(d - b) / 2) ** 2
    )
    return 12742000 * math.asin(math.sqrt(min(1, x + y)))


def erase_location(r):
    r.lat = r.lng = r.updated = r.distance = r.accuracy = r.entered = None
    r.captured = None
    r.arrived = False
    r.save()


@api_view(["POST", "DELETE"])
@transaction.atomic
def location(request):
    r = current(request)
    if request.method == "DELETE":
        erase_location(r)
        return Response({})
    data = parse(Fix, request)
    time = now()
    if abs(time.timestamp() - data["captured"] / 1000) > MAX_GAP:
        raise ValidationError("Old GPS reading. Check the phone clock and retry.")
    if r.captured is not None and data["captured"] <= r.captured:
        raise ValidationError(
            "Waiting for a newer GPS reading. Try again in a few seconds."
        )
    previous_age = age(r, time)
    r.captured = data["captured"]
    r.lat, r.lng, r.accuracy = data["lat"], data["lng"], data["accuracy"]
    r.distance = metres(r.lat, r.lng, r.ride.lat, r.ride.lng)
    inside = r.distance + r.accuracy <= RADIUS and r.accuracy <= MAX_ERROR
    if not inside:
        r.entered = None
    elif not r.entered or previous_age is None or previous_age > MAX_GAP:
        r.entered = time
    r.updated = time
    r.arrived = bool(r.entered and time - r.entered >= timedelta(seconds=DWELL))
    r.save()
    return Response({"arrived": r.arrived})


@api_view(["POST"])
@transaction.atomic
def checkin(request):
    r = current(request)
    if hasattr(r, "reward"):
        return Response({"detail": "Already rewarded for this ride."}, status=409)
    if not r.arrived or age(r, now()) > MAX_GAP:
        raise ValidationError(
            "Stay near the checkpoint with location sharing on and try again."
        )
    photo = request.FILES.get("photo")
    if not photo or photo.size > 2_000_000:
        raise ValidationError("Use a new camera photo under 2 MB.")
    # Decode for integrity only. Never save photo bytes, EXIF or a face template.
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(photo, formats=["JPEG"]) as image:
                if min(image.size) < 120 or max(image.size) > 1600:
                    raise ValueError()
                image.load()
    except (
        OSError,
        ValueError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ):
        raise ValidationError("Invalid photo. Please retake it.")
    award = Reward.objects.create(rider=r)
    return Response({"points": award.points}, status=201)


@api_view(["POST"])
@transaction.atomic
def leave(request):
    r = current(request)
    if r.host:
        r.ride.delete()
    else:
        r.delete()
    return Response({})


def expire_old_rides(get_response):
    """Lazy expiry so abandoned local demos don't accumulate indefinitely."""

    def middleware(request):
        if request.path.startswith("/api/"):
            expired = Ride.objects.filter(created__lt=now() - timedelta(hours=12))
            if expired.exists():
                expired.delete()
        return get_response(request)

    return middleware
