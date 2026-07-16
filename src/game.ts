import { World, Circle, Vec2, type Body } from 'planck'

// 物理世界單位為公尺，渲染時再換算成像素
export const ARENA_RADIUS = 6.5
export const CHAR_RADIUS = 0.6

const PLAYER_MAX_IMPULSE = 12 // 全力一擊約可達 10 m/s
const AI_FORCE = 8
const SPAWN_RADIUS = 3.8

// 開賽 40 秒後泳池開始縮小，到 100 秒縮到 45%，避免無止盡的僵持
const SHRINK_START = 40
const SHRINK_END = 100
const SHRINK_MIN = 0.45

interface CharacterStyle {
  color: string
  face: string
}

/** 出界瞬間的狀態，供淡出動畫使用 */
interface ExitState {
  x: number
  y: number
  angle: number
  vx: number
  vy: number
}

export interface Character extends CharacterStyle {
  isPlayer: boolean
  body: Body
  alive: boolean
  exitTimer: number // 出界後的淡出動畫計時
  exitPos: ExitState | null
  aiTimer: number
  aiForce: Vec2
}

export interface StepResult {
  playerAlive: boolean
  aiAlive: number
}

export type Game = ReturnType<typeof createGame>

const AI_STYLES: CharacterStyle[] = [
  { color: '#f5576c', face: '😈' },
  { color: '#feb47b', face: '🤨' },
  { color: '#43e97b', face: '😤' },
  { color: '#a18cd1', face: '🥸' },
]

export function createGame() {
  const world = new World({ gravity: new Vec2(0, 0) })
  const characters: Character[] = []
  let elapsed = 0
  let arenaRadius = ARENA_RADIUS

  const spawnCharacter = (index: number, isPlayer: boolean) => {
    // 五個角色平均分布在內圈，玩家固定在正下方
    const angle = Math.PI / 2 + (index * Math.PI * 2) / 5
    const body = world.createBody({
      type: 'dynamic',
      position: new Vec2(
        Math.cos(angle) * SPAWN_RADIUS,
        Math.sin(angle) * SPAWN_RADIUS
      ),
      linearDamping: 2.0,
      angularDamping: 2,
    })
    body.createFixture(new Circle(CHAR_RADIUS), {
      density: 1,
      restitution: 0.85,
      friction: 0.05,
    })
    const style = isPlayer
      ? { color: '#667eea', face: '😎' }
      : AI_STYLES[index - 1]
    characters.push({
      isPlayer,
      body,
      ...style,
      alive: true,
      exitTimer: 0,
      exitPos: null,
      aiTimer: 0,
      aiForce: new Vec2(0, 0),
    })
  }

  spawnCharacter(0, true)
  for (let i = 1; i < 5; i++) spawnCharacter(i, false)

  const decideAI = (ch: Character) => {
    const pos = ch.body.getPosition()
    const dir = new Vec2(0, 0)

    let escaping = false
    if (pos.length() > arenaRadius * 0.72) {
      // 太靠近邊界就先游回中間
      escaping = true
      dir.set(-pos.x, -pos.y)
    } else {
      // 追撞最近的存活角色（玩家的距離加權 1.3，讓 AI 偏好互撞、留給玩家喘息空間）
      let target: Character | null = null
      let best = Infinity
      for (const other of characters) {
        if (other === ch || !other.alive) continue
        const d =
          Vec2.distance(pos, other.body.getPosition()) *
          (other.isPlayer ? 1.3 : 1)
        if (d < best) {
          best = d
          target = other
        }
      }
      if (target) {
        dir.set(Vec2.sub(target.body.getPosition(), pos))
      }
    }

    dir.normalize()
    if (!escaping) {
      // 加一點隨機抖動，避免 AI 走直線太死板
      dir.x += (Math.random() - 0.5) * 0.6
      dir.y += (Math.random() - 0.5) * 0.6
      dir.normalize()
    }
    // 自救時全力游回中間，且更快重新決策
    const power = escaping ? AI_FORCE : AI_FORCE * (0.8 + Math.random() * 0.4)
    ch.aiForce = dir.mul(power)
    ch.aiTimer = escaping ? 0.15 : 0.3 + Math.random() * 0.4
  }

  /**
   * 把玩家泳圈朝指定方向彈射出去
   * @param dirX 方向（不必正規化）
   * @param power 力道 0~1
   */
  const flickPlayer = (dirX: number, dirY: number, power: number) => {
    const player = characters[0]
    const len = Math.hypot(dirX, dirY)
    if (!player.alive || len === 0 || power <= 0) return
    const k = (PLAYER_MAX_IMPULSE * Math.min(power, 1)) / len
    player.body.applyLinearImpulse(
      new Vec2(dirX * k, dirY * k),
      player.body.getWorldCenter(),
      true
    )
  }

  /**
   * 前進一個物理步
   * @param dt 秒
   */
  const step = (dt: number): StepResult => {
    elapsed += dt
    const shrinkT = Math.min(
      Math.max((elapsed - SHRINK_START) / (SHRINK_END - SHRINK_START), 0),
      1
    )
    arenaRadius = ARENA_RADIUS * (1 - (1 - SHRINK_MIN) * shrinkT)

    for (const ch of characters) {
      if (!ch.alive) {
        ch.exitTimer += dt
        continue
      }
      if (!ch.isPlayer) {
        ch.aiTimer -= dt
        if (ch.aiTimer <= 0) decideAI(ch)
        ch.body.applyForceToCenter(ch.aiForce)
      }
    }

    world.step(dt)

    // 泳圈中心越過泳池邊界就淘汰
    for (const ch of characters) {
      if (!ch.alive) continue
      const pos = ch.body.getPosition()
      if (pos.length() > arenaRadius) {
        ch.alive = false
        ch.exitPos = {
          x: pos.x,
          y: pos.y,
          angle: ch.body.getAngle(),
          vx: ch.body.getLinearVelocity().x,
          vy: ch.body.getLinearVelocity().y,
        }
        world.destroyBody(ch.body)
      }
    }

    return {
      playerAlive: characters[0].alive,
      aiAlive: characters.filter((c) => !c.isPlayer && c.alive).length,
    }
  }

  return { characters, step, flickPlayer, getArenaRadius: () => arenaRadius }
}
