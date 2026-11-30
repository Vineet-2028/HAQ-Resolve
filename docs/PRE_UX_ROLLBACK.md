# Pre-UX rollback checkpoint

Created: 2026-11-29 (Asia/Kolkata)

## Captured state

- Snapshot: `checkpoints/pre-ux-rollback-2026-11-29.zip`
- SHA-256: `4d615f63af9a354a620969e380ce7bc3400cb1f2107310b3866c9e796db7ffb9`
- Checksum sidecar: `checkpoints/pre-ux-rollback-2026-11-29.zip.sha256`
- Archive contents: 134 project files plus a manifest; ZIP CRC verification passed.
- Git branch: `codex/haq-final-quality-release`
- Original HEAD: `2bf99ec35c5bc19da7a8933c94e489677c27ebe5`
- Git state: dirty, 92 status entries at capture. Existing modifications and untracked project files were included as they existed; nothing was reset or overwritten.
- Exclusions: `.git`, dependencies, virtual environments, generated build/cache directories, prior checkpoint archives, credentials/environment secrets, bytecode, logs, and audio recordings. `.env.example` is included if present.

## Restore procedure

1. Keep this ZIP and its SHA-256 sidecar together. Verify with PowerShell:
   `Get-FileHash .\checkpoints\pre-ux-rollback-2026-11-29.zip -Algorithm SHA256`
2. Extract into a new empty directory, for example `C:\HAQ-pre-ux-restore`, using `Expand-Archive`. Do not extract over the current working tree.
3. Compare the extracted manifest with the project files. The snapshot contains the complete application source/configuration/docs and the pre-UX worktree versions, but intentionally omits dependencies, build outputs, caches, Git metadata, audio, and older checkpoints.
4. To run the restored application, install dependencies from the included lockfile (`npm ci`), then use the documented local/Docker startup instructions in the extracted README. The speech model may need its normal download/cache startup.
5. Verify the restored copy with `npm run typecheck`, `npm test -- --reporter=dot`, and its documented health checks. For Docker, use isolated ports so the existing 3000/8000 and current 3001/8001 instances remain untouched.

This checkpoint is for manual recovery. It does not automatically roll back the active application.
