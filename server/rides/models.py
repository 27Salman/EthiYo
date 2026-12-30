from django.db import models


class Ride(models.Model):
    code = models.CharField(max_length=8, unique=True)
    title = models.CharField(max_length=60)
    target = models.CharField(max_length=60)
    lat = models.FloatField()
    lng = models.FloatField()
    created = models.DateTimeField(auto_now_add=True)
    split_groups = models.JSONField(default=list)
    split_since = models.DateTimeField(null=True)


class Rider(models.Model):
    ride = models.ForeignKey(Ride, on_delete=models.CASCADE, related_name="riders")
    name = models.CharField(max_length=30)
    host = models.BooleanField(default=False)
    needs_break = models.BooleanField(default=False)
    token_digest = models.CharField(max_length=64, unique=True)
    lat = models.FloatField(null=True)
    lng = models.FloatField(null=True)
    accuracy = models.FloatField(null=True)
    distance = models.FloatField(null=True)
    captured = models.FloatField(null=True)
    updated = models.DateTimeField(null=True)
    entered = models.DateTimeField(null=True)
    arrived = models.BooleanField(default=False)


class Reward(models.Model):
    # One milestone per ride in this version. Enforce uniqueness in SQLite.
    rider = models.OneToOneField(Rider, on_delete=models.CASCADE, related_name="reward")
    points = models.PositiveIntegerField(default=25)
    created = models.DateTimeField(auto_now_add=True)


class Meetup(models.Model):
    """One host-pinned stop. A temporary meetup never moves the checkpoint."""

    ride = models.OneToOneField(Ride, on_delete=models.CASCADE)
    name = models.CharField(max_length=60)
    lat = models.FloatField()
    lng = models.FloatField()
    confirmed = models.BooleanField(default=False)


class MeetupReply(models.Model):
    meetup = models.ForeignKey(Meetup, on_delete=models.CASCADE, related_name="replies")
    rider = models.OneToOneField(Rider, on_delete=models.CASCADE)
    reachable = models.BooleanField()


class StopPoll(models.Model):
    ride = models.OneToOneField(Ride, on_delete=models.CASCADE, related_name="stop_poll")
    # Immutable for this poll. Index zero is always the ride checkpoint.
    stops = models.JSONField()
    # Freeze just the final tally so later roster changes cannot alter it.
    result = models.JSONField(null=True)


class StopVote(models.Model):
    poll = models.ForeignKey(StopPoll, on_delete=models.CASCADE, related_name="votes")
    rider = models.OneToOneField(Rider, on_delete=models.CASCADE)
    # A null choice records an explicit abstention. No row means no reply yet.
    choice = models.PositiveSmallIntegerField(null=True)
