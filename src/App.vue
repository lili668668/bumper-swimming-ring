<template>
  <div class="container">
    <div class="card">
      <h1>碰碰泳圈 🛟</h1>

      <div class="status-bar">
        <span>剩餘對手：{{ aiAlive }}</span>
        <span v-if="shrinking" class="warn">⚠️ 泳池正在縮小！</span>
        <span class="hint">按住拖曳瞄準，放開彈射</span>
      </div>

      <div class="stage">
        <canvas
          ref="canvasRef"
          :width="SIZE"
          :height="SIZE"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerCancel"
        ></canvas>

        <div v-if="gameState !== GameState.Playing" class="overlay">
          <div class="overlay-text">
            {{ gameState === GameState.Win ? '你贏了！🏆' : '你被撞出去了 💦' }}
          </div>
          <button class="btn" @click="restart">再玩一次</button>
        </div>
      </div>

      <p class="info">
        在池上按住滑鼠往後拉、放開，把你的泳圈彈射出去——拉得越遠力道越大。撞出其他四個泳圈就獲勝，小心別自己掉出去！
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { createGame, type Character } from './game'
import { GameState } from './gameState'
import {
  ARENA_RADIUS,
  CENTER,
  CHARACTER_COUNT,
  CHAR_RADIUS,
  EXIT_ANIM_DURATION,
  FIXED_DT,
  MAX_DRAG,
  SCALE,
  SIZE,
} from './constants'

const AI_COUNT = CHARACTER_COUNT - 1

const canvasRef = ref<HTMLCanvasElement | null>(null)
const gameState = ref<GameState>(GameState.Playing)
const aiAlive = ref(AI_COUNT)
const shrinking = ref(false)

let game = createGame()
let rafId = 0
let lastTime = 0
let accumulator = 0

// 彈弓式拖拉：往後拉、放開彈射，拉滿 MAX_DRAG 像素為全力
const drag = {
  active: false,
  startX: 0,
  startY: 0,
  curX: 0,
  curY: 0,
}

// 事件座標 → 畫布內部像素座標（canvas 可能被 CSS 縮放）
const toCanvasPx = (e: PointerEvent): [number, number] => {
  const rect = canvasRef.value!.getBoundingClientRect()
  return [
    ((e.clientX - rect.left) / rect.width) * SIZE,
    ((e.clientY - rect.top) / rect.height) * SIZE,
  ]
}

// 回傳目前拖拉對應的彈射方向與力道
const getAim = () => {
  const dx = drag.startX - drag.curX
  const dy = drag.startY - drag.curY
  const len = Math.hypot(dx, dy)
  if (len < 8) return null // 拉太短視為誤觸
  return { x: dx / len, y: dy / len, power: Math.min(len / MAX_DRAG, 1) }
}

const onPointerDown = (e: PointerEvent) => {
  if (gameState.value !== GameState.Playing) return
  e.preventDefault()
  canvasRef.value!.setPointerCapture(e.pointerId)
  ;[drag.startX, drag.startY] = toCanvasPx(e)
  drag.curX = drag.startX
  drag.curY = drag.startY
  drag.active = true
}

const onPointerMove = (e: PointerEvent) => {
  if (!drag.active) return
  ;[drag.curX, drag.curY] = toCanvasPx(e)
}

const onPointerUp = (e: PointerEvent) => {
  if (!drag.active) return
  ;[drag.curX, drag.curY] = toCanvasPx(e)
  const aim = getAim()
  if (aim && gameState.value === GameState.Playing) {
    game.flickPlayer(aim.x, aim.y, aim.power)
  }
  drag.active = false
}

const onPointerCancel = () => {
  drag.active = false
}

// 物理座標（原點在泳池中心）→ 畫布座標
const toPx = (x: number, y: number): [number, number] => [
  CENTER + x * SCALE,
  CENTER + y * SCALE,
]

const drawPool = (ctx: CanvasRenderingContext2D) => {
  // 池畔地板
  ctx.fillStyle = '#fdf2dd'
  ctx.fillRect(0, 0, SIZE, SIZE)

  // 池水（半徑會隨遊戲進行縮小）
  const rPx = game.getArenaRadius() * SCALE
  const water = ctx.createRadialGradient(
    CENTER,
    CENTER,
    rPx * 0.1,
    CENTER,
    CENTER,
    rPx
  )
  water.addColorStop(0, '#7dd8f7')
  water.addColorStop(1, '#38b6e3')
  ctx.beginPath()
  ctx.arc(CENTER, CENTER, rPx, 0, Math.PI * 2)
  ctx.fillStyle = water
  ctx.fill()
  ctx.lineWidth = 6
  ctx.strokeStyle = '#e8f8ff'
  ctx.stroke()

  // 水波紋
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.lineWidth = 2
  for (const t of [0.35, 0.6, 0.85]) {
    ctx.beginPath()
    ctx.arc(CENTER, CENTER, rPx * t, 0, Math.PI * 2)
    ctx.stroke()
  }
}

const drawRing = (ctx: CanvasRenderingContext2D, ch: Character) => {
  let x: number, y: number, angle: number, alpha: number, scale: number
  if (ch.alive) {
    const pos = ch.body.getPosition()
    ;[x, y] = toPx(pos.x, pos.y)
    angle = ch.body.getAngle()
    alpha = 1
    scale = 1
  } else {
    // 出界後沿原速度漂出去並縮小淡出
    const exit = ch.exitPos!
    const t = Math.min(ch.exitTimer / EXIT_ANIM_DURATION, 1)
    if (t >= 1) return
    ;[x, y] = toPx(
      exit.x + exit.vx * ch.exitTimer * 0.5,
      exit.y + exit.vy * ch.exitTimer * 0.5
    )
    angle = exit.angle
    alpha = 1 - t
    scale = 1 - t * 0.7
  }

  const r = CHAR_RADIUS * SCALE * scale
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)

  // 泳圈本體
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fillStyle = ch.color
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)'
  ctx.stroke()

  // 條紋（跟著剛體旋轉，碰撞時看得出打轉）
  ctx.save()
  ctx.rotate(angle)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.arc(0, 0, r, i * (Math.PI / 2) - 0.35, i * (Math.PI / 2) + 0.35)
    ctx.arc(0, 0, r * 0.62, i * (Math.PI / 2) + 0.35, i * (Math.PI / 2) - 0.35, true)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // 泳圈中間的人
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2)
  ctx.fillStyle = '#fff7ec'
  ctx.fill()
  ctx.font = `${r * 0.85}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(ch.face, 0, r * 0.06)

  ctx.restore()
}

// 拖拉瞄準時畫出橡皮筋與彈射箭頭
const drawAim = (ctx: CanvasRenderingContext2D) => {
  const player = game.characters[0]
  if (!drag.active || !player.alive) return
  const aim = getAim()
  if (!aim) return

  const pos = player.body.getPosition()
  const [px, py] = toPx(pos.x, pos.y)
  const ringR = CHAR_RADIUS * SCALE

  ctx.save()
  ctx.lineCap = 'round'

  // 往後拉的橡皮筋
  ctx.beginPath()
  ctx.moveTo(px, py)
  ctx.lineTo(px - aim.x * aim.power * 60, py - aim.y * aim.power * 60)
  ctx.lineWidth = 5
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
  ctx.stroke()

  // 彈射方向箭頭，力道越大越長、越紅
  const len = ringR + 16 + aim.power * 90
  const tipX = px + aim.x * len
  const tipY = py + aim.y * len
  const color = `rgba(${Math.round(255 * aim.power)}, ${Math.round(
    120 - 60 * aim.power
  )}, 90, 0.95)`
  ctx.beginPath()
  ctx.moveTo(px + aim.x * ringR, py + aim.y * ringR)
  ctx.lineTo(tipX, tipY)
  ctx.lineWidth = 6
  ctx.strokeStyle = color
  ctx.stroke()

  // 箭頭頭部
  const headLen = 14
  const angle = Math.atan2(aim.y, aim.x)
  ctx.beginPath()
  ctx.moveTo(tipX, tipY)
  ctx.lineTo(
    tipX - headLen * Math.cos(angle - 0.5),
    tipY - headLen * Math.sin(angle - 0.5)
  )
  ctx.moveTo(tipX, tipY)
  ctx.lineTo(
    tipX - headLen * Math.cos(angle + 0.5),
    tipY - headLen * Math.sin(angle + 0.5)
  )
  ctx.stroke()

  ctx.restore()
}

const render = () => {
  const ctx = canvasRef.value?.getContext('2d')
  if (!ctx) return
  drawPool(ctx)
  for (const ch of game.characters) drawRing(ctx, ch)
  drawAim(ctx)
}

const loop = (time: number) => {
  rafId = requestAnimationFrame(loop)
  const dt = Math.min((time - lastTime) / 1000, 0.1)
  lastTime = time

  if (gameState.value === GameState.Playing) {
    accumulator += dt
    while (accumulator >= FIXED_DT) {
      const { playerAlive, aiAlive: alive } = game.step(FIXED_DT)
      aiAlive.value = alive
      shrinking.value = game.getArenaRadius() < ARENA_RADIUS - 0.01
      if (!playerAlive) gameState.value = GameState.Lose
      else if (alive === 0) gameState.value = GameState.Win
      accumulator -= FIXED_DT
    }
  } else {
    // 結束後讓淘汰動畫跑完
    for (const ch of game.characters) {
      if (!ch.alive) ch.exitTimer += dt
    }
  }

  render()
}

const restart = () => {
  game = createGame()
  aiAlive.value = AI_COUNT
  shrinking.value = false
  accumulator = 0
  drag.active = false
  gameState.value = GameState.Playing
}

onMounted(() => {
  lastTime = performance.now()
  rafId = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
})
</script>

<style scoped>
.container {
  padding: 20px;
}

.card {
  background: white;
  border-radius: 20px;
  padding: 28px 32px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  text-align: center;
}

h1 {
  color: #333;
  margin-bottom: 12px;
  font-size: 28px;
  font-weight: 600;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  font-size: 16px;
  font-weight: 600;
  color: #667eea;
}

.hint {
  color: #aaa;
  font-size: 13px;
  font-weight: 400;
}

.warn {
  color: #f5576c;
  font-size: 14px;
  animation: blink 1s infinite;
}

@keyframes blink {
  50% {
    opacity: 0.35;
  }
}

.stage {
  position: relative;
  line-height: 0;
}

canvas {
  border-radius: 16px;
  max-width: 100%;
  cursor: crosshair;
  touch-action: none; /* 讓觸控拖拉不會捲動頁面 */
}

.overlay {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.75);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 20px;
  line-height: 1.4;
}

.overlay-text {
  font-size: 36px;
  font-weight: 700;
  color: #333;
}

.btn {
  border: none;
  padding: 12px 32px;
  border-radius: 10px;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
  color: white;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  transition: all 0.3s ease;
}

.btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 20px rgba(102, 126, 234, 0.4);
}

.info {
  color: #999;
  margin-top: 16px;
  font-size: 14px;
}
</style>
