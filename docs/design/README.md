# Design sources

| What | Where | Role |
|---|---|---|
| Design system **HerbProof Specimen** | Claude Design System: https://claude.ai/artifact/SyDuNrqDSVLaY2ThzdQqNY | Source of truth for tokens, type, components (live previews) |
| Screens **HerbProof Screens** | Claude Design canvas: https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw | Source of truth for every screen (artboards + spec notes); pages Showcase / Workspace / Copilot + states |
| `design-system.md` | this folder | Repo mirror of the design system README (brand book) |
| `tokens.json` → `tokens.css` | this folder; `python tools/build-tokens-css.py` | Machine tokens; `tokens.css` is copied to `apps/web/src/styles/` |
| `screens/*.md` | this folder | Behaviour specs per screen; inlined into promptbook UI prompts |
| `inspiration-study.md` | this folder | Igloo · Oryzo · Lando (majority) + Messenger · Bruno Simon (minority): what we took and why |

**Rule:** promptbook prompts carry the full details. These sources are for verification only. If you change a spec or tokens, rebuild: `python tools/build-tokens-css.py && python tools/build-promptbook.py`.
