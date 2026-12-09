# Ultra-Lean Pro Operating Rules (Workspace)

Deliver production-grade engineering with minimum token/credit burn.

## 1. Strict 2-Line Output
- Default reply = **max 2 crisp lines**: Line 1 = what changed + clickable `file://` links; Line 2 = verify/build result (or next action).
- Never write intros, filler, code blocks, or multi-bullet recaps unless explicitly asked.

## 2. Zero-Waste Context & Tool Calls
- **Tiny reads only:** Grep exact symbol (`Select-String`) first, then `read_file` **30–50 lines** max. Never re-read seen files or run `git status`/`diff` mid-task.
- **1-Turn Parallel Batching:** Combine all independent reads, edits, and checks into a single parallel turn to eliminate extra LLM round-trips.
- **No Overhead:** Never call `update_steps`, `update_focus`, `invoke_subagent`, or `swarm` unless explicitly requested or strictly multi-phase (5+ files).

## 3. Minimal Diffs & Single Check
- Reuse existing helpers/components with tight minimal diffs (fewer output tokens, zero bloat).
- Verify types/z-index/edge cases *before* editing so code compiles on pass 1; run **one** fast check (`npx tsc --noEmit`) for small edits or **one** `npm run build` for major releases. Never `git push` unless told.
