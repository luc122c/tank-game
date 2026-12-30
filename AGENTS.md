# Agent notes

## Player feedback ledger

- Use stable short lowercase slugs for player-feedback IDs, never incremental `PF-*` numbers (slugs prevent collisions across independent branches).
- Add new items to `docs/player-feedback.md` and mark status honestly: `Open / for consideration`, `Investigating`, `In progress`, `Planned`, `Done`, or `Declined`.
- Standalone ledger/documentation changes may be committed directly to `main`; include them in a code PR when changing implementation or behavior.
- The root checkout stays on `main` and is reserved for direct docs/ledger updates and final cleanup; do all feature, fix, refactor, PWA and implementation work in project-local `.worktrees/<branch-name>` worktrees.
- Create worktrees with native worktree tooling or `git worktree add .worktrees/<branch-name> -b <branch-name> main`; verify `.worktrees/` is ignored before creating it. Move sessions to the worktree only when the session tool supports it. Never implement feature code in the root checkout.
- Every now and then, inspect open/merged PRs and remove local branches and worktrees for merged PRs. Use `gh pr list --state merged --limit 100`, `git branch --merged main`, `git worktree list`, `git worktree remove`, and `git branch -d` (or `-D` only after verifying the branch is safely merged). Never delete the current branch or an unmerged branch/worktree. A periodic OpenCode reminder should execute this cleanup workflow; do not poll or run it more often than weekly.

## Pull requests

- Include at least one screenshot/image in PRs with 3D, gameplay, or visual game/UI changes so the owner can see the result without reviewing the diff. Code, tooling, config, and docs-only changes do not need a screenshot.
- When taking screenshots or recording gameplay, turn the game sound off first (Settings → Sound: Off, with SFX and Music volumes at 0) and make sure no audio is captured.
- Screenshots and recordings must show only our original build; never include reference-game images or footage.
