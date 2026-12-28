import { createController } from './interface/controller.js'
import { score, campaign, mumbai, nightService } from './core/mission.js'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/900.css'
import { createGame, initPhysics, step } from './core/game.js'
import { createView } from './graphics/view.js'
import { createAudio } from './audio/index.js'
import { menu, showGame, feedback, renderHUD } from './interface/ui.js'

const $ = (id) => document.getElementById(id)
const canvas = document.querySelector('canvas')
const audio = createAudio()
const controller = createController()
const keys = new Set()
const pad = { x: 0, z: 0 }
let game,
  view,
  mission = campaign,
  mode = 'title',
  last = 0,
  acc = 0
const touch = matchMedia('(pointer: coarse)')
let assist = touch.matches
let fireTouch = null,
  moveTouch = null,
  lookTouch = null
let yaw = 0,
  pitch = 0,
  freeze = 0,
  cut = 0
const locked = () => document.pointerLockElement === canvas
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let firing = null,
  aiming = false,
  duck = false
const aim = { x: 0, y: 0 }
const saveKey = 'storm-run-v2'
const prefs = ['callsign', 'destination', 'quality']
$('quality').value = matchMedia('(pointer:coarse)').matches ? 'low' : 'high'
for (const id of prefs) {
  const field = $(id)
  try {
    const value = localStorage.getItem('local-' + id)
    if (
      value &&
      (id === 'callsign' || [...field.options].some((o) => o.value === value))
    )
      field.value = value
  } catch {}
  field.onchange = () => {
    try {
      localStorage.setItem('local-' + id, field.value)
    } catch {}
    applyProfile()
  }
}
function applyProfile() {
  const [city, station] = $('destination').value.split(' · ')
  document.title = 'Dead Local — ' + city
  $('line').textContent = (city + ' · 23:47 → ' + station).toUpperCase()
  if (mode === 'title')
    $('intro').textContent =
      'The last train to ' +
      station +
      ' has gone dark. Get across the roof and bring the passengers home.'
  if (game) {
    game.state.profile = {
      name: $('callsign').value.trim().slice(0, 16) || 'Arjun',
      city,
      station,
    }
    game.state.quality = $('quality').value
  }
}
applyProfile()
function save(checkpoint) {
  try {
    if (checkpoint) localStorage.setItem(saveKey, JSON.stringify(checkpoint))
    else localStorage.removeItem(saveKey)
  } catch {}
}
let checkpoint
try {
  const legacy = localStorage.getItem('storm-run-v1')
  const saved = JSON.parse(localStorage.getItem(saveKey) ?? legacy)
  if (legacy) {
    if (!localStorage.getItem(saveKey) && saved?.chapter === 5)
      saved.chapter = 7
    save(saved)
    if (localStorage.getItem(saveKey)) localStorage.removeItem('storm-run-v1')
  }
  if (saved && campaign.route[saved.chapter] && Array.isArray(saved.mods))
    checkpoint = saved
} catch {}
function clearControls() {
  keys.clear()
  firing = fireTouch = moveTouch = lookTouch = null
  $('fire').classList.remove('pressed')
  $('pad').removeAttribute('style')
  $('pad').firstElementChild.style.transform = ''
  $('pad').classList.remove('running')
  $('ads').setAttribute('aria-pressed', 'false')
  if (locked() && mode !== 'play') document.exitPointerLock()
  pad.x = pad.z = 0
  aiming = duck = false
}
function otherModes() {
  $('restart').hidden = false
  $('restart').textContent =
    mission !== campaign && checkpoint?.chapter
      ? 'Resume campaign'
      : 'New campaign'
  $('restart').onclick = () =>
    begin(campaign, mission !== campaign ? checkpoint : null)
  $('quick').hidden = $('night').hidden = false
}
function pause() {
  if (mode === 'ready') {
    $('engage').hidden = true
    game.state.idle = 0
    mode = 'play'
  }
  if (mode !== 'play' || game.state.phase === 'escape') return
  mode = 'pause'
  clearControls()
  audio.play('stop')
  $('profile').hidden = false
  menu('PAUSED', game.state.stage?.brief || 'The train is waiting.', 'Resume')
  otherModes()
}
function act(type, point = aim) {
  if (mode !== 'play') return
  if (type === 'duck') {
    duck = !duck
    return
  }
  if (type === 'focus') {
    aiming = !aiming
    $('ads').setAttribute('aria-pressed', String(aiming))
    return
  }
  if (type === 'fire' && (game.state.cooldown || game.state.reload)) return
  if (type === 'fire') {
    $('marker').style.left = (point.x + 1) * 50 + '%'
    $('marker').style.top = (1 - point.y) * 50 + '%'
  }
  game.action(
    type,
    type === 'fire' ? view.aim(point.x, point.y, assist) : undefined,
  )
}
function setAim(x, y) {
  aim.x = x
  aim.y = y
  $('cross').style.left = (x + 1) * 50 + '%'
  $('cross').style.top = (1 - y) * 50 + '%'
}
function turn(dx, dy, mobile) {
  const sensitivity =
    (mobile ? 1.48 / Math.min(innerHeight, innerWidth) : 0.00215) *
    (aiming ? 0.56 : 1)
  yaw = Math.max(-1.5, Math.min(1.5, yaw - dx * sensitivity))
  pitch = Math.max(-1.12, Math.min(0.92, pitch - dy * sensitivity))
}
function startDrag(e) {
  e.currentTarget.setPointerCapture(e.pointerId)
  assist = true
  setAim(0, 0)
  return {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    start: e.timeStamp,
    travel: 0,
  }
}
function drag(e) {
  if (mode !== 'play') return
  const finger = fireTouch?.id === e.pointerId ? fireTouch : lookTouch
  if (!finger || finger.id !== e.pointerId) return
  const dx = e.clientX - finger.x,
    dy = e.clientY - finger.y
  finger.travel += Math.hypot(dx, dy)
  finger.x = e.clientX
  finger.y = e.clientY
  turn(dx, dy, true)
}
function mouseAim(e) {
  assist = false
  if (locked()) return setAim(0, 0)
  setAim((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
}
canvas.onpointermove = (e) => {
  if (mode !== 'play') return
  if (e.pointerType !== 'mouse') return drag(e)
  mouseAim(e)
  if (locked()) turn(e.movementX, e.movementY, false)
}
canvas.onpointerdown = (e) => {
  if (mode === 'ready') {
    assist = e.pointerType !== 'mouse'
    engage()
    return
  }
  if (mode !== 'play') return
  if (e.pointerType !== 'mouse') {
    const side = document.body.classList.contains('pad-right')
      ? innerWidth - e.clientX
      : e.clientX
    if (
      !game.state.opening &&
      side < innerWidth * 0.37 &&
      e.clientY > innerHeight * 0.55 &&
      !moveTouch
    )
      return startStick(e)
    if (!lookTouch) lookTouch = startDrag(e)
    return
  }
  mouseAim(e)
  if (e.button === 2) {
    aiming = true
    return
  }
  if (e.button !== 0) return
  if (!locked()) canvas.setPointerCapture(e.pointerId)
  firing = e.pointerId
  act('fire')
}
// A mouse chord only produces pointerdown for its first button. Read the
// bitmask too so holding ADS and pulling the trigger works in either order.
canvas.addEventListener('mousedown', (e) => {
  if (mode !== 'play' || !(e.buttons & 2)) return
  aiming = true
  if (e.button === 0 && firing === null) {
    firing = 'mouse'
    act('fire')
  }
})
addEventListener('mouseup', (e) => {
  if (e.button === 0) firing = null
  if (e.button === 2) aiming = false
})
canvas.oncontextmenu = (e) => e.preventDefault()
function release(e) {
  if (e.pointerType === 'mouse' && e.type === 'pointercancel') aiming = false
  if (e.pointerId === firing && e.button !== 2) firing = null
  if (e.pointerId === lookTouch?.id) {
    // A tap is a deliberate shot. A swipe never spends a round.
    if (
      e.type === 'pointerup' &&
      lookTouch.travel < 8 &&
      e.timeStamp - lookTouch.start < 245 &&
      !fireTouch
    ) {
      act('fire', {
        x: (e.clientX / innerWidth) * 2 - 1,
        y: 1 - (e.clientY / innerHeight) * 2,
      })
    }
    lookTouch = null
  }
  if (e.pointerId === fireTouch?.id) {
    fireTouch = null
    $('fire').classList.remove('pressed')
  }
  if (e.pointerId === moveTouch?.id) {
    moveTouch = null
    pad.x = pad.z = 0
    stick.removeAttribute('style')
    stick.firstElementChild.style.transform = ''
    stick.classList.remove('running')
  }
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  addEventListener(type, release)
function lockMouse() {
  if (locked()) return document.exitPointerLock()
  canvas.requestPointerLock?.()?.catch(() => feedback('unlock'))
}
document.addEventListener('pointerlockchange', () => {
  firing = null
  aiming = false
  setAim(0, 0)
  if (!locked() && mode === 'play') pause()
})
$('sound').onclick = (e) => {
  audio.toggle()
  e.currentTarget.blur()
}
$('pause').onclick = pause
for (const btn of document.querySelectorAll('[data-action]'))
  btn.onclick = () => {
    act(btn.dataset.action)
    btn.blur()
  }
const fireButton = $('fire')
fireButton.onpointerdown = (e) => {
  if (mode !== 'play' || fireTouch) return
  e.preventDefault()
  fireTouch = startDrag(e)
  fireButton.classList.add('pressed')
  act('fire')
}
fireButton.onpointermove = drag
const stick = $('pad')
function startStick(e) {
  if (mode !== 'play' || moveTouch) return
  e.preventDefault()
  stick.setPointerCapture(e.pointerId)
  const r = stick.getBoundingClientRect()
  moveTouch = { id: e.pointerId, x: e.clientX, y: e.clientY }
  stick.style.transform =
    'translate(' +
    (e.clientX - r.left - r.width / 2) +
    'px,' +
    (e.clientY - r.top - r.height / 2) +
    'px)'
}
stick.onpointerdown = startStick
stick.onpointermove = (e) => {
  if (moveTouch?.id !== e.pointerId) return
  const x = e.clientX - moveTouch.x,
    z = e.clientY - moveTouch.y
  const distance = Math.hypot(x, z)
  const power = Math.min(1, Math.max(0, (distance - 5) / 34))
  pad.x = (x * power) / (distance || 1)
  pad.z = (z * power) / (distance || 1)
  stick.firstElementChild.style.transform =
    'translate(' + pad.x * 29 + 'px,' + pad.z * 29 + 'px)'
  stick.classList.toggle('running', power === 1)
}
addEventListener('keydown', (e) => {
  if (mode === 'ready' && ['Enter', 'Space'].includes(e.code)) {
    e.preventDefault()
    engage()
    return
  }
  if (mode !== 'play' || e.repeat) return
  if (e.code === 'KeyM') return lockMouse()
  keys.add(e.code)
  if (e.code === 'Escape') pause()
  const cmd = {
    KeyR: 'reload',
    KeyQ: 'swap',
    Space: 'lever',
    KeyF: 'kick',
    KeyB: 'brake',
    Enter: 'fire',
    KeyZ: 'focus',
  }[e.code]
  if (cmd) {
    e.preventDefault()
    act(cmd)
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  if (mode !== 'ready') pause()
})
window.screen.orientation?.addEventListener('change', () => {
  if (mode === 'play') clearControls()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode !== 'ready') pause()
})
function event(name, data) {
  controller.shake(name, data)
  feedback(name, data)
  audio.play(name, data)
  if (name === 'critical' || (name === 'shot' && data === 'shotgun'))
    freeze = 0.035
  if (name === 'cut' && !reduced.matches) cut = 0.35
  if (name === 'stage' || name === 'rescue') {
    clearControls()
    yaw = pitch = 0
    setAim(0, 0)
  }
}
function engage() {
  if (mode !== 'ready') return
  game.state.idle = 0
  audio.unlock()
  audio.play('stage', 0)
  audio.play('cover')
  audio.play('snarl', 0.2)
  $('engage').hidden = true
  mode = 'play'
  act('fire')
  last = performance.now()
  acc = 0
}
function enter() {
  applyProfile()
  clearControls()
  setAim(0, 0)
  document.activeElement?.blur()
  $('supply').hidden = true
  $('restart').hidden = true
  $('quick').hidden = true
  $('night').hidden = true
  showGame()
  view.draw(game.state)
  renderHUD(game.state)
  last = performance.now()
  acc = 0
  mode = 'play'
}
function begin(selected, saved, ready = false) {
  if (!ready) audio.unlock()
  mission = selected
  game?.dispose()
  yaw = pitch = cut = freeze = 0
  const opening = selected === campaign && !saved?.chapter && mode !== 'result'
  game = createGame(event, mission, opening ? { opening: true } : saved)
  if (mission === campaign) {
    checkpoint = game.state.checkpoint
    save(checkpoint)
  }
  enter()
  if (ready) {
    mode = 'ready'
    $('engage').hidden = false
    $('engage').focus({ preventScroll: true })
  } else if (opening) audio.play('stage', 0)
}
$('engage').onclick = engage
function options(s) {
  mode = 'supply'
  clearControls()
  $('hud').hidden = true
  $('supply').hidden = false
  $('stop-label').textContent = mission.endless
    ? 'Night service   /   ' + (s.stop + 1) + ' stops cleared'
    : 'Checkpoint   /   Next stop'
  $('next').textContent = mission.endless
    ? 'Choose your route'
    : mission.route[s.chapter + 1].name
  $('briefing').textContent = mission.endless
    ? 'Every fifth stop is a boss fight. You can carry five upgrades. The oldest one gets replaced.'
    : mission.route[s.chapter + 1].brief
  $('choices').replaceChildren()
  for (const perk of s.choices) {
    const b = document.createElement('button')
    const title = document.createElement('strong')
    title.textContent = mission.endless
      ? mission.route[perk.next].name
      : perk.name
    b.append(
      title,
      document.createTextNode(
        mission.endless
          ? mission.route[perk.next].goal + ' · ' + perk.text
          : perk.text,
      ),
    )
    b.onclick = () => {
      if (mode !== 'supply') return
      game.action('choose', perk.id)
      if (!mission.endless) {
        checkpoint = s.checkpoint
        save(checkpoint)
      }
      enter()
    }
    $('choices').append(b)
  }
}
function finish(s) {
  mode = 'result'
  clearControls()
  audio.play('stop')
  const won = s.phase === 'won'
  let result = s.reason
  if (won || mission.endless) {
    const points = score(s)
    let best = points
    try {
      best = Math.max(points, Number(localStorage.getItem(s.mission.id)) || 0)
      localStorage.setItem(s.mission.id, String(best))
    } catch {}
    result =
      (mission.endless ? 'Night service · ' + s.stop + ' stops' : 'Rescued') +
      ' · ' +
      points +
      ' points · Best ' +
      best
    if (s.mission === campaign) {
      save(null)
      checkpoint = null
    }
  }
  $('profile').hidden = true
  menu(
    won ? 'COACH\nCLEAR' : 'TRAIN\nLOST',
    result +
      '\n' +
      s.kills +
      ' stopped · ' +
      Math.floor(s.elapsed) +
      's elapsed',
    won
      ? 'Play again'
      : mission.endless
        ? 'Retry endless'
        : mission.route
          ? 'Retry chapter'
          : 'Retry mission',
  )
  otherModes()
}
function gamepadInput(now) {
  const input = controller.poll()
  const { axes, pressed, down } = input
  $('gamepad').hidden = !input.connected
  if (input.disconnected) pause()
  if (!input.connected || document.hidden) return input
  if (mode === 'ready') {
    if (pressed[0] || pressed[9]) engage()
    return input
  }
  if (mode !== 'play') {
    const menu = mode === 'supply' ? $('choices') : $('brief')
    const buttons = [...menu.querySelectorAll('button')].filter(
      (b) => !b.hidden && !b.disabled && b.offsetWidth,
    )
    const index = buttons.indexOf(document.activeElement)
    const shift =
      (pressed[13] || pressed[15] ? 1 : 0) -
      (pressed[12] || pressed[14] ? 1 : 0)
    const current =
      buttons[(Math.max(0, index) + shift + buttons.length) % buttons.length]
    if (index === -1 || shift) current?.focus()
    if (pressed[0] || pressed[9]) current?.click()
  } else if (pressed[9]) pause()
  else {
    const speed =
      Math.min(0.05, Math.max(0, (now - last) / 1000)) * (down[6] ? 0.95 : 2.1)
    if (axes[2] || axes[3]) {
      assist = true
      const bound = (v) => Math.min(0.98, Math.max(-0.98, v))
      setAim(
        bound(aim.x + (axes[2] * speed * innerHeight) / innerWidth),
        bound(aim.y - axes[3] * speed),
      )
    }
    const commands = ['lever', 'duck', 'reload', 'swap', 'kick', 'brake']
    commands.forEach((cmd, i) => {
      if (pressed[i]) act(cmd)
    })
    if (pressed[7]) act('fire')
  }
  return input
}
function loop(now) {
  requestAnimationFrame(loop)
  const input = gamepadInput(now)
  const s = game.state
  if (mode === 'ready') {
    if (now - last >= 50) {
      last = now
      s.idle = now / 1000
      view.draw(s)
    }
    return
  }
  if (mode === 'title') {
    if (now - last < 40) return
    last = now
    s.elapsed = now / 1000
    s.preview = true
    view.draw(s)
    return
  }
  if (mode !== 'play') return
  let dt = Math.min(0.15, Math.max(0, (now - last) / 1000))
  const held = Math.min(freeze, dt)
  freeze -= held
  dt -= held
  const slowed = Math.min(cut, dt)
  cut -= slowed
  s.cut = cut
  acc += dt - slowed * 0.65
  const tracking = s.enemies.some((e) => e.hp && e.kind === 'runner')
    ? view.tracking(aim.x, aim.y)
    : -1
  if (assist && (fireTouch || lookTouch) && !s.opening && !aiming) {
    const correction = view.magnet()
    if (correction) turn(correction.x * dt * 4, correction.y * dt * 4, true)
  }
  last = now
  while (acc >= step) {
    s.aimX = aim.x
    s.aimY = aim.y
    s.aiming += ((aiming || input.down[6] ? 1 : 0) - s.aiming) * 0.19
    const fps = locked() || assist
    s.lookX += ((fps ? yaw : -aim.x * 0.084) - s.lookX) * (fps ? 0.64 : 0.08)
    s.lookY += ((fps ? pitch : aim.y * 0.067) - s.lookY) * (fps ? 0.64 : 0.08)
    if (
      assist &&
      !s.reload &&
      !s.cooldown &&
      !s.ammo[s.weapon] &&
      s.phase === 'defend' &&
      (s.weapon !== 'shotgun' || s.reserve)
    )
      act('reload')
    if (
      (firing !== null || fireTouch !== null || input.down[7]) &&
      s.weapon === 'carbine' &&
      !s.cooldown &&
      !s.reload
    )
      act('fire')
    game.update({
      x: pad.x || input.axes[0] || keys.has('KeyD') - keys.has('KeyA'),
      z: pad.z || input.axes[1] || keys.has('KeyS') - keys.has('KeyW'),
      tracking,
      sprint:
        keys.has('ShiftLeft') ||
        input.down[10] ||
        Math.hypot(pad.x, pad.z) > 0.98,
      crouch: keys.has('KeyC') || duck,
    })
    acc -= step
  }
  view.draw(s)
  renderHUD(s)
  if (s.phase === 'choice') options(s)
  if (s.phase === 'lost' || s.phase === 'won') finish(s)
}
async function boot() {
  await initPhysics()
  view = createView(canvas)
  game = createGame(() => {}, campaign)
  applyProfile()
  game.state.enemies = []
  game.state.aiming = 0
  $('start').disabled = false
  $('start').textContent = checkpoint?.chapter
    ? 'Continue · ' + campaign.route[checkpoint.chapter].name
    : 'Start campaign'
  $('night').hidden = false
  $('night').onclick = () => begin(nightService)
  $('quick').hidden = false
  $('quick').onclick = () => begin(mumbai)
  $('restart').hidden = !checkpoint?.chapter
  $('restart').onclick = () => begin(campaign)
  $('start').onclick = () => {
    if (mode === 'pause') {
      audio.unlock()
      if (game.state.stage) audio.play('stage', game.state.chapter)
      enter()
    } else begin(mission, mission === campaign ? checkpoint : null)
  }
  if (!checkpoint?.chapter) begin(campaign, null, true)
  requestAnimationFrame(loop)
}
boot().catch((error) => {
  console.error(error)
  $('start').textContent = 'Reload'
  $('start').disabled = false
  $('start').onclick = () => location.reload()
  $('intro').textContent = /WebGL/i.test(error.message)
    ? 'This browser needs WebGL 2. Enable graphics acceleration, relaunch the browser and try again.'
    : 'The train could not load. Reload to try again.'
})
