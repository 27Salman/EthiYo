"""Stop preferences are independent of location, break requests and meetups."""


def tally(poll, ballots, total):
    counts = [0] * len(poll.stops)
    abstained = 0
    for choice in ballots.values():
        if choice is None:
            abstained += 1
        else:
            counts[choice] += 1
    best = max(counts)
    tied = best > 0 and counts.count(best) > 1
    return dict(
        counts=counts,
        total=total,
        pending=total - len(ballots),
        abstained=abstained,
        tied=tied,
        winner=counts.index(best) if best and not tied else None,
    )


def poll_state(ride, members, me):
    poll = getattr(ride, "stop_poll", None)
    if not poll:
        return None
    state = dict(id=poll.pk, stops=poll.stops, closed=poll.result is not None)
    if poll.result is not None:
        return {**state, **poll.result, "mine": None}
    ids = [member.pk for member in members]
    ballots = dict(poll.votes.filter(rider_id__in=ids).values_list("rider_id", "choice"))
    mine = ballots.get(me.pk)
    if me.pk in ballots and mine is None:
        mine = "abstain"
    state.update(tally(poll, ballots, len(ids)))
    return {**state, "mine": mine, "winner": None}
