"""Create a source-only release archive without Git history or local artifacts."""
from __future__ import annotations

import hashlib
import os
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "checkpoints" / "HAQ_Resolve_Source_Candidate.zip"
SKIP_DIRS = {
    ".git", "node_modules", ".next", "out", "build", "coverage", "checkpoints",
    ".venv", ".pytest_cache", "__pycache__",
}
SKIP_PREFIXES = (".next-", ".phase")
SKIP_FILES = {"next-env.d.ts"}


def excluded(path: Path) -> bool:
    rel = path.relative_to(ROOT)
    if any(part in SKIP_DIRS or part.startswith(SKIP_PREFIXES) for part in rel.parts[:-1]):
        return True
    name = path.name
    if name in SKIP_FILES or name.endswith((".pyc", ".pyo", ".pyd", ".log", ".tsbuildinfo")):
        return True
    if name.lower().endswith((".wav", ".mp3", ".m4a", ".webm", ".ogg")):
        return True
    if name.startswith(".env") and name != ".env.example":
        return True
    if "speech-service" in rel.parts and ".venv" in rel.parts:
        return True
    return False


def files_to_include() -> list[Path]:
    files: list[Path] = []
    for root, dirs, names in os.walk(ROOT):
        current = Path(root)
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(SKIP_PREFIXES)]
        for name in names:
            path = current / name
            if path != OUT and not excluded(path):
                files.append(path)
    return sorted(files)


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    files = files_to_include()
    with zipfile.ZipFile(OUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=8) as archive:
        for path in files:
            archive.write(path, Path("HAQ-Resolve") / path.relative_to(ROOT))
    digest = hashlib.sha256(OUT.read_bytes()).hexdigest()
    Path(str(OUT) + ".sha256").write_text(f"{digest}  {OUT.name}\n", encoding="ascii")
    print(f"files={len(files)}")
    print(f"bytes={OUT.stat().st_size}")
    print(f"sha256={digest}")
    print(f"output={OUT}")


if __name__ == "__main__":
    main()
