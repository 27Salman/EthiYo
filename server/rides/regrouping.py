"""Compare known stops without routing requests or retaining rider positions."""

from .tracking import gap, reliable


def farthest(stop, riders):
    """Largest straight-line distance, with bounds from reported accuracy."""
    readings = [(gap(r, stop), r.accuracy) for r in riders]
    return (
        max(d for d, _ in readings),
        max(max(0, d - error) for d, error in readings),
        max(d + error for d, error in readings),
    )


def compare_stops(ride, meetup, riders, time):
    # Called only for a confirmed split, which requires at least two good fixes.
    active = [r for r in riders if reliable(r, time)]
    checkpoint, low, high = farthest(ride, active)
    option, option_low, option_high = farthest(meetup, active)
    if len(active) != len(riders):
        result = "incomplete"
    elif option_high < low:
        result = "meetup"
    elif high < option_low:
        result = "checkpoint"
    else:
        result = "uncertain"
    return dict(checkpoint=checkpoint, meetup=option, result=result, count=len(active))


def meetup_state(ride, members, me, split, time):
    meetup = getattr(ride, "meetup", None)
    if not meetup:
        return None
    state = dict(
        id=meetup.pk,
        name=meetup.name,
        lat=meetup.lat,
        lng=meetup.lng,
        confirmed=meetup.confirmed,
        distance=gap(me, meetup) if reliable(me, time) else None,
    )
    if not meetup.confirmed:
        replies = dict(meetup.replies.values_list("rider_id", "reachable"))
        yes = sum(replies.values())
        state.update(
            reply=replies.get(me.pk),
            yes=yes,
            no=len(replies) - yes,
            comparison=compare_stops(ride, meetup, members, time) if split else None,
        )
    return state
