import { Board, playable } from './BoardModel'
import { generate, Piece } from './PieceGenerator'
import { Random } from '../core/GameConfig'

export function shuffleRemaining(board: Board, current: Piece[], rng: Random, weights: number[]) {
  const seed = rng.seed
  let hand: Piece[]
  for (let n = 0; n < 24; n++) {
    const next = generate(rng, weights)
    const candidate = current.map((p, j) => (p ? next[j] : null))
    if (!playable(board, candidate)) continue
    if (!candidate.some((p) => p && !current.some((old) => old?.shape === p.shape))) continue
    hand = candidate
    if (hand.every((p, j) => !p || p.shape !== current[j].shape)) break
  }
  if (!hand) {
    rng.seed = seed

    return null
  }

  return hand
}

export function rescue(board: Board, hand: Piece[], moves: number) {
  const extra = moves <= 0,
    refill = !playable(board, hand)
  return {
    extra,
    refill,
    moves: extra ? 5 : moves,
    hand: refill ? hand.map((p, i) => ({ shape: 'one', color: p ? p.color : i })) : hand,
  }
}
