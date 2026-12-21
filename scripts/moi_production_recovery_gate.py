#!/usr/bin/env python3
"""Read-only Actions history gate. Never authorizes recovery of a failed writer."""
import datetime as dt
import json
import os
import urllib.request

WORKFLOW = "moi-production-paced-resume.yml"
WRITER = "paced-resume"
COOLDOWN = "cooldown"
UTC = dt.timezone.utc
BLOCKED = "review_required"


def decision(runs, get_jobs, now, current_id):
    """Runs must be newest first. An unclassified history is never authorization."""
    for run in runs:
        if str(run.get("id")) == str(current_id):
            continue
        if run.get("run_attempt", 1) != 1:
            return False, BLOCKED, "Re-run history requires manual reconciliation"
        jobs = get_jobs(run)
        writers = [j for j in jobs if j.get("name") == WRITER]
        gates = [j for j in jobs if j.get("name") == COOLDOWN]
        if len(writers) != 1 or len(gates) != 1:
            return False, BLOCKED, "Incomplete or ambiguous job history"
        writer, gate = writers[0], gates[0]
        state = writer.get("conclusion")
        if state == "skipped":
            # A skipped writer proves this run did not execute the transfer.
            # A successful hold or legacy failed cooldown must not mask a real
            # writer failure further back.
            if gate.get("conclusion") not in ("success", "failure"):
                return False, BLOCKED, "Unclassified skipped writer"
            continue
        if state != "success" or gate.get("conclusion") != "success" or run.get("conclusion") != "success":
            return False, BLOCKED, f"Transfer run {run.get('run_number')} requires manual reconciliation"
        try:
            finished = dt.datetime.fromisoformat(run["updated_at"].replace("Z", "+00:00"))
            elapsed = (now - finished).total_seconds()
        except (KeyError, TypeError, ValueError):
            return False, BLOCKED, "Invalid transfer completion time"
        if elapsed < 7200:
            return False, "cooldown", "Two-hour quiet period not satisfied"
        return True, "ready", "Last transfer successful and cooldown satisfied"
    return False, BLOCKED, "No verified transfer in bounded history"


def main():
    repo = os.environ["GITHUB_REPOSITORY"]
    token = os.environ["GH_TOKEN"]
    current = os.environ["GITHUB_RUN_ID"]
    root = f"https://api.github.com/repos/{repo}/actions"
    headers = {"Accept": "application/vnd.github+json",
               "X-GitHub-Api-Version": "2022-11-28", "Authorization": "Bearer " + token}

    def get(url):
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=15) as r:
            return json.load(r)

    def jobs(run):
        # Latest attempt, bounded pages: this workflow has exactly two jobs.
        return get(root + f"/runs/{int(run['id'])}/jobs?filter=latest&per_page=100")["jobs"]

    try:
        runs = get(root + f"/workflows/{WORKFLOW}/runs?status=completed&per_page=100")["workflow_runs"]
        proceed, state, reason = decision(runs, jobs, dt.datetime.now(UTC), current)
    except Exception:
        # No backend exception content, URLs or credentials in logs.
        proceed, state, reason = False, "gate_error", "Actions history unavailable; no transfer authorized"
    print(f"{state}: {reason}", flush=True)
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        f.write(f"proceed={str(proceed).lower()}\nstate={state}\n")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(f"## Historical transfer gate\n\n- State: {state}\n- {reason}\n")
    # Genuine gate infrastructure failure still alerts; deliberate holds do not.
    if state == "gate_error":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
