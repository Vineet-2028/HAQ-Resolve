"""Count project source lines by folder, excluding generated and dependency content."""
from pathlib import Path
import os

ROOT = Path(__file__).resolve().parents[1]
EXTENSIONS = {".ts", ".tsx", ".js", ".mjs", ".py", ".css"}
GROUPS = {
    "Frontend app/components": ("src/app/", "src/components/"),
    "Conversation and intent": ("src/lib/workflow/", "src/lib/intent/"),
    "Resolution and assistance": ("src/lib/guidance/", "src/lib/sahayatasetu/", "src/lib/portal/"),
    "Speech client": ("src/lib/speech/",),
    "Language support code": ("src/lib/language/",),
    "Persistence and shared code": ("src/lib/persistence/",),
    "Speech service": ("services/speech-service/app/",),
    "Automated tests": ("src/tests/", "services/speech-service/tests/"),
    "Evaluation/build scripts": ("scripts/",),
}


def source_lines(path: Path) -> int:
    count = 0
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith(("//", "#", "/*", "*", "\"\"\"", "'''")):
            continue
        count += 1
    return count


totals = {name: [0, 0] for name in GROUPS}
skip_dirs = {"node_modules", ".next", ".venv", "__pycache__", ".pytest_cache", "checkpoints", ".git"}
for root, dirs, names in os.walk(ROOT):
    dirs[:] = [d for d in dirs if d not in skip_dirs and not d.startswith((".next-", ".phase"))]
    for name in names:
        path = Path(root) / name
        if path.suffix.lower() not in EXTENSIONS:
            continue
        rel = path.relative_to(ROOT).as_posix()
        for group, prefixes in GROUPS.items():
            if rel.startswith(prefixes):
                totals[group][0] += source_lines(path)
                totals[group][1] += 1
                break
for group, (lines, files) in totals.items():
    print(f"{group}\t{lines}\t{files}")
print(f"TOTAL\t{sum(v[0] for v in totals.values())}\t{sum(v[1] for v in totals.values())}")
