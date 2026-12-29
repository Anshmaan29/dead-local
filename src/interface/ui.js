import { doorZ, stations } from '../core/escape.js'
import './style.css'
import { weapons } from '../core/game.js'
const el = (id) => document.getElementById(id)
const lever = document.querySelector('[data-action=lever]')
const heading = document.querySelector('h1')
const kick = document.querySelector('[data-action=kick]')
let expiry = 0,
  latest,
  resultData
let rightHand = false
try {
  rightHand = localStorage.getItem('dead-local-pad-right') === 'true'
} catch {}
function setHand() {
  document.body.classList.toggle('pad-right', rightHand)
  el('hand').textContent = 'Move pad: ' + (rightHand ? 'right' : 'left')
  el('hand').setAttribute('aria-pressed', String(rightHand))
}
setHand()
el('hand').onclick = () => {
  rightHand = !rightHand
  setHand()
  try {
    localStorage.setItem('dead-local-pad-right', String(rightHand))
  } catch {}
}
function tip(s) {
  if (s.run)
    return s.phase === 'won'
      ? 'Chain kills within 3 seconds for up to 8× points.'
      : 'Kick to clear space. Tap the amber locks to open doors.'
  if (s.phase === 'won') return 'Keep a spare round for the plate.'
  if (s.reason.includes('early') || s.reason.includes('behind'))
    return 'Wait for the yellow vest to cross before closing the gate.'
  if (s.reason.includes('round'))
    return 'Aim for the yellow plate to draw the crowd away.'
  if (s.reason.includes('before separation'))
    return 'Keep moving through the waves, then detach promptly.'
  return 'Use kick when infected get close. Reload between attacks.'
}
export function menu(title, info, label) {
  el('screen').hidden = false
  el('hud').hidden = true
  heading.innerText = title
  const result = latest && ['won', 'lost'].includes(latest.phase)
  el('intro').innerText = info
  el('result-extra').hidden = !result
  el('share').hidden = !result
  el('hand').hidden = !!result
  heading.classList.add('compact')
  document.querySelector('.help').hidden = !!result
  if (result) {
    let best = 0
    try {
      best = Number(localStorage.getItem(latest.mission.id)) || 0
    } catch {}
    el('result-extra').textContent = `Best ${best || '—'} · Tip: ${tip(latest)}`
    resultData = {
      profile: latest.profile,
      title: title.replace(/\s+/g, ' '),
      info: info.replace(/\s+/g, ' · '),
      best,
      tip: tip(latest),
    }
  }
  el('start').textContent = label
}
export function showGame() {
  el('screen').hidden = true
  el('hud').hidden = false
  el('message').textContent = ''
}
export function feedback(name, payload) {
  if (['critical', 'impact', 'shatter'].includes(name)) {
    const marker = el('marker')
    marker.className = name
    marker.getAnimations().forEach((a) => a.cancel())
    marker.animate(
      [
        { opacity: 1, scale: name === 'shatter' ? 1.7 : 1.25 },
        { opacity: 0, scale: 1 },
      ],
      { duration: name === 'impact' ? 170 : 300 },
    )
    if (name !== 'shatter') return
  }
  const text = {
    safe: 'Passenger clear · Close gate',
    jam: 'Gate blocked · Wait',
    clang: 'They heard the plate',
    empty: 'Empty',
    detach: 'Coach released',
    relay: 'Fuse live',
    brake: 'Emergency brake',
    stunned: 'Charge broken',
    rescue: 'Three rounds · Draw them away',
    critical: 'Critical hit',
    hatch: 'Hatch open · Push forward to skip the swarm',
    fixed: 'Coupling repaired · Final wave bypassed',
    kit: 'Resupplied  /  +3 shells',
    noShells: 'No shells · Find a case or down a heavy',
    shells: '+2 shells',
    saved: 'Vest clear  /  +1 shell',
    shield: 'Aim at the legs or use the shotgun',
    kneel: 'Kneeling · Go for the head',
    shatter: 'Steel shattered',
    rage: 'Power down · Watch the roof',
    cut: 'Adrenaline cut',
    frost: 'Frozen · 3 seconds',
    arc: 'Live wire · Floor charged',
    fuel: 'Fuel ignited',
    unlock: 'Mouse look unavailable',
  }
  if (!text[name]) return
  el('message').textContent = text[name]
  expiry = performance.now() + 1100
}
const action = (name) => document.querySelector('[data-action=' + name + ']')
export function renderHUD(s) {
  latest = s
  const rescue = s.phase === 'rescue',
    stage = s.stage
  const secs = Math.ceil(s.time)
  const remaining = Math.ceil((stage?.duration || 0) - s.clock)
  let goal = stage?.goal || 'Hold the aisle'
  if (stage?.waves) goal += '  ' + s.wave + '/' + stage.waves
  if (s.chapter === 1)
    goal =
      s.signal < s.wave
        ? 'Shoot orange fuse ' + (s.signal + 1) + '/3'
        : 'Clear the aisle'
  if (s.chapter === 5) goal = 'Dodge the arms · ' + remaining + 's'
  if (s.chapter === 2) goal = 'Hold out · ' + remaining + 's'
  if (s.hatch) goal = 'Sprint to green hatch or clear roof'
  if (s.chapter === 3 && !s.repaired)
    goal =
      'Stand by Rafiq · Repair ' +
      Math.floor(s.repair * 100) +
      '%  /  HP ' +
      s.engineer
  if (s.repaired) goal = 'Guard Rafiq · ' + s.engineer + '% · ' + s.wave + '/3'
  if (!stage) goal += ' ' + s.wave + '/2'
  if (rescue)
    goal =
      s.gate === 1
        ? 'Detach'
        : s.safe
          ? 'Close gate'
          : s.lure > 0
            ? 'Wait for yellow vest'
            : 'Shoot yellow plate'
  if (s.separation) goal = 'Coach released'
  el('hud').classList.toggle(
    'cinematic',
    s.phase === 'escape' || s.separation > 0,
  )
  el('tally').hidden = el('routeProgress').hidden = !s.run
  el('hud').classList.toggle('sprint', !!s.run)
  const gap = s.run ? s.player.z - doorZ(s.coach) : 0
  const cab = s.coach === 2
  const near = gap <= (cab ? 1.8 : 1.9)
  if (s.run) {
    const locks = s.locks.filter((l) => !l.broken).length
    const reverse = Math.cos(s.lookX) < 0
    goal = s.jump
      ? 'Crossing'
      : reverse
        ? 'Turn toward the cab'
        : cab
          ? near
            ? 'Pull brake'
            : 'Reach the brake'
          : locks
            ? gap > 9
              ? 'Push forward'
              : 'Shoot ' + (locks === 1 ? 'amber lock' : 'both locks')
            : near
              ? 'Jump the gap'
              : 'Run to the gap'
    if (!reverse && !s.jump && (!near || locks))
      goal += ' · ' + Math.round(gap) + ' m'
    if (
      !reverse &&
      near &&
      !locks &&
      !s.jump &&
      !matchMedia('(pointer:coarse)').matches
    )
      goal += ' · Space'
    el('tally').firstElementChild.textContent = String(s.points).padStart(
      5,
      '0',
    )
    el('tally').lastElementChild.textContent = '×' + s.combo
    el('routeProgress').firstElementChild.style.transform =
      'scaleX(' + Math.max(0, -s.player.z / 62) + ')'
  }
  el('goal').textContent = s.opening ? 'Cover the yellow vest' : goal
  const radio = el('radio')
  radio.textContent = s.opening
    ? s.enemies[0]?.hp
      ? 'Cover Rafiq'
      : 'Rafiq is clear'
    : stage && !rescue && s.clock < 4.8
      ? stage.radio
      : ''
  el('hud').classList.toggle('opening', !!s.opening)
  el('hud').classList.toggle('cut', s.cut > 0)
  el('clock').textContent = s.mission.endless
    ? 'Stop ' + (s.stop + 1) + ' · ' + stage.name
    : stage && !rescue
      ? s.chapter + 1 + ' / ' + s.mission.route.length + '   ' + stage.name
      : secs + 's'
  el('danger').textContent =
    s.beam > 0
      ? s.player.y > 1.26
        ? matchMedia('(pointer: coarse)').matches
          ? 'DUCK'
          : 'DUCK  ·  C'
        : 'STAY LOW'
      : s.boss?.windup > 0
        ? 'CHARGE  ·  SHOOT OR BRAKE'
        : ''
  if (s.run) {
    el('clock').textContent = secs + 's  /  ' + stations[s.coach]
    if (s.seal > 0) radio.textContent = 'Door sealed · +18 HP'
    else if (s.behind && Math.cos(s.lookX) > 0)
      radio.textContent = '↓ Behind you'
    else if (s.burst && s.clock % 30 < 1.8 && s.clock > 15)
      radio.textContent = 'Horde incoming'
  }
  if (s.boss?.jump > 0)
    el('danger').textContent =
      s.boss.land > 0 ? '← DODGE LEFT' : 'DODGE RIGHT →'
  if (s.arm > 0)
    el('danger').textContent =
      (s.safeLane * s.player.x > 0.3 ? 'HOLD ' : 'MOVE ') +
      (s.safeLane > 0 ? 'RIGHT →' : '← LEFT')
  if (s.chapter === 6) {
    const cry = Math.min(
      ...s.enemies.filter((e) => e.hp && e.cry).map((e) => e.cry),
    )
    if (cry < 6) el('danger').textContent = 'Screamer · ' + Math.ceil(cry) + 's'
  }
  el('boss').hidden = !s.boss
  if (s.boss) {
    const bar = el('boss').querySelector('progress')
    bar.max = s.boss.max
    bar.value = s.boss.hp
  }
  el('hud').style.setProperty(
    '--wound',
    Math.max(s.damage || 0, s.player.hp < 25 ? 0.31 : 0),
  )
  const ammo = s.ammo[s.weapon]
  const mag = s.weapon === 'carbine' ? s.mag : weapons[s.weapon].size
  el('status').textContent =
    Math.max(0, s.player.hp) +
    ' HP  /  ' +
    (s.reload
      ? 'Reloading'
      : s.weapon + '  ' + ammo + (rescue ? '' : ' / ' + mag))
  el('status').style.setProperty(
    '--hp',
    Math.max(0, (100 * s.player.hp) / (s.player.max || 100)) + '%',
  )
  el('status').style.setProperty(
    '--ammo',
    (100 * ammo) / (rescue ? 3 : mag) + '%',
  )
  el('status').classList.toggle('warning', s.player.hp <= 30 || ammo < 2)
  if (performance.now() > expiry)
    el('message').textContent =
      s.kit && s.clock > 5 && s.clock < 8 && !s.arm && !s.beam
        ? 'Walk to the green case · ' + (s.kit.x < 0 ? 'left' : 'right')
        : ''
  if (
    s.chain >= 3 &&
    s.elapsed - s.lastKill < 1.2 &&
    performance.now() > expiry
  )
    el('message').textContent = s.chain + '× streak'
  const swap = action('swap')
  swap.textContent = stage
    ? s.weapon === 'shotgun'
      ? 'Carbine'
      : 'Shells ' + (s.ammo.shotgun + s.reserve)
    : 'Swap'
  if (s.weapon === 'shotgun' && stage)
    el('status').textContent += '  +' + s.reserve
  if (
    !el('message').textContent &&
    s.chapter === 0 &&
    s.clock > 8 &&
    s.clock < 13 &&
    !s.hatch
  )
    el('message').textContent = 'Shoot a red tank when they crowd it'
  if (!el('message').textContent && s.drops?.length)
    el('message').textContent =
      'Collect shells · ' + (s.drops[0].x < s.player.x ? 'left' : 'right')
  kick.textContent = s.kick ? 'Kick ' + s.kick.toFixed(1) : 'Kick'
  lever.hidden = !rescue
  lever.textContent =
    s.gate === 1 ? 'Detach' : s.closing ? 'Open' : 'Close gate'
  for (const name of ['swap', 'reload']) action(name).hidden = rescue
  action('brake').hidden = !stage || rescue
  action('brake').textContent = s.brake
    ? 'Brake ' + Math.ceil(s.brake)
    : 'Brake'
  if (s.run) {
    action('brake').hidden = !matchMedia('(pointer:coarse)').matches
    action('brake').textContent = '180°'
    lever.hidden = !!s.jump || !near || (!cab && s.open < 0.92)
    lever.textContent = cab ? 'Pull brake' : 'Jump'
    if (!lever.hidden) swap.hidden = true
    else
      swap.textContent =
        s.weapon === 'shotgun'
          ? 'Carbine'
          : 'Shells ' + (s.ammo.shotgun + s.reserve)
  }
  action('duck').hidden = s.chapter !== 2
  action('duck').textContent = s.player.y < 1.26 ? 'Stand' : 'Duck'
}
el('share').onclick = async () => {
  if (!resultData) return
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const c = canvas.getContext('2d')
  c.fillStyle = '#091115'
  c.fillRect(0, 0, 1080, 1920)
  c.fillStyle = '#ffb729'
  c.fillRect(90, 120, 900, 12)
  c.font = 'bold 38px sans-serif'
  c.fillText(
    (
      resultData.profile.city +
      ' → ' +
      resultData.profile.station
    ).toUpperCase(),
    90,
    205,
    900,
  )
  c.fillStyle = '#fff6df'
  c.font = '900 130px sans-serif'
  c.fillText('DEAD', 90, 420)
  c.fillText('LOCAL', 90, 560)
  c.fillStyle = '#ffb729'
  c.font = 'bold 64px sans-serif'
  c.fillText(resultData.title, 90, 800)
  c.fillStyle = '#fff6df'
  c.font = '38px sans-serif'
  const lines = [
    resultData.info,
    `Best ${resultData.best || '—'}`,
    `Tip: ${resultData.tip}`,
  ]
  let y = 920
  for (const line of lines) {
    let current = ''
    for (const word of line.split(' ')) {
      const next = current ? current + ' ' + word : word
      if (c.measureText(next).width > 880 && current) {
        c.fillText(current, 90, y)
        y += 58
        current = word
      } else current = next
    }
    c.fillText(current, 90, y)
    y += 90
  }
  c.fillStyle = '#bdb7a8'
  c.font = '30px sans-serif'
  c.fillText(resultData.profile.city.toUpperCase() + ' RESCUE', 90, 1740)
  canvas.toBlob(async (blob) => {
    if (!blob) return
    const file = new File([blob], 'dead-local-result.png', {
      type: 'image/png',
    })
    const url = new URL(import.meta.env.BASE_URL, location.href).href
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: 'Dead Local — ' + resultData.profile.city,
          text: resultData.title,
          url,
          files: [file],
        })
        return
      } catch (error) {
        if (error.name === 'AbortError') return
      }
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }, 'image/png')
}
