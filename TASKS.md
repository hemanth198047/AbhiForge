# Remaining work after the 0.7.0 local build

## Distribution

- [ ] Run the 0.5.0 to 0.7.0 install, upgrade, uninstall and rollback exercise in a disposable Windows guest, including interrupted installer updates. Profile recovery was tested separately.
- [ ] Verify a trusted signing identity, timestamped binaries, pinned publisher updates and rollback. Unsigned releases and updates were rejected.
- [ ] Close the four runtime notice exceptions in NOTICE_REVIEW.md before distributing binaries.
- [ ] Investigate the Chromium launch stall in the normal GPU migration run. The software-rendered migration rerun passed.

## Additional coverage

- [ ] FreeLLMAPI stays discovery-only pending verified zero-cost routing and quota enforcement.
- [ ] Provide isolated Git and OpenCode execution. Docker mode currently blocks host-only commands.
- [ ] Extend literal direct Gradle modules to nested builds and Maven root validation to offline compilation and tests with approved dependencies.
- [ ] Extend TypeScript direct dependency declarations to transitive package resolution.

See PROJECT_STATE.md and TEST_STATUS.md for completed work and test evidence.
