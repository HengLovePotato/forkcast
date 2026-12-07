#!/usr/bin/env python3
"""Replace <!-- mermaid:NAME --> markers (and any block that follows them) in docs/*.md and
README.md with the contents of docs/diagrams/NAME.mmd, so embedded diagrams match the sources.

    python3 scripts/embed-diagrams.py
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIAGRAMS = ROOT / "docs" / "diagrams"
PATTERN = re.compile(r"<!-- mermaid:([\w-]+) -->(\n\n?```mermaid\n.*?\n```)?", re.S)


def replace(match: re.Match) -> str:
    name = match.group(1)
    source = (DIAGRAMS / f"{name}.mmd").read_text().rstrip()
    return f"<!-- mermaid:{name} -->\n\n```mermaid\n{source}\n```"


for path in [ROOT / "README.md", *sorted((ROOT / "docs").glob("*.md"))]:
    if not path.exists():
        continue
    text = path.read_text()
    new = PATTERN.sub(replace, text)
    if new != text:
        path.write_text(new)
        print(f"updated {path.relative_to(ROOT)}")
