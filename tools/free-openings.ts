// Fixed test gestures for preview, cascade and undo assertions in free play.
// Keep them independent of the player's tutorial and of the solver's preferred route.
export const freeOpenings: Record<number, { slot: number; x: number; y: number }> = {
  4: { slot: 1, x: 1, y: 3 },
  6: { slot: 0, x: 3, y: 1 },
  7: { slot: 1, x: 0, y: 5 },
  9: { slot: 0, x: 1, y: 3 },
  11: { slot: 0, x: 0, y: 2 },
  13: { slot: 0, x: 1, y: 2 },
  15: { slot: 0, x: 0, y: 2 },
  17: { slot: 0, x: 1, y: 2 },
  21: { slot: 0, x: 0, y: 3 },
  23: { slot: 0, x: 3, y: 0 },
  25: { slot: 1, x: 3, y: 1 },
  27: { slot: 1, x: 5, y: 2 },
  31: { slot: 1, x: 1, y: 2 },
  40: { slot: 1, x: 1, y: 3 },
}
