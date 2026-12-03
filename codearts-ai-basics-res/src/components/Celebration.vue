<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  effect: { type: String, default: 'confetti' },
  duration: { type: Number, default: 1800 }
})

const emit = defineEmits(['complete'])

const canvasRef = ref(null)
let rafId = 0
let particles = []
let startTime = 0
let ctx = null

const COLORS = {
  confetti: ['#4361ee', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'],
  stars: ['#fbbf24', '#fde68a', '#fff7cc'],
  hearts: ['#ef4444', '#f472b6', '#fb7185']
}

const GLYPHS = { stars: '★', hearts: '❤', confetti: '' }

function spawn(width, height) {
  const colors = COLORS[props.effect] || COLORS.confetti
  const glyph = GLYPHS[props.effect] || ''
  return Array.from({ length: 90 }, () => ({
    x: Math.random() * width,
    y: -20 - Math.random() * height * 0.4,
    vx: (Math.random() - 0.5) * 2,
    vy: 2 + Math.random() * 3,
    size: 6 + Math.random() * 8,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.2,
    color: colors[Math.floor(Math.random() * colors.length)],
    glyph
  }))
}

function frame(now) {
  const canvas = canvasRef.value
  if (!canvas || !ctx) return
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  particles.forEach((p) => {
    p.x += p.vx
    p.y += p.vy
    p.rot += p.vr
    p.vy += 0.03
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.rot)
    ctx.fillStyle = p.color
    if (p.glyph) {
      ctx.font = `${p.size}px serif`
      ctx.fillText(p.glyph, 0, 0)
    } else {
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
    }
    ctx.restore()
    void h
    void w
  })
  if (now - startTime < props.duration) {
    rafId = requestAnimationFrame(frame)
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    rafId = 0
    emit('complete')
  }
}

function start() {
  const canvas = canvasRef.value
  if (!canvas || typeof canvas.getContext !== 'function') {
    emit('complete')
    return
  }
  ctx = canvas.getContext('2d')
  if (!ctx) {
    emit('complete')
    return
  }
  const dpr = window.devicePixelRatio || 1
  const width = canvas.clientWidth || window.innerWidth
  const height = canvas.clientHeight || window.innerHeight
  canvas.width = width * dpr
  canvas.height = height * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  particles = spawn(width, height)
  startTime = performance.now()
  rafId = requestAnimationFrame(frame)
}

watch(
  () => props.visible,
  (value) => {
    if (value) {
      start()
    } else if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }
)

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<template>
  <transition name="fade">
    <canvas v-if="visible" ref="canvasRef" class="celebration"></canvas>
  </transition>
</template>

<style scoped>
.celebration {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: var(--z-celebration);
  pointer-events: none;
}
</style>