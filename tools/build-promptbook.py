"""Build docs/promptbook/*.md from docs/promptbook/src/*.md by inlining specs.

Markers (each on its own line):
  {{EMBED:screen:<file in docs/design/screens>}}   whole screen spec, headings demoted
  {{EMBED:ds:<exact heading prefix>}}             one section of docs/design/design-system.md
  {{EMBED:file:<repo-relative path>}}              a file verbatim, fenced
Run: python tools/build-promptbook.py   (stdlib only; fails on any unresolved marker)
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "docs/promptbook/src"
OUT = ROOT / "docs/promptbook"
DS = (ROOT / "docs/design/design-system.md").read_text(encoding="utf-8").splitlines()


def demote(text: str, by: int) -> str:
    out = []
    fence = False
    for line in text.splitlines():
        if line.strip().startswith("```"):
            fence = not fence
        if not fence and re.match(r"^#{1,6} ", line):
            hashes = len(line) - len(line.lstrip("#"))
            line = "#" * min(6, hashes + by) + line[hashes:]
        out.append(line)
    return "\n".join(out)


def ds_section(prefix: str) -> str:
    for i, line in enumerate(DS):
        if line.startswith(prefix):
            level = len(line) - len(line.lstrip("#"))
            body = [line]
            for nxt in DS[i + 1:]:
                m = re.match(r"^(#{1,6}) ", nxt)
                if m and len(m.group(1)) <= level:
                    break
                body.append(nxt)
            return "\n".join(body).strip()
    raise KeyError(f"design-system section not found: {prefix!r}")


def embed(kind: str, arg: str) -> str:
    if kind == "screen":
        text = (ROOT / "docs/design/screens" / arg).read_text(encoding="utf-8")
        return f"\n> **Inlined screen spec — `docs/design/screens/{arg}`** (verification copy lives in the repo and on the canvas)\n\n{demote(text, 3)}\n"
    if kind == "ds":
        return f"\n> **Inlined design-system section — {arg.lstrip('# ')}**\n\n{demote(ds_section(arg), 2)}\n"
    if kind == "file":
        text = (ROOT / arg).read_text(encoding="utf-8")
        lang = pathlib.Path(arg).suffix.lstrip(".") or "text"
        return f"\n```{lang}\n{text.rstrip()}\n```\n"
    raise ValueError(kind)


def build() -> None:
    marker = re.compile(r"^\{\{EMBED:(screen|ds|file):(.+?)\}\}$")
    count = 0
    for src in sorted(SRC.glob("*.md")):
        lines = []
        for line in src.read_text(encoding="utf-8").splitlines():
            m = marker.match(line.strip())
            if m:
                lines.append(embed(m.group(1), m.group(2)))
                count += 1
            else:
                lines.append(line)
        text = "\n".join(lines) + "\n"
        if "{{EMBED" in text:
            sys.exit(f"unresolved marker in {src.name}")
        header = f"<!-- GENERATED from docs/promptbook/src/{src.name} by tools/build-promptbook.py. Do not edit. -->\n"
        (OUT / src.name).write_text(header + text, encoding="utf-8")
    print(f"built {len(list(SRC.glob('*.md')))} chapters, {count} embeds")


if __name__ == "__main__":
    build()
