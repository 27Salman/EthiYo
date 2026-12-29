"""Entry gate for the temporary HTTPS test. The local pilot never installs it."""

import secrets
import time

from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse, HttpResponseRedirect, JsonResponse
from django.shortcuts import render
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect

COOKIE = "__Host-rykoot-test"


@never_cache
@csrf_protect
def unlock(request):
    message = ""
    if request.method == "POST":
        # One small, shared test group. Keep failed guesses bounded across devices.
        key = "phone-test-attempts"
        cache.add(key, 0, 60)
        if cache.incr(key) > 20:
            return HttpResponse("Try again in one minute.", status=429)
        code = request.POST.get("code", "").replace(" ", "")
        if code.isascii() and secrets.compare_digest(code, settings.PHONE_CODE):
            response = HttpResponseRedirect("/")
            response.set_cookie(
                COOKIE, settings.PHONE_SESSION, secure=True, httponly=True,
                samesite="Strict", max_age=max(1, int(settings.PHONE_END - time.time())),
            )
            return response
        message = "Check the access code on the laptop and try again."
    return render(request, "rides/phone.html", {"error": message}, status=403 if message else 200)


def phone_gate(get_response):
    def check(request):
        if not request.is_secure() or time.time() >= settings.PHONE_END:
            return HttpResponse(status=403)
        host = request.get_host()
        if request.method not in ("GET", "HEAD"):
            if request.headers.get("Origin") != "https://" + host:
                return HttpResponse(status=403)
        value = request.COOKIES.get(COOKIE, "")
        if not value.isascii() or not secrets.compare_digest(value, settings.PHONE_SESSION):
            if request.path == "/" and request.method in ("GET", "POST"):
                return unlock(request)
            return JsonResponse({"detail": "Unlock the test first."}, status=403)
        return get_response(request)

    return check
