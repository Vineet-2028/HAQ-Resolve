# Source code count

Generated with `python scripts/count-source-lines.py` on 2026-11-29. Counts include nonblank lines that do not begin with a comment marker; this is a simple reproducible estimate, not a language-aware SLOC measure. Dependencies, build outputs, phase build directories, docs, phrase/evaluation data, and generated files are excluded. Automated test code is a separate category.

| Area | Approx. source lines | Files |
| --- | ---: | ---: |
| Frontend app/components | 1,922 | 12 |
| Conversation and intent | 2,644 | 8 |
| Resolution and assistance | 488 | 4 |
| Speech client | 1,250 | 6 |
| Language support code | 343 | 14 |
| Persistence and shared code | 83 | 1 |
| Speech service | 599 | 8 |
| Automated tests | 1,897 | 14 |
| Evaluation/build scripts | 242 | 5 |
| **Total** | **9,468** | **72** |

The count intentionally excludes `node_modules`, the tracked `.venv` from Git history, generated Next outputs, JSON/JSONL language fixtures, static assets, and markdown documentation.
