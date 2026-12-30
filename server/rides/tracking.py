"""Shared GPS quality rules and separation detection for rides of up to 15."""

import math
from datetime import timedelta
from itertools import combinations

MAX_ERROR, MAX_GAP = 50, 20
LINK_METRES = 300
SPLIT_DWELL = timedelta(seconds=15)


def age(rider, time):
    if not rider.updated:
        return None
    received_age = (time - rider.updated).total_seconds()
    if rider.captured is None:
        return received_age
    # A delayed upload must not extend freshness. A fast phone clock cannot either.
    return max(received_age, time.timestamp() - rider.captured / 1000)


def metres(a, b, c, d):
    x = math.sin(math.radians(c - a) / 2) ** 2
    y = (
        math.cos(math.radians(a))
        * math.cos(math.radians(c))
        * math.sin(math.radians(d - b) / 2) ** 2
    )
    return 12742000 * math.asin(math.sqrt(min(1, x + y)))


def reliable(rider, time):
    return (
        rider.updated is not None
        and rider.captured is not None
        and rider.lat is not None
        and rider.lng is not None
        and rider.accuracy is not None
        and rider.accuracy <= MAX_ERROR
        and age(rider, time) <= MAX_GAP
    )


def gap(a, b):
    return metres(a.lat, a.lng, b.lat, b.lng)


def clusters(riders):
    # A line of riders is connected if each neighbour is within reach.
    # Treat uncertain distances as connected to avoid GPS drift alarms.
    neighbours = {r.pk: set() for r in riders}
    for a, b in combinations(riders, 2):
        if gap(a, b) <= LINK_METRES + a.accuracy + b.accuracy:
            neighbours[a.pk].add(b.pk)
            neighbours[b.pk].add(a.pk)

    groups = []
    remaining = set(neighbours)
    while remaining:
        component = set()
        pending = {min(remaining)}
        while pending:
            key = pending.pop()
            component.add(key)
            pending.update(neighbours[key] - component)
        remaining -= component
        groups.append(sorted(component))
    return groups if len(groups) > 1 else []


def update_split(ride, time, *, interrupted=False):
    """Called inside the transaction that changed the available positions."""
    groups = clusters([r for r in ride.riders.all() if reliable(r, time)])
    if groups == ride.split_groups and not (interrupted and groups):
        return
    ride.split_groups = groups
    ride.split_since = time if groups else None
    ride.save(update_fields=["split_groups", "split_since"])


def separation(ride, riders, time):
    """Polling alone cannot confirm separation. Every member needs another fix."""
    if ride.split_since is None:
        return None
    deadline = ride.split_since + SPLIT_DWELL
    active = [r for r in riders if reliable(r, time)]
    if time < deadline or clusters(active) != ride.split_groups:
        return None
    if any(
        r.updated < deadline or r.captured < deadline.timestamp() * 1000
        for r in active
    ):
        return None

    membership = {pk: i for i, group in enumerate(ride.split_groups) for pk in group}
    distance, first, second = min(
        (gap(a, b), a.pk, b.pk)
        for a, b in combinations(active, 2)
        if membership[a.pk] != membership[b.pk]
    )
    return dict(groups=ride.split_groups, closest=[first, second], distance=distance)
