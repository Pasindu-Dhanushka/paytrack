
#!/usr/bin/env python3

import time
import logging
from pathlib import Path
from urllib.request import urlopen
from urllib.error import HTTPError, URLError

BASE_URL = "http://127.0.0.1:3000"
INTERVAL = 10
TIMEOUT = 5
SLOW_RESPONSE_MS = 1000

LOG_DIR = Path.home() / "paytrack-logs"
LOG_DIR.mkdir(mode=0o700, exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    handlers=[
        logging.FileHandler(LOG_DIR / "monitor.log"),
        logging.StreamHandler()
    ]
)


def check_endpoint(path, expected_status):
    start = time.monotonic()

    try:
        with urlopen(BASE_URL + path, timeout=TIMEOUT) as response:
            status = response.status

    except HTTPError as error:
        status = error.code

    except (URLError, TimeoutError) as error:
        logging.error("%s | Connection failed: %s", path, error)
        return False

    elapsed = (time.monotonic() - start) * 1000

    if status != expected_status:
        logging.error(
            "%s | Expected=%s Actual=%s | %.2f ms",
            path, expected_status, status, elapsed
        )
        return False

    if elapsed > SLOW_RESPONSE_MS:
        logging.warning(
            "%s | Slow response | %.2f ms",
            path, elapsed
        )
    else:
        logging.info(
            "%s | HTTP %s | %.2f ms",
            path, status, elapsed
        )

    return True


def monitor():
    logging.info("PayTrack monitoring started")

    while True:
        health = check_endpoint("/actuator/health", 200)
        security = check_endpoint("/api/expenses", 401)

        if health and security:
            logging.info("PayTrack status: HEALTHY")
        else:
            logging.error("PayTrack status: UNHEALTHY")

        time.sleep(INTERVAL)


if __name__ == "__main__":
    try:
        monitor()
    except KeyboardInterrupt:
        logging.info("Monitoring stopped")
