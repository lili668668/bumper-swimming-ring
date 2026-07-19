// 物理世界單位為公尺，渲染時再換算成像素
export const ARENA_RADIUS = 6.5
export const CHAR_RADIUS = 0.6

export const CHARACTER_COUNT = 5
export const SPAWN_RADIUS = 3.8

export const PLAYER_MAX_IMPULSE = 12 // 全力一擊約可達 10 m/s
export const AI_FORCE = 8

// 開賽 40 秒後泳池開始縮小，到 100 秒縮到 45%，避免無止盡的僵持
export const SHRINK_START = 40
export const SHRINK_END = 100
export const SHRINK_MIN = 0.45

/** 出界後的淡出動畫長度（秒） */
export const EXIT_ANIM_DURATION = 0.6

export interface CharacterStyle {
  color: string
  face: string
}

export const PLAYER_STYLE: CharacterStyle = { color: '#667eea', face: '😎' }

export const AI_STYLES: CharacterStyle[] = [
  { color: '#f5576c', face: '😈' },
  { color: '#feb47b', face: '🤨' },
  { color: '#43e97b', face: '😤' },
  { color: '#a18cd1', face: '🥸' },
]

// 渲染
export const SIZE = 560
export const SCALE = SIZE / 2 / (ARENA_RADIUS + 1.2) // 公尺 → 像素
export const CENTER = SIZE / 2
export const FIXED_DT = 1 / 60

/** 彈弓式拖拉：拉滿這麼多像素為全力 */
export const MAX_DRAG = 150
