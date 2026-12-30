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
from .models import Meetup, MeetupReply, Ride, Rider, Reward, StopPoll, StopVote
from .regrouping import meetup_state
from .tracking import MAX_ERROR, MAX_GAP, age, metres, separation, update_split
from .voting import poll_state, tally

RADIUS, DWELL = 100, 15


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


class MeetingPoint(Coordinates):
    name = s.CharField(max_length=60)


class StopOptions(s.Serializer):
    stops = MeetingPoint(many=True, min_length=1, max_length=3)


def parse(schema, request):
    form = schema(data=request.data)
    form.is_valid(raise_exception=True)
    return form.validated_data


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def current(request):
    key = request.headers.get("Authorization", "").removeprefix("Bearer ")
    rider = (
        Rider.objects.select_related("ride__meetup")
        .filter(token_digest=digest(key))
        .first()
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


@api_view(["GET"])
def group(request):
    me = current(request)
    ride = me.ride
    time = now()
    riders = []
    members = list(ride.riders.select_related("reward").order_by("id"))
    split = separation(ride, members, time)
    for r in members:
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
            separation=split,
            meetup=meetup_state(ride, members, me, split, time),
            poll=poll_state(ride, members, me),
            breaks=dict(count=sum(r.needs_break for r in members), mine=me.needs_break),
        ),
        headers={"Cache-Control": "no-store"},
    )


def require_host(rider):
    if not rider.host:
        raise PermissionDenied("Only the host can do that.")


def conflict(message):
    return Response({"detail": message}, status=409)


@api_view(["PUT"])
@transaction.atomic
def request_break(request):
    rider = current(request)
    if not isinstance(request.data, dict) or not isinstance(
        request.data.get("requested"), bool
    ):
        raise ValidationError("Choose whether you need a break.")
    rider.needs_break = request.data["requested"]
    rider.save(update_fields=["needs_break"])
    return Response({})


@api_view(["POST"])
@transaction.atomic
def start_poll(request):
    rider = current(request)
    require_host(rider)
    ride = rider.ride
    if hasattr(ride, "stop_poll"):
        return conflict("Clear the previous vote before starting another.")
    checkpoint = dict(name=ride.target, lat=ride.lat, lng=ride.lng)
    stops = [checkpoint, *parse(StopOptions, request)["stops"]]
    names = {stop["name"].casefold() for stop in stops}
    pins = {(stop["lat"], stop["lng"]) for stop in stops}
    if len(names) != len(stops) or len(pins) != len(stops):
        raise ValidationError("Give each stop a different name and map pin.")
    poll = StopPoll.objects.create(ride=ride, stops=stops)
    return Response({"id": poll.pk}, status=201)


@api_view(["PUT", "POST", "DELETE"])
@transaction.atomic
def manage_poll(request, pk):
    rider = current(request)
    poll = getattr(rider.ride, "stop_poll", None)
    if not poll or poll.pk != pk:
        return conflict("This vote is no longer current. Refresh the ride.")
    if request.method != "PUT":
        require_host(rider)
    if request.method == "DELETE":
        poll.delete()
        return Response({})
    if poll.result is not None:
        return conflict("Voting has closed.")
    if request.method == "PUT":
        choice = request.data.get("choice") if isinstance(request.data, dict) else None
        if choice == "abstain":
            choice = None
        elif type(choice) is not int or not 0 <= choice < len(poll.stops):
            raise ValidationError("Choose a listed stop or abstain.")
        StopVote.objects.update_or_create(
            poll=poll, rider=rider, defaults={"choice": choice}
        )
        return Response({})

    ballots = dict(poll.votes.values_list("rider_id", "choice"))
    result = tally(poll, ballots, rider.ride.riders.count())
    if result["pending"]:
        return conflict("Wait for each rider to vote or abstain.")
    if result["tied"]:
        return conflict("The vote is tied. Change a vote or cancel this poll.")
    poll.result = result
    poll.save(update_fields=["result"])
    poll.votes.all().delete()
    return Response({})


@api_view(["POST"])
@transaction.atomic
def propose_meetup(request):
    host = current(request)
    require_host(host)
    ride = host.ride
    point = parse(MeetingPoint, request)
    if hasattr(ride, "meetup"):
        return conflict("Clear the existing stop before proposing another.")
    if not separation(ride, list(ride.riders.all()), now()):
        return conflict("Wait for a confirmed split before proposing a stop.")
    meetup = Meetup.objects.create(ride=ride, **point)
    return Response({"id": meetup.pk}, status=201)


@api_view(["PUT", "POST", "DELETE"])
@transaction.atomic
def manage_meetup(request, pk):
    rider = current(request)
    ride = rider.ride
    meetup = getattr(ride, "meetup", None)
    # A delayed response to a previous pin must never apply to its replacement.
    if not meetup or meetup.pk != pk:
        return conflict("This stop is no longer current. Check the latest plan.")
    if request.method != "PUT":
        require_host(rider)
    if request.method == "DELETE":
        meetup.delete()
        return Response({})
    if meetup.confirmed:
        return conflict("The host has already confirmed this meetup.")
    if request.method == "PUT":
        if not isinstance(request.data, dict) or not isinstance(
            request.data.get("reachable"), bool
        ):
            raise ValidationError("Choose whether you can reach this stop.")
        MeetupReply.objects.update_or_create(
            meetup=meetup, rider=rider, defaults={"reachable": request.data["reachable"]}
        )
        return Response({})

    members = list(ride.riders.all())
    if not separation(ride, members, now()):
        return conflict("The split is no longer confirmed. Check the ride map.")
    ready = set(meetup.replies.filter(reachable=True).values_list("rider_id", flat=True))
    if ready != {r.pk for r in members}:
        return conflict("Every rider must confirm they can reach this stop.")
    meetup.confirmed = True
    meetup.save(update_fields=["confirmed"])
    return Response({})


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
        update_split(r.ride, now())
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
    interrupted = previous_age is not None and previous_age > MAX_GAP
    update_split(r.ride, time, interrupted=interrupted and r.accuracy <= MAX_ERROR)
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
        update_split(r.ride, now())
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
