# One-time setup files

The setup kit couldn't write `.claude/` or `.mcp.json` directly (remote tools may not write those paths). Copy them into place once:

PowerShell (repo root):
```
New-Item -ItemType Directory -Force .claude\commands | Out-Null
Copy-Item setup\dot-claude\commands\*.md .claude\commands\
Copy-Item setup\dot-claude\settings.json .claude\settings.json
Copy-Item setup\mcp.json .mcp.json
```
Promptbook P00 does this as its first step. Keep `setup/` afterwards: it's the reference copy.
