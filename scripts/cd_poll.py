
#!/usr/bin/env python3

import json
import re
import subprocess
import sys
from pathlib import Path
from urllib.request import Request, urlopen

PROJECT = Path("/home/ubuntu/paytrack")
STATE_DIR = Path("/var/lib/paytrack-cd")

API_URL = (
    "https://api.github.com/repos/"
    "Pasindu-Dhanushka/paytrack/"
    "actions/workflows/publish.yml/runs"
    "?branch=main&event=push&per_page=1"
)


def main():
    print("Checking GitHub for a new PayTrack release...", flush=True)

    request = Request(
        API_URL,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "paytrack-cd"
        }
    )

    with urlopen(request, timeout=20) as response:
        data = json.load(response)

    runs = data.get("workflow_runs", [])

    if not runs:
        print("No publishing workflow runs found.")
        return 0

    latest = runs[0]
    status = latest.get("status")
    conclusion = latest.get("conclusion")
    sha = latest.get("head_sha", "")

    print(f"Workflow: {status} / {conclusion}")
    print(f"Commit: {sha}")

    if status != "completed" or conclusion != "success":
        print("Latest publishing workflow is not successful. Skipping.")
        return 0

    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise ValueError("Invalid commit SHA received from GitHub")

    STATE_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)

    deployed_file = STATE_DIR / "last-deployed-sha"
    failed_file = STATE_DIR / "failed-sha"

    if deployed_file.exists() and deployed_file.read_text().strip() == sha:
        print("This version is already deployed.")
        return 0

    if failed_file.exists() and failed_file.read_text().strip() == sha:
        print("This version previously failed. Skipping automatic retry.")
        return 0

    print("New successful version found. Deploying...", flush=True)

    result = subprocess.run(
        [
            "/usr/bin/bash",
            str(PROJECT / "scripts/deploy.sh"),
            f"sha-{sha}"
        ],
        cwd=PROJECT,
        check=False
    )

    if result.returncode == 0:
        deployed_file.write_text(sha + "\n")
        failed_file.unlink(missing_ok=True)

        print("Automatic deployment successful!", flush=True)
        return 0

    failed_file.write_text(sha + "\n")
    print(
        f"Deployment unsuccessful. Exit code: {result.returncode}. "
        "Check deployment and rollback logs.",
        flush=True
    )
    return 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print(f"CD error: {error}", file=sys.stderr, flush=True)
        sys.exit(1)

