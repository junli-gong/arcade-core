# Changelog

All versions follow semantic versioning.

## 2.1.0 — 2026-11-29

Add random fleet placement, immutable shots, coordinate validation, and game completion for two-player Battleship. Existing 2048 operations retain their behavior.

## 2.0.0 — 2026-11-03

The tile identity policy changed, so this is a major release.

- **Breaking:** Give each merge product a fresh deterministic id above the
  input's maximum, instead of preserving a source id. Sliding tiles keep their
  existing ids. This prevents newly spawned tiles from reusing keys removed by
  that move.
- Document the updated tile identity policy for keyed UI rendering. Callers
  relying on the old survivor-id policy must adopt the new documented policy.
- Reject values next to large powers of two that floating-point logarithm
  rounding could previously accept as valid tiles.
- Throw before a merge exceeds the safe integer value limit.
- Check movement without constructing a result board or doing merge arithmetic.
- Add deterministic property tests for conservation, symmetry, unique ids,
  immutability, merge accounting, and legal full-game sequences.

## 1.0.0 — 2026-11-02

- Implement immutable moves in all four directions, with one merge per tile.
- Add deterministic spawning with injectable randomness and four public functions.
- Preserve tile identity for keyed rendering and expose per-move merge markers.
- Document the complete board contract and cover rules and invalid inputs in Node.
