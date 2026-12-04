"""Generate docs/design/tokens.css (Tailwind v4) from docs/design/tokens.json.
Run: python tools/build-tokens-css.py   (stdlib only)"""
import json, pathlib
root = pathlib.Path(__file__).resolve().parents[1]
t = json.loads((root / "docs/design/tokens.json").read_text(encoding="utf-8"))
themes = [th["id"] for th in t["color"]["themes"]]
L = ["/* HerbProof Specimen tokens — generated from docs/design/tokens.json by tools/build-tokens-css.py. Do not edit by hand. */", "", "@theme {"]
for c in t["color"]["tokens"]:
    L.append(f"  --color-{c['name']}: var(--{c['name']});")
fam = t["type"]["families"]
L.append(f"  --font-sans: {fam['sans']};")
for k in ("display", "mono", "serif", "hand"):
    L.append(f"  --font-{k}: {fam[k]};")
for g in t["type"]["groups"]:
    for s in g["styles"]:
        L.append(f"  --text-{s['name']}: {s['fontSize']};")
        lh = s["lineHeight"]
        L.append(f"  --text-{s['name']}--line-height: {lh if isinstance(lh, str) else lh};")
for r in t["radius"]["tokens"]:
    L.append(f"  --{r['name']}: {r['value']};")
for e in t["easing"]["tokens"]:
    L.append(f"  --{e['name']}: {e['value']};")
L.append("}")
L.append("")
def block(sel, theme):
    out = [f"{sel} {{"]
    for c in t["color"]["tokens"]:
        v = c["value"]
        val = v if isinstance(v, str) else v.get(theme, v[themes[0]])
        out.append(f"  --{c['name']}: {val};")
    for s in t["shadow"]["tokens"]:
        v = s["value"]
        out.append(f"  --{s['name']}: {v if isinstance(v, str) else v.get(theme, v[themes[0]])};")
    out.append(f"  color-scheme: {theme};")
    out.append("}")
    return out
L += block(':root, [data-theme="light"]', "light")
L.append("")
L += block('[data-theme="dark"]', "dark")
L.append("")
L.append(":root {")
for fam_key in ("spacing", "duration", "layout"):
    for x in t[fam_key]["tokens"]:
        L.append(f"  --{x['name']}: {x['value']};")
L.append("  --deva-display-scale: 0.82;")
L.append("  --resin-gradient: linear-gradient(135deg, var(--resin-light) 0%, var(--resin) 45%, var(--resin-deep) 100%);")
L.append("  --resin-highlight: radial-gradient(60% 50% at 30% 25%, rgba(255, 255, 255, 0.55), transparent 70%);")
L.append("}")
L += ["",
"/* surface recipe: paper + grid + grain (showcase) */",
".surface-paper { background-color: var(--paper); background-image: linear-gradient(var(--divider) 1px, transparent 1px), linear-gradient(90deg, var(--divider) 1px, transparent 1px); background-size: 24px 24px; }",
"[data-theme=\"light\"] .surface-paper { background-image: linear-gradient(rgba(17,17,18,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(17,17,18,.045) 1px, transparent 1px); }",
"[data-theme=\"dark\"] .surface-paper { background-image: linear-gradient(rgba(237,235,227,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(237,235,227,.04) 1px, transparent 1px); }",
"::selection { background: var(--lime); color: var(--ink); }",
":focus-visible { outline: 2px solid var(--lime); outline-offset: 2px; box-shadow: 0 0 0 4px var(--ink); }",
".tnum { font-feature-settings: \"tnum\" 1, \"zero\" 1; }",
":lang(hi), :lang(mr), .lang-deva { line-height: calc(1em * 1.5 + 0.2em); }",
"@property --angle { syntax: \"<angle>\"; initial-value: 0deg; inherits: false; }",
".activation-ring { background: conic-gradient(from var(--angle), var(--lime), var(--resin), var(--saffron), var(--lime)); animation: hp-spin 2.4s linear infinite; }",
"@keyframes hp-spin { to { --angle: 360deg; } }",
".investigation-pulse::after { content: \"\"; position: absolute; inset: 0; border-radius: 999px; border: 2px solid var(--saffron); animation: hp-pulse 1.6s var(--ease-out) infinite; }",
"@keyframes hp-pulse { from { transform: scale(1); opacity: .5; } to { transform: scale(2.2); opacity: 0; } }",
".synthetic-stripes { background-image: repeating-linear-gradient(135deg, var(--bg-subtle) 0 6px, var(--bg-hover) 6px 12px); }",
"@media (prefers-reduced-motion: reduce) {",
"  *, *::before, *::after { animation-duration: 0ms !important; animation-iteration-count: 1 !important; transition-duration: 0ms !important; scroll-behavior: auto !important; }",
"  .investigation-pulse::after { animation: none; opacity: .5; transform: scale(1.6); }",
"  .activation-ring { animation: none; }",
"}", ""]
(root / "docs/design/tokens.css").write_text("\n".join(L), encoding="utf-8")
print("tokens.css lines:", len(L))
