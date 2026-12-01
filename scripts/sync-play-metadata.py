#!/usr/bin/env python3
"""Syncs fastlane/metadata/android/<locale> listing text to Google Play Console."""

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2 import service_account

PACKAGE_NAME = "com.triworkster.kocumbenimmobileapp"
META_ROOT = Path(__file__).resolve().parent.parent / "fastlane" / "metadata" / "android"
ENV_FILE = Path(__file__).resolve().parent.parent / ".env.release"


def load_env_file(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def api_request(token: str, method: str, path: str, body=None):
    url = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PACKAGE_NAME}{path}"
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method=method,
    )
    try:
        with urllib.request.urlopen(req) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {exc.code} on {method} {path}: {err_body}") from exc


def load_locale_metadata(locale_dir: Path) -> dict:
    title = (locale_dir / "title.txt").read_text(encoding="utf-8").strip()
    short_desc = (locale_dir / "short_description.txt").read_text(encoding="utf-8").strip()
    full_desc = (locale_dir / "full_description.txt").read_text(encoding="utf-8").strip()

    if len(title) > 30:
        raise ValueError(f"{locale_dir.name} title exceeds 30 chars ({len(title)})")
    if len(short_desc) > 80:
        raise ValueError(f"{locale_dir.name} short_description exceeds 80 chars ({len(short_desc)})")
    if len(full_desc) > 4000:
        raise ValueError(f"{locale_dir.name} full_description exceeds 4000 chars ({len(full_desc)})")

    return {
        "language": locale_dir.name,
        "title": title,
        "shortDescription": short_desc,
        "fullDescription": full_desc,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Upload Android store listing metadata to Google Play Console.")
    parser.add_argument("--dry-run", action="store_true", help="Validate files locally without calling Google Play API.")
    parser.add_argument("--changes-not-sent-for-review", action="store_true", help="Pass changesNotSentForReview=true on commit.")
    args = parser.parse_args()

    load_env_file(ENV_FILE)
    locale_dirs = sorted([p for p in META_ROOT.iterdir() if p.is_dir() and (p / "title.txt").exists()])
    if not locale_dirs:
        print(f"No metadata locales found under {META_ROOT}", file=sys.stderr)
        return 1

    payloads = [load_locale_metadata(d) for d in locale_dirs]
    for p in payloads:
        print(
            f"[{p['language']}] title={len(p['title'])}/30 | "
            f"short={len(p['shortDescription'])}/80 | full={len(p['fullDescription'])}/4000"
        )

    if args.dry_run:
        print("Dry run passed.")
        return 0

    key_path = os.environ.get("PLAY_JSON_KEY_PATH")
    if not key_path or not Path(key_path).exists():
        print("PLAY_JSON_KEY_PATH is missing or file does not exist.", file=sys.stderr)
        return 1

    creds = service_account.Credentials.from_service_account_file(
        key_path,
        scopes=["https://www.googleapis.com/auth/androidpublisher"],
    )
    creds.refresh(Request())
    token = creds.token

    edit = api_request(token, "POST", "/edits", {})
    edit_id = edit["id"]
    try:
        for p in payloads:
            api_request(token, "PATCH", f"/edits/{edit_id}/listings/{p['language']}", p)
            print(f"Patched listing: {p['language']}")

        commit_path = f"/edits/{edit_id}:commit"
        if args.changes_not_sent_for_review:
            commit_path += "?changesNotSentForReview=true"

        api_request(token, "POST", commit_path, {})
        print("Google Play listing updated and committed successfully.")
        return 0
    except Exception as exc:
        print(f"Failed to commit Play Console edit: {exc}", file=sys.stderr)
        try:
            api_request(token, "DELETE", f"/edits/{edit_id}")
        except Exception:
            pass
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
