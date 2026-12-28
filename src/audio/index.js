// All effects and ambience are synthesized locally; see SOURCES.md.
export function createAudio() {
  const music = new Audio()
  music.loop = false
  music.volume = 0.18
  let context,
    master,
    ambience,
    timer,
    fadeTimer,
    duckTimer,
    active = false,
    intense = false,
    beat = 0
  let muted = false
  try {
    muted = localStorage.getItem('dead-local-muted') === 'true'
  } catch {}
  const soundButton = document.getElementById('sound')
  function label() {
    soundButton.textContent = muted ? 'Sound off' : 'Sound on'
    soundButton.setAttribute('aria-pressed', String(muted))
    soundButton.setAttribute(
      'aria-label',
      muted ? 'Unmute sound' : 'Mute sound',
    )
  }
  label()
  function tone(
    hz,
    end,
    duration,
    volume,
    type = 'triangle',
    destination = master,
  ) {
    if (!context || !destination) return
    const t = context.currentTime,
      osc = context.createOscillator(),
      gain = context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t + duration)
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(destination)
    osc.start(t)
    osc.stop(t + duration)
  }
  function noise(duration, volume, filterHz = 1200, destination = master) {
    if (!context || !destination) return
    const buffer = context.createBuffer(
      1,
      Math.ceil(context.sampleRate * duration),
      context.sampleRate,
    )
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain(),
      t = context.currentTime
    source.buffer = buffer
    filter.type = 'lowpass'
    filter.frequency.value = filterHz
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    source.connect(filter).connect(gain).connect(destination)
    source.start(t)
    source.stop(t + duration)
  }
  function startLoops() {
    if (!context || !active || muted || document.hidden || timer) return
    ambience = context.createGain()
    ambience.gain.setValueAtTime(0.0001, context.currentTime)
    ambience.gain.linearRampToValueAtTime(1, context.currentTime + 0.3)
    ambience.connect(master)
    const tick = () => {
      if (!active || muted || document.hidden) return
      noise(0.32, 0.025, 2800, ambience) // rain
      tone(beat++ % 2 ? 125 : 92, 48, 0.1, 0.045, 'triangle', ambience) // wheels
      if (intense && beat % 2 === 0) noise(0.11, 0.025, 500, ambience) // footsteps
    }
    tick()
    timer = setInterval(tick, 340)
    if (intense) startMusic()
  }
  function startMusic() {
    clearInterval(fadeTimer)
    fadeTimer = null
    music.volume = 0.32
    if (music.getAttribute('src')) music.play().catch(() => {})
  }
  function stopLoops(reset = false) {
    if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel()
    clearInterval(timer)
    timer = null
    if (ambience && context) {
      const old = ambience,
        t = context.currentTime
      old.gain.cancelScheduledValues(t)
      old.gain.setTargetAtTime(0.0001, t, 0.07)
      setTimeout(() => old.disconnect(), 450)
      ambience = null
    }
    clearInterval(fadeTimer)
    if (reset || music.paused) {
      music.pause()
      if (reset) music.currentTime = 0
    } else {
      fadeTimer = setInterval(() => {
        music.volume = Math.max(0, music.volume - 0.03)
        if (music.volume <= 0.001) {
          clearInterval(fadeTimer)
          fadeTimer = null
          music.pause()
        }
      }, 35)
    }
    if (reset) {
      intense = false
      beat = 0
    }
  }
  function unlock() {
    try {
      context ??= new AudioContext()
      if (!master) {
        master = context.createGain()
        master.gain.value = 0.7
        master.connect(context.destination)
      }
      context
        .resume()
        .then(() => startLoops())
        .catch(() => {})
      active = true
      startLoops()
    } catch {
      /* Audio is optional when the browser blocks it. */
    }
  }
  function play(name, payload) {
    if (
      name === 'stage' ||
      name === 'intro' ||
      (name === 'wave' && payload === 1)
    ) {
      stopLoops(true)
      clearTimeout(duckTimer)
      active = true
      intense = true
      music.loop = name === 'stage'
      startLoops()
    }
    if (name === 'stop' || name === 'cleared') {
      active = false
      stopLoops()
      return
    }
    if (!context || muted || !active || document.hidden) return
    if (name === 'shot' || name === 'hurt' || name === 'brake') {
      music.volume = 0.21
      clearTimeout(duckTimer)
      duckTimer = setTimeout(() => {
        if (active && !muted && !fadeTimer) music.volume = 0.32
      }, 280)
    }
    switch (name) {
      case 'cover': {
        if (!window.speechSynthesis) break
        const call = new SpeechSynthesisUtterance('जल्दी! गेट पे गोली मार!')
        call.lang = 'hi-IN'
        call.rate = 1.18
        call.pitch = 0.92
        window.speechSynthesis.speak(call)
        break
      }
      case 'pass': {
        const pan = context.createStereoPanner()
        pan.pan.setValueAtTime(0.22, context.currentTime)
        pan.pan.linearRampToValueAtTime(1, context.currentTime + 1.3)
        pan.connect(master)
        for (const f of [272, 407]) {
          const horn = context.createOscillator(),
            envelope = context.createGain(),
            now = context.currentTime
          horn.type = 'sawtooth'
          horn.frequency.setValueAtTime(f, now)
          horn.frequency.setValueAtTime(f, now + 1.05)
          horn.frequency.exponentialRampToValueAtTime(f * 0.73, now + 1.38)
          envelope.gain.setValueAtTime(0.009, now)
          envelope.gain.exponentialRampToValueAtTime(0.12, now + 1.15)
          envelope.gain.exponentialRampToValueAtTime(0.001, now + 2.72)
          horn.connect(envelope).connect(pan)
          horn.start(now)
          horn.stop(now + 2.78)
        }
        noise(3.4, 0.25, 370, pan)
        setTimeout(() => pan.disconnect(), 3500)
        break
      }
      case 'rage':
      case 'thunder':
      case 'fuel':
      case 'slam':
        tone(105, 23, 0.74, 0.44)
        noise(0.88, 0.4, 720)
        noise(0.17, 0.36, 5100)
        if (name === 'slam') tone(620, 110, 0.51, 0.16, 'sawtooth')
        break
      case 'leap':
      case 'vault':
        noise(0.34, 0.18, 1450)
        tone(128, 52, 0.3, 0.14)
        break
      case 'cut':
        tone(84, 39, 0.35, 0.21)
        break
      case 'frost':
        noise(2.7, 0.37, 5400)
        break
      case 'arc':
        noise(1.8, 0.31, 3300)
        tone(128, 57, 1.7, 0.12, 'sawtooth')
        break
      case 'shield':
        tone(1630, 820, 0.17, 0.14)
        noise(0.16, 0.19, 4600)
        break
      case 'shatter':
      case 'glass':
        noise(0.49, 0.33, 9100)
        for (const f of [2355, 3800, 5490, 6400])
          tone(f, f * 0.62, 0.25 + Math.random() * 0.27, 0.04)
        break
      case 'shells':
      case 'kit':
        tone(420, 860, 0.16, 0.065)
        noise(0.22, 0.08, 2100)
        break
      case 'footstep':
        noise(0.145, 0.093, payload ? 1150 : 520)
        tone(103, 42, 0.12, 0.085)
        break
      case 'horn':
        tone(232, 213, 2.7, 0.12, 'sawtooth')
        tone(347, 320, 2.45, 0.085, 'sawtooth')
        noise(1.65, 0.23, 430)
        break
      case 'blackout':
        noise(0.41, 0.36, 6100)
        tone(160, 28, 0.62, 0.33)
        break
      case 'alarm':
        tone(1080, 890, 0.37, 0.17, 'square')
        break
      case 'snarl': {
        const pan = context.createStereoPanner()
        pan.pan.value = Math.max(-1, Math.min(1, payload * 0.8))
        pan.connect(master)
        noise(0.55, 0.26, 720, pan)
        for (const f of [94, 101, 142])
          tone(f + Math.random() * 23, f * 0.4, 0.52, 0.065, 'sawtooth', pan)
        setTimeout(() => pan.disconnect(), 650)
        break
      }
      case 'brake':
        noise(1, 0.35, 3400)
        tone(860, 170, 1.2, 0.09, 'sawtooth')
        tone(96, 27, 0.68, 0.42)
        break
      case 'duck':
        tone(720, 650, 0.55, 0.21, 'triangle')
        noise(0.5, 0.18, 320)
        break
      case 'charge':
        noise(1.4, 0.37, 380)
        tone(52, 170, 1.35, 0.16, 'sawtooth')
        tone(46, 72, 1.4, 0.3)
        break
      case 'stunned':
        noise(0.8, 0.31, 770)
        tone(240, 31, 0.55, 0.26)
        break
      case 'critical':
        noise(0.066, 0.28, 6100)
        tone(214, 46, 0.095, 0.22)
        noise(0.16, 0.21, 470)
        tone(1700, 540, 0.1, 0.08)
        break
      case 'relay':
        noise(0.45, 0.14, 3600)
        tone(180, 810, 0.28, 0.17, 'triangle')
        break
      case 'shot':
        tone(110 + Math.random() * 20, 29, 0.23, 0.35)
        noise(0.055, 0.24, 5100)
        noise(
          payload === 'shotgun' ? 0.32 : 0.15,
          payload === 'shotgun' ? 0.38 : 0.24,
          1800,
        )
        tone(150, 38, 0.16, 0.24, 'sawtooth')
        break
      case 'impact':
        tone(130, 55, 0.1, 0.12)
        break
      case 'empty':
        tone(1200, 700, 0.045, 0.11, 'square')
        break
      case 'reload':
        tone(620, 310, 0.12, 0.12, 'square')
        setTimeout(() => {
          if (active && !muted) tone(850, 500, 0.08, 0.1, 'square')
        }, 160)
        break
      case 'swap':
        tone(380, 180, 0.12, 0.1)
        break
      case 'kick':
        noise(0.18, 0.2, 450)
        tone(100, 38, 0.15, 0.2)
        break
      case 'hurt':
        tone(170, 45, 0.32, 0.2, 'sawtooth')
        break
      case 'clang':
        ;[730, 1120, 1690].forEach((f) => tone(f, f * 0.98, 0.8, 0.07, 'sine'))
        break
      case 'safe':
        tone(480, 720, 0.25, 0.12, 'sine')
        break
      case 'lever':
        noise(0.35, 0.14, 700)
        tone(210, 75, 0.4, 0.15, 'sawtooth')
        break
      case 'jam':
        tone(220, 80, 0.35, 0.2, 'square')
        noise(0.2, 0.14, 900)
        break
      case 'detach':
        noise(0.7, 0.18, 850)
        tone(780, 250, 1.1, 0.11, 'sawtooth')
        tone(95, 30, 0.7, 0.2)
        break
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoops()
    else startLoops()
  })
  return {
    unlock,
    play,
    toggle() {
      muted = !muted
      try {
        localStorage.setItem('dead-local-muted', String(muted))
      } catch {}
      if (muted) stopLoops()
      else {
        context
          ?.resume()
          .then(startLoops)
          .catch(() => {})
      }
      label()
      return muted
    },
  }
}
