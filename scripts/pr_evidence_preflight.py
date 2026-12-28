"""Offline format check matching Repo Reality Evidence; not factual verification."""
import argparse
import json
import re
from pathlib import Path

REQUIRED = ("Scope", "Verification", "Evidence", "Limits", "Rollback")
HEADING_ALIASES = {
    "Scope": ("Scope", "Reality", "Focused repair on this existing PR"),
    "Verification": ("Verification", "Proof", "Current exact-head evidence"),
    "Evidence": ("Evidence", "Proof", "Current exact-head evidence"),
    "Limits": ("Limits", "Risk", "Bootstrap boundary"),
    "Rollback": ("Rollback",),
}

def mask_fenced_headings(body):
    # Code examples and logs may contain heading-like text, not actual sections.
    fence = None
    lines = []
    for line in body.splitlines(keepends=True):
        marker = re.match(r"^ {0,3}(`{3,}|~{3,})([^\r\n]*)", line)
        if fence is not None:
            lines.append("    " + line)
            if (marker and marker[1][0] == fence[0]
                    and len(marker[1]) >= len(fence) and not marker[2].strip()):
                fence = None
        else:
            lines.append(line)
            if marker and (marker[1][0] != "`" or "`" not in marker[2]):
                fence = marker[1]
    return "".join(lines)

def missing_sections(body):
    # Hidden machine receipts and template comments are not visible evidence.
    body = re.sub(r"<!--.*?(?:-->|\Z)", "", body, flags=re.S)
    body = mask_fenced_headings(body)
    missing = []
    for label in REQUIRED:
        values = []
        for heading in HEADING_ALIASES.get(label, (label,)):
            # A sibling or parent heading ends the section; subheadings stay in it.
            pattern = (r"(?ims)^ {0,3}#{2,3}[ \t]+" + re.escape(heading)
                       + r"[ \t]*(?:\r?\n|\Z)(.*?)(?=^ {0,3}#{1,3}(?:[ \t]|\r?$)|\Z)")
            match = re.search(pattern, body)
            values.append(match.group(1).strip() if match else "")
        value = max(values, key=len, default="")
        if len(value) < 12 or value.lower() in {"not applicable", "pending", "tbd", "n/a"}:
            missing.append(label)
    return missing

def current_pr_body(payload, *, repository, number, expected_head):
    """Validate current provider metadata against the exact checked-out PR head."""
    if (not isinstance(payload, dict) or not re.fullmatch(r"[1-9][0-9]*", str(number))
            or not isinstance(expected_head, str) or not re.fullmatch(r"[0-9a-f]{40}", expected_head)
            or not isinstance(payload.get("number"), int) or isinstance(payload.get("number"), bool)
            or payload["number"] != int(number) or payload.get("state") != "open"):
        raise ValueError("invalid current PR metadata")
    try:
        if payload["head"]["sha"] != expected_head or payload["base"]["repo"]["full_name"] != repository:
            raise ValueError("current metadata does not match exact PR head and repository")
        body = payload["body"]
    except (KeyError, TypeError):
        raise ValueError("invalid current PR metadata") from None
    if body is not None and not isinstance(body, str):
        raise ValueError("invalid current PR body")
    return body or ""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("body_file", type=Path)
    parser.add_argument("--current-head")
    parser.add_argument("--repository")
    parser.add_argument("--number")
    args = parser.parse_args()
    body = args.body_file.read_text(encoding="utf-8")
    if any((args.current_head, args.repository, args.number)):
        if not all((args.current_head, args.repository, args.number)):
            parser.error("current PR metadata requires head, repository and number")
        body = current_pr_body(json.loads(body), repository=args.repository,
                               number=args.number, expected_head=args.current_head)
    missing = missing_sections(body)
    if missing:
        raise SystemExit("PR evidence sections missing or uninformative: " + ", ".join(missing))
    print("PR has all five nonempty evidence sections. Claims remain unverified.")

if __name__ == "__main__":
    main()
