/**
 * config.ts — global tuning. Input sensitivity and invert switches live here (sync verify-game.mjs when changing the mapping).
 */

export const INPUT_CONFIG = {
  /** Mouse/touch camera sensitivity (radians/pixel). */
  MOUSE_SENS_X: 0.0026,
  MOUSE_SENS_Y: 0.0022,
  /** Camera invert switches: default false = mouse right turns camera right, mouse up looks up (intuitive directions). */
  INVERT_X: false,
  INVERT_Y: false,
} as const;

export const QUALITY = {
  /** Degradation tier for insufficient performance: cut particles and effects instead of dropping frames. */
  PARTICLES_HIGH: 500,
  PARTICLES_LOW: 150,
  /** Auto-degrade when the frame rate stays below this for 2s. */
  DEGRADE_FPS: 45,
} as const;

export const GAME = {
  /** ความเร็วเดิน (หน่วย/วิ) */
  WALK_SPEED: 8,
  RUN_SPEED: 13,
  /** ระยะที่สามารถโต้ตอบกับแท่นบูชาได้ */
  INTERACT_RANGE: 9,
  /** เงินเริ่มต้น */
  START_MONEY: 250,
  /** ค่าสถิติดวงเริ่มต้น (0-100) */
  START_STAT: 60,
  /** แต้มบุญเริ่มต้น */
  START_MERIT: 0,
  /** จำนวนวินาทีต่อ 1 เดือน (ในเกม) — เดินทาง 12 เดือน/ปี */
  SECONDS_PER_MONTH: 22,
  /** ค่าดวงที่ลดลงต่อเดือนจากกาลเวลา (พร้อมไหว้พระนอนลดครึ่ง) */
  DECAY_PER_MONTH: 7,
  /** ช่วงเวลาระหว่างเหตุการณ์ชีวิต (วินาที) */
  EVENT_MIN_GAP: 26,
  EVENT_MAX_GAP: 46,
  /** ผลของเหตุการณ์ร้ายต่อค่าดวง */
  EVENT_HIT: 24,
  /** เงินที่ได้รับจากเหรียญโบราณ */
  COIN_MIN: 15,
  COIN_MAX: 45,
  COIN_COUNT: 26,
  /** ค่าบูชา: merit = amount/MERIT_DIV */
  MERIT_DIV: 8,
  /** แต้มบุญสูงสุดที่เก็บได้จากการบูชาครั้งเดียว */
  MAX_MERIT_PER_WORSHIP: 25,
} as const;

export const COLORS = {
  background: 0x0b0e12,
} as const;
