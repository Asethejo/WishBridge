import time
from collections import defaultdict, deque
from fastapi import HTTPException, Request

_hits: dict[str, deque] = defaultdict(deque)


def _client_ip(request: Request) -> str:
    # Behind a proxy (Render), the first X-Forwarded-For entry is the client.
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(name: str, limit: int, window_seconds: int = 900):
    """In-memory sliding-window limiter. Suitable for one instance; use Redis for multi-instance scale."""
    def dependency(request: Request):
        key = f"{name}:{_client_ip(request)}"
        now = time.time()
        q = _hits[key]
        while q and now - q[0] > window_seconds:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(429, "Too many attempts. Please wait a while and try again.")
        q.append(now)
    return dependency
