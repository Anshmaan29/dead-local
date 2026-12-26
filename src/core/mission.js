// The Mumbai mission stays addressable when more cities rotate through the daily slot.
export const mumbai = {
  id: 'mumbai-dadar-v1',
  seconds: 90,
  waves: [
    { count: 6, hp: 1 },
    { count: 7, hp: 2 },
  ],
  rescue: { count: 8, rounds: 3, ringSeconds: 5.5, gateSeconds: 1.2 },
}
export function score(s) {
  if (s.mission.endless) return s.kills * 50 + s.stop * 500
  if (s.phase !== 'won') return 0
  if (s.mission.route)
    return (
      1000 +
      s.kills * 50 +
      s.ammo.pistol * 500 +
      Math.floor(Math.max(0, 600 - s.elapsed) * 3)
    )
  return 1000 + s.ammo.pistol * 1000 + Math.floor(Math.max(0, s.time) * 10)
}

export const route = [
  {
    name: 'Sea Link',
    roof: true,
    goal: 'Clear the roof',
    waves: 4,
    count: 5,
    interval: 1.55,
    brief: 'Cross the harbour. Hold the trigger for a burst.',
  },
  {
    name: 'Power cut',
    goal: 'Shoot the 3 flashing fuses',
    waves: 3,
    count: 6,
    interval: 1.15,
    brief:
      'Inside the train, hit a flashing fuse between attacks to bring the lights back.',
  },
  {
    name: 'The viaduct',
    roof: true,
    goal: 'Survive the crossing',
    duration: 55,
    count: 7,
    interval: 1.16,
    brief:
      'Low beams ahead. Crouch under the barriers and hold until the train clears the bridge.',
  },
  {
    name: 'Night shift',
    goal: 'Protect the yellow vest',
    waves: 4,
    count: 7,
    interval: 1.12,
    brief:
      'An engineer is fixing the coupling. Stop the infected before they reach him.',
  },
  {
    name: 'The conductor',
    roof: true,
    goal: 'Bring down the conductor',
    count: 6,
    interval: 2,
    brief:
      'Watch for his charge. Use the brake, a kick or a burst to interrupt him.',
  },
  {
    name: 'Signal gantry',
    roof: true,
    duration: 55,
    interval: 1.28,
    count: 8,
    goal: 'Dodge the signal arms',
    brief:
      'Steel arms sweep across half the roof. Move to the side called out on screen. Ducking won’t save you.',
  },
  {
    name: 'Dead frequency',
    waves: 5,
    count: 8,
    interval: 1.18,
    goal: 'Stop the screamers',
    brief:
      'Watch for the red glow. Kill each screamer before its cry hits everyone in the coach.',
  },
  {
    name: 'Last local',
    goal: 'Clear the aisle',
    waves: 3,
    count: 8,
    interval: 0.98,
    brief:
      'Clear the aisle. Save the last passenger with the three signal rounds.',
  },
]
export const campaign = { ...mumbai, id: 'storm-line-2', route, seconds: 0 }
export const perks = [
  {
    id: 'drum',
    name: 'Extended mag',
    text: '8 more carbine rounds per magazine',
  },
  {
    id: 'med',
    name: 'Trauma kit',
    text: 'Restore 45 health and raise max HP by 15',
  },
  { id: 'spring', name: 'Rapid loader', text: 'Reload 22% faster' },
  { id: 'battery', name: 'Capacitor', text: 'Recharge the brake 28% faster' },
  {
    id: 'slug',
    name: 'Heavy shells',
    text: 'Wider shotgun blast and extra damage',
  },
]

export const nightService = {
  ...campaign,
  id: 'night-service-1',
  endless: true,
}
