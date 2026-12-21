"""Transport for an isolated guest. Never invoke this file on the host."""
import contextlib
import importlib.util
import json
import sys
from pathlib import Path

if not Path("/.dockerenv").exists() or Path.cwd() != Path("/scratch"):
    raise SystemExit(2)

payload = json.load(sys.stdin)
with contextlib.redirect_stdout(sys.stderr):
    path = Path("/scratch/submission.py")
    path.write_text(payload["code"], encoding="utf-8")
    spec = importlib.util.spec_from_file_location("submission", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    value = getattr(module, payload["function"])(*payload["args"])
print(json.dumps(value, allow_nan=False))
