"""Bounded exact prefix verification for historical transfers (read-only)."""
import time
import urllib.error
import urllib.parse
import urllib.request

WINDOW = 50_000


def exact_window(base, key, low, high):
    query = urllib.parse.urlencode({"select": "id", "and": f"(id.gte.{low},id.lte.{high})", "limit": 1})
    headers = {"apikey": key, "Prefer": "count=exact", "Accept": "application/json"}
    if key.startswith("eyJ"):
        headers["Authorization"] = "Bearer " + key
    req = urllib.request.Request(base + "/rest/v1/moi_real_price_transactions?" + query, headers=headers)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=20) as response:
                count = int(response.headers["Content-Range"].split("/")[-1])
                if not 0 <= count <= high - low + 1:
                    raise ValueError("Invalid exact count")
                return count
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise RuntimeError("Exact window unavailable") from None
        except (OSError, ValueError, KeyError):
            if attempt == 2:
                raise RuntimeError("Exact window unavailable") from None
        time.sleep(5 * (attempt + 1))
    raise RuntimeError("Exact window unavailable")


def verify_prefix(stage, prod, cursor, *, count_window=exact_window, window=WINDOW):
    """Compare each ID interval, not just aggregate counts. No write requests.
    Matching counts do not prove row content identity; the write RPC still
    verifies each chunk. A mismatch requires separate ID/key reconciliation.
    """
    if cursor <= 0 or window <= 0:
        raise ValueError("Invalid prefix boundary")
    total = 0
    for low in range(1, cursor + 1, window):
        high = min(cursor, low + window - 1)
        source = count_window(*stage, low, high)
        target = count_window(*prod, low, high)
        if source != target:
            raise RuntimeError(f"Unsafe prefix gap in IDs {low}-{high}: staging {source}, Production {target}")
        total += target
    return total
