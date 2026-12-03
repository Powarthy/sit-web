"""Refresh the public menu file and follow the Netlify deploy from Hermes."""

import argparse
import base64
import fcntl
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

REMOTE = "https://github.com/Powarthy/sit-web.git"
SNAPSHOT = "data/published-brunch-menus.json"
SYNC = ["node", "--experimental-strip-types", "scripts/sync-brunch-menus.ts"]


def run(args, cwd, env=None, timeout=60):
    return subprocess.check_output(args, cwd=cwd, env=env, text=True, timeout=timeout).strip()


def git(repo, *args, env=None, timeout=60):
    return run(["git", *args], repo, env, timeout)


def push_env(token):
    auth = base64.b64encode(("x-access-token:" + token).encode()).decode()
    return {
        **os.environ,
        "GIT_TERMINAL_PROMPT": "0",
        "GIT_CONFIG_COUNT": "2",
        "GIT_CONFIG_KEY_0": f"http.{REMOTE}.extraHeader",
        "GIT_CONFIG_VALUE_0": "Authorization: Basic " + auth,
        "GIT_CONFIG_KEY_1": "http.followRedirects",
        "GIT_CONFIG_VALUE_1": "false",
    }


def snapshot_hash(repo):
    return hashlib.sha256((repo / SNAPSHOT).read_bytes()).hexdigest()


def save_state(path, state):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(state) + "\n")
    temporary.replace(path)


def follow_deploy(repo, state_path):
    state = json.loads(state_path.read_text())
    if snapshot_hash(repo) != state["snapshotHash"]:
        raise RuntimeError("The published branch differs from the pending menu update.")
    try:
        result = json.loads(run([*SYNC, "--verify"], repo, timeout=40))
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        state["checks"] += 1
        save_state(state_path, state)
        if state["checks"] == 3:
            print("Menus brunch : le déploiement Netlify reste à vérifier. " + state["commit"])
        return False

    state_path.unlink()
    print("Menus brunch déployés et vérifiés dans les trois langues. " + state["commit"])
    if "reservationReadError" in result:
        print("La lecture des créneaux reste momentanément indisponible sur le site.")
    return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--state-dir", required=True, type=Path)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    state_dir = args.state_dir.resolve()
    state_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
    repo = state_dir / "sit-web"
    state_path = state_dir / "pending.json"

    with (state_dir / "publication.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return

        if not (repo / ".git").is_dir():
            git(state_dir, "clone", "--depth=1", "--single-branch", "--branch", "final", REMOTE, str(repo), timeout=80)
        if git(repo, "remote", "get-url", "origin") != REMOTE or git(repo, "status", "--porcelain"):
            raise RuntimeError("Unexpected remote or local changes in the Hermes checkout.")
        git(repo, "fetch", "--depth=1", "origin", "final")
        git(repo, "switch", "--detach", "FETCH_HEAD")

        if state_path.exists() and not args.dry_run:
            if not follow_deploy(repo, state_path):
                return

        result = json.loads(run(SYNC, repo, timeout=25))
        if not result["changed"]:
            if args.dry_run:
                print(run([*SYNC, "--verify"], repo, timeout=40))
            return

        try:
            if git(repo, "diff", "--name-only") != SNAPSHOT:
                raise RuntimeError("The sync changed an unexpected file.")
            run(["node", "--experimental-strip-types", "--test",
                 "tests/published-brunch-menus.test.ts"], repo, timeout=15)
            if args.dry_run:
                print(json.dumps(result))
                return

            token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
            author_email = os.environ.get("BRUNCH_GIT_AUTHOR_EMAIL")
            if not token or not author_email:
                raise RuntimeError("Hermes needs its GitHub credential and a Netlify-authorized Git identity.")
            git(repo, "add", "--", SNAPSHOT)
            git(repo, "-c", "user.name=Hermès", "-c", "user.email=" + author_email,
                "commit", "-m", "Refresh published brunch menus from ToqueHub")
            state = {"commit": git(repo, "rev-parse", "HEAD"), "snapshotHash": snapshot_hash(repo), "checks": 0}
            try:
                git(repo, "push", "origin", "HEAD:refs/heads/final", env=push_env(token), timeout=25)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                # If the server accepted the update before the connection failed,
                # verify it rather than submitting the same change again.
                git(repo, "fetch", "--depth=1", "origin", "final")
                if git(repo, "rev-parse", "FETCH_HEAD") != state["commit"]:
                    raise
            save_state(state_path, state)
            print("Menus brunch transmis à Netlify. Vérification après publication. " + state["commit"])
        finally:
            # Only the generated snapshot is touched in this dedicated checkout.
            git(repo, "restore", "--staged", "--worktree", "--", SNAPSHOT)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, subprocess.SubprocessError, OSError) as exc:
        print("Publication des menus brunch bloquée : " + str(exc), file=sys.stderr)
        sys.exit(1)
