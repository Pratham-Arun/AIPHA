"""
In-memory sliding-window rate limiter for login attempts.

Limits: 10 attempts per IP per 60 seconds.
For production deployment with multiple workers, replace with a Redis-backed
implementation (e.g. slowapi with redis storage).
"""
from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock

_MAX_ATTEMPTS = 10
_WINDOW_SECONDS = 60

_lock = Lock()
# Maps IP address → deque of UTC timestamps (seconds)
_attempts: dict[str, deque] = defaultdict(deque)


def check_rate_limit(ip: str) -> tuple[bool, int]:
    """
    Check whether the given IP has exceeded the login rate limit.

    Returns:
        (allowed, retry_after_seconds)
        allowed=True means the request may proceed.
        retry_after_seconds is 0 when allowed, otherwise seconds until window resets.
    """
    now = time.time()
    cutoff = now - _WINDOW_SECONDS

    with _lock:
        window = _attempts[ip]

        # Purge timestamps outside the current window
        while window and window[0] < cutoff:
            window.popleft()

        if len(window) >= _MAX_ATTEMPTS:
            # Time until the oldest attempt ages out
            retry_after = int(_WINDOW_SECONDS - (now - window[0])) + 1
            return False, retry_after

        window.append(now)
        return True, 0


def reset_rate_limit(ip: str) -> None:
    """Clear the attempt counter for an IP (e.g. after successful login)."""
    with _lock:
        _attempts.pop(ip, None)
