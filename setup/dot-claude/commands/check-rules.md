---
description: Audit the codebase against SDD rules R1–R15 and the global non-negotiables
---
For each rule R1–R15 in `docs/SDD.md` §11, find the enforcement code and the test(s) that prove it (file:line). Output a table: rule · enforcement · tests · status (OK / MISSING TEST / WEAK). Then check the non-negotiables in the root `CLAUDE.md`:
- no raw colours in web components;
- no hard-coded user strings;
- no float quantities;
- every registry command is in the isolation matrix;
- the Copilot can't reach RESERVED commands;
- no secrets in git.
Report only. Don't change code unless I ask.
