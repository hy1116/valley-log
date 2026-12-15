#!/usr/bin/env python3
"""Writes src/main/resources/catalog/nexus-mods.json: Nexus Mods page numbers by lower-case SMAPI mod id.

Source: SMAPI's public mod compatibility list, https://github.com/Pathoschild/SmapiCompatibilityList (see its LICENSE).
It lists nearly all C# mods but few content packs; for those the mod itself sends the number (from UpdateKeys).
Run it now and then to pick up new mods: python3 tools/nexus-mods.py
"""
import json
import re
import urllib.request
from pathlib import Path

BASE = "https://raw.githubusercontent.com/Pathoschild/SmapiCompatibilityList/develop/data/"
OUT = Path(__file__).resolve().parent.parent / "src/main/resources/catalog/nexus-mods.json"


def load_jsonc(name):
    with urllib.request.urlopen(BASE + name, timeout=30) as response:
        text = response.read().decode("utf-8-sig")
    string = r'"(?:\\.|[^"\\])*"'
    text = re.sub(string + r"|//[^\n]*|/\*.*?\*/", lambda m: m[0] if m[0][0] == '"' else "", text, flags=re.S)
    return json.loads(re.sub(string + r"|,(?=\s*[}\]])", lambda m: m[0] if m[0][0] == '"' else "", text))


def entries(node):
    if isinstance(node, list):
        for child in node:
            yield from entries(child)
    elif isinstance(node, dict):
        if "id" in node:
            yield node
        else:
            yield from entries(list(node.values()))


numbers = {}
for mod in entries([load_jsonc("broken-content-packs.jsonc"), load_jsonc("mods.jsonc")]):
    nexus = mod.get("nexus")
    # A deleted mod's page no longer opens.
    if not isinstance(nexus, int) or nexus <= 0 or mod.get("abandonedReason") == "deleted":
        continue
    for mod_id in (mod["id"] or "").split(","):
        if mod_id.strip():
            numbers[mod_id.strip().lower()] = nexus

if len(numbers) < 3000:
    raise SystemExit(f"Only {len(numbers)} mods found: has the list's format changed?")
OUT.write_text(json.dumps(dict(sorted(numbers.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
print(f"{len(numbers)} mods written to {OUT}")
