// 物理世界單位為公尺，渲染時再換算成像素
export const ARENA_RADIUS = 10.0
export const CHAR_RADIUS = 0.9

export const CHARACTER_COUNT = 5
export const SPAWN_RADIUS = 6.0

export const PLAYER_MAX_IMPULSE = 45 // 配合變大的角色質量調高
export const AI_FORCE = 18
export const RESTITUTION = 0.5 // 碰撞反彈係數

// 物理屬性
export const DENSITY = 1
export const FRICTION = 0.05
export const LINEAR_DAMPING = 2.0
export const ANGULAR_DAMPING = 2.0

// AI 行為參數
export const AI_ESCAPE_RADIUS_RATIO = 0.72
export const AI_TARGET_PLAYER_WEIGHT = 1.3
export const AI_JITTER_AMOUNT = 0.6
export const AI_ESCAPE_TIMER = 0.15
export const AI_DECISION_TIMER_MIN = 0.3
export const AI_DECISION_TIMER_RANGE = 0.4
export const AI_POWER_MIN = 0.8
export const AI_POWER_RANGE = 0.4

// 開賽 40 秒後泳池開始縮小，到 100 秒縮到 45%，避免無止盡的僵持
export const SHRINK_START = 40
export const SHRINK_END = 100
export const SHRINK_MIN = 0.45

/** 出界後的淡出動畫長度（秒） */
export const EXIT_ANIM_DURATION = 0.6

import redImgUrl from './images/red.png'
import blueImgUrl from './images/blue.png'
import darkImgUrl from './images/dark.png'
import pinkImgUrl from './images/pink.png'
import ufbbImgUrl from './images/UFBB.png'

export interface CharacterStyle {
  color: string
  imgUrl: string
}

export const PLAYER_STYLE: CharacterStyle = { color: '#667eea', imgUrl: redImgUrl }

export const AI_STYLES: CharacterStyle[] = [
  { color: '#f5576c', imgUrl: blueImgUrl },
  { color: '#feb47b', imgUrl: darkImgUrl },
  { color: '#43e97b', imgUrl: pinkImgUrl },
  { color: '#a18cd1', imgUrl: ufbbImgUrl },
]

// 渲染
export const SIZE = 800
export const SCALE = SIZE / 2 / (ARENA_RADIUS + 1.2) // 公尺 → 像素
export const CENTER = SIZE / 2
export const FIXED_DT = 1 / 60

/** 彈弓式拖拉：拉滿這麼多像素為全力 */
export const MAX_DRAG = 150
