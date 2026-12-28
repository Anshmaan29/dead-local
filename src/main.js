import { openingFrame, length as introDuration } from './graphics/prologue.js'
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
let assist = false
let fireTouch = null,
  sprintTouch = null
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
  firing = fireTouch = sprintTouch = null
  for (const id of ['fire', 'sprint']) $(id).classList.remove('pressed')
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
  if (mode === 'intro') {
    $('cinema').hidden = true
    mode = 'play'
    audio.play('stage', 0)
  }
  if (mode !== 'play' || game.state.phase === 'escape') return
  mode = 'pause'
  clearControls()
  audio.play('stop')
  $('profile').hidden = false
  menu('PAUSED', game.state.stage?.brief || 'The train is waiting.', 'Resume')
  otherModes()
}
function act(type) {
  if (mode !== 'play') return
  if (type === 'duck') {
    duck = !duck
    return
  }
  if (type === 'focus') {
    aiming = !aiming
    return
  }
  if (type === 'fire' && (game.state.cooldown || game.state.reload)) return
  game.action(
    type,
    type === 'fire' ? view.aim(aim.x, aim.y, assist) : undefined,
  )
}
function setAim(x, y) {
  aim.x = x
  aim.y = y
  $('cross').style.left = (x + 1) * 50 + '%'
  $('cross').style.top = (1 - y) * 50 + '%'
}
function pointer(e) {
  if (
    mode !== 'play' ||
    (e.pointerType === 'mouse' && firing !== null && e.pointerId !== firing)
  )
    return
  assist = e.pointerType !== 'mouse'
  setAim((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
}
canvas.onpointermove = pointer
canvas.onpointerdown = (e) => {
  if (mode !== 'play') return
  pointer(e)
  if (e.button === 2) {
    aiming = true
    return
  }
  if (e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  if (fireTouch !== null && e.pointerType !== 'mouse') return
  firing = e.pointerId
  act('fire')
}
canvas.oncontextmenu = (e) => e.preventDefault()
function release(e) {
  if (e.button === 2) aiming = false
  if (e.pointerId === firing) firing = null
}
addEventListener('pointerup', release)
addEventListener('pointercancel', release)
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
  if (mode !== 'play' || fireTouch !== null) return
  e.preventDefault()
  fireTouch = e.pointerId
  fireButton.setPointerCapture(e.pointerId)
  fireButton.classList.add('pressed')
  assist = true
  act('fire')
}
fireButton.onlostpointercapture = (e) => {
  if (fireTouch === e.pointerId) fireTouch = null
  fireButton.classList.remove('pressed')
}
const sprintButton = $('sprint')
sprintButton.onpointerdown = (e) => {
  if (mode !== 'play' || sprintTouch !== null) return
  e.preventDefault()
  sprintTouch = e.pointerId
  sprintButton.setPointerCapture(e.pointerId)
  sprintButton.classList.add('pressed')
}
sprintButton.onlostpointercapture = (e) => {
  if (sprintTouch === e.pointerId) sprintTouch = null
  sprintButton.classList.remove('pressed')
}
const stick = $('pad')
function moveStick(e) {
  if (!stick.hasPointerCapture(e.pointerId)) return
  const r = stick.getBoundingClientRect()
  pad.x = Math.max(-1, Math.min(1, (2 * (e.clientX - r.left)) / r.width - 1))
  pad.z = Math.max(-1, Math.min(1, (2 * (e.clientY - r.top)) / r.height - 1))
  const length = Math.hypot(pad.x, pad.z)
  if (length < 0.12) pad.x = pad.z = 0
  else if (length > 1) {
    pad.x /= length
    pad.z /= length
  }
  stick.firstElementChild.style.transform = `translate(${pad.x * 22}px, ${pad.z * 22}px)`
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  moveStick(e)
}
stick.onpointermove = moveStick
stick.onlostpointercapture = () => {
  pad.x = pad.z = 0
  stick.firstElementChild.style.transform = ''
}
addEventListener('keydown', (e) => {
  if (mode === 'intro' && ['Escape', 'Space', 'Enter'].includes(e.code)) {
    e.preventDefault()
    finishIntro()
    return
  }
  if (mode !== 'play' || e.repeat) return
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
addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
function event(name, data) {
  controller.shake(name, data)
  feedback(name, data)
  audio.play(name, data)
  if (name === 'stage') clearControls()
  if (name === 'rescue') {
    firing = null
    duck = aiming = false
  }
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
let introTime = 0
function finishIntro() {
  if (mode !== 'intro') return
  $('cinema').hidden = true
  audio.play('stage', 0)
  enter()
}
$('skip').onclick = finishIntro
function begin(selected, saved) {
  const intro =
    selected === campaign &&
    !saved?.chapter &&
    mode !== 'result' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  audio.unlock()
  mission = selected
  game?.dispose()
  game = createGame(
    intro
      ? (name, data) => {
          if (name !== 'stage' || data !== 0) event(name, data)
        }
      : event,
    mission,
    saved,
  )
  if (mission === campaign) {
    checkpoint = game.state.checkpoint
    save(checkpoint)
  }
  applyProfile()
  if (intro) {
    clearControls()
    $('screen').hidden = $('hud').hidden = true
    $('cinema').hidden = false
    $('caption').textContent = ''
    introTime = 0
    mode = 'intro'
    last = performance.now()
    audio.play('intro')
    view.draw(openingFrame(game.state, 0))
  } else enter()
}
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
  if (mode === 'intro') {
    if (pressed[0] || pressed[9]) finishIntro()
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
  if (mode === 'intro') {
    const t = introTime
    introTime += Math.max(0, (now - last) / 1000)
    last = now
    if (introTime >= introDuration) {
      finishIntro()
      return
    }
    if (t < 3.3 && introTime >= 3.3) audio.play('horn')
    if (t < 9.55 && introTime >= 9.55) audio.play('blackout')
    if (t < 11.8 && introTime >= 11.8) audio.play('snarl', 0)
    $('caption').textContent =
      t < 0.8
        ? ''
        : t < 5.35
          ? '23:47   /   ' + s.profile.city.toUpperCase() + '   ·   LAST LOCAL'
          : t < 6.4
            ? ''
            : t < 9.5
              ? 'Control, someone’s still in coach nine.'
              : t < 12.45
                ? 'Lock the door!'
                : t < 13.3
                  ? ''
                  : 'Reach coach nine. Bring them back.'
    view.draw(openingFrame(s, introTime))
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
  acc += Math.min(0.15, (now - last) / 1000)
  last = now
  while (acc >= step) {
    s.aimX = aim.x
    s.aimY = aim.y
    s.aiming += ((aiming || input.down[6] ? 1 : 0) - s.aiming) * 0.19
    s.lookX = s.lookX * 0.92 - aim.x * 0.00672
    s.lookY = s.lookY * 0.92 + aim.y * 0.00536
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
      sprint: keys.has('ShiftLeft') || input.down[10] || sprintTouch !== null,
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
      enter()
    } else begin(mission, mission === campaign ? checkpoint : null)
  }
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
