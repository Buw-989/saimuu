/**
 * boot.ts — เส้นทางสายมู รัชกาลที่ ๕
 * เกมเดินทางสักการะสิ่งศักดิ์สิทธิ์ทั่วสยามยุครัชกาลที่ ๕
 * ระบบ: ดวง 3 ด้าน เหตุการณ์ชีวิต เครื่องราง การสักการะ ดูดวง เงิน/บุญ และกระดานอันดับออนไลน์
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GameLoop } from "./engine";
import { GameStateMachine } from "./state";
import { Input } from "./input";
import { AudioSystem } from "./audio";
import { World } from "./world";
import { Player } from "./player";
import { NpcSystem } from "./npc";
import { Hud, type Stats } from "./hud";
import { SITES, CHARMS, LIFE_EVENTS, STAT_INFO, thaiNum, type LifeEventDef, type SiteDef, type StatKey } from "./data";
import { GAME } from "./config";
import { leaderboardApi } from "./backend";
import { storage, highScore } from "./storage";

declare global {
  interface Window {
    __gameProbe?: () => { x: number; y: number; z: number };
    __GAME_READY__?: boolean;
    /** hook สำหรับการทดสอบอัตโนมัติ (ไม่มีผลต่อการเล่นปกติ) */
    __muDebug?: {
      tp: (x: number, z: number) => void;
      hideLabel: (substr: string) => number;
      state: () => {
        money: number;
        merit: number;
        months: number;
        stats: Stats;
        owned: string[];
        equipped: string;
        screen: string;
        frames: number;
        held: string[];
        labels: { n: string; x: number; y: number; z: number }[];
      };
    };
  }
}

interface ActiveEvent {
  def: LifeEventDef;
  resolved: boolean;
}

let session: { dispose: () => void } | null = null;

export function startGame(canvas: HTMLCanvasElement): void {
  stopGame();

  // ── renderer / scene / camera ──
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1200);
  // environment map สำหรับโลหะ (ทองคำ) — ไม่มีมันทองจะดำ
  {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
  }

  // ── systems ──
  const input = new Input(canvas);
  const audio = new AudioSystem();
  const world = new World(scene);
  const player = new Player();
  scene.add(player.group);
  const npcs = new NpcSystem(scene);
  const overlay = document.getElementById("ui-overlay") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "ui-overlay" }));
  const hud = new Hud(overlay);
  hud.setMuteLabel(audio.muted);
  const fsm = new GameStateMachine();

  // ── run state ──
  const S = {
    name: "นักเดินทางนิรนาม",
    stats: { love: GAME.START_STAT, work: GAME.START_STAT, money: GAME.START_STAT } as Stats,
    money: GAME.START_MONEY as number,
    merit: GAME.START_MERIT,
    months: 0, // เดือนที่ผ่านไป (ทศนิยม)
    owned: new Set<string>(),
    equipped: "",
    worshipped: new Set<string>(), // สักการะครั้งแรกแล้วในทริปนี้ (siteId) — บล็อกบัฟ
    fortuned: new Set<string>(), // ดูดวงแล้วในแต่ละทริป
    events: [] as ActiveEvent[],
    eventGap: 20, // นับถอยหลังถึงเหตุการณ์ร้ายครั้งต่อไป
    prompt: "",
    titleAngle: 0,
  };

  // ── helpers ──
  const charmById = (id: string) => CHARMS.find((c) => c.id === id);

  function charmBoost(stat: StatKey): number {
    let b = 0;
    for (const id of S.owned) {
      const c = charmById(id)!;
      if (c.stat === null) b += c.boost;
      else if (c.stat === stat) b += c.boost * (S.equipped === id ? 2 : 1);
    }
    return b;
  }

  function weakest(): StatKey {
    let k: StatKey = "love";
    for (const key of ["work", "money"] as StatKey[]) if (S.stats[key] < S.stats[k]) k = key;
    return k;
  }

  function weakestHint(): string {
    const k = weakest();
    const site = SITES.find((s) => s.cures === k);
    const charm = CHARMS.find((c) => c.stat === k);
    return `💡 หมอดูกระซิบ: ${STAT_INFO[k].label}ของท่านเตือนแล้ว! ${site?.hint ?? ""}${charm ? ` · เหมาะสวม${charm.name}` : ""}`;
  }

  function addMerit(n: number, silent = false): void {
    const mult = S.worshipped.has("emerald") ? 1.2 : 1; // บารมีพระแก้ว
    S.merit += n * mult;
    if (!silent && n >= 1) hud.toast(`✨ ได้บุญ +${Math.round(n * mult)}`);
  }

  function addMoney(n: number): void {
    S.money = Math.max(0, S.money + n);
  }

  function hitStat(stat: StatKey, amount: number): void {
    S.stats[stat] = Math.max(0, S.stats[stat] - amount);
  }

  // ── life events ──
  function fireEvent(): void {
    // 10% เป็นเหตุดี
    if (Math.random() < 0.12) {
      const good = LIFE_EVENTS.find((e) => e.id === "goodluck")!;
      S.events.push({ def: good, resolved: true });
      const gain = S.worshipped.has("suthep") ? 90 : 60;
      addMoney(gain);
      S.stats.money = Math.min(100, S.stats.money + 12);
      hud.banner(good.title, `${good.desc} (+${gain} บาท)`, "good");
      audio.sfx("coin");
      setTimeout(() => (S.events = S.events.filter((e) => e.def !== good)), 4000);
      return;
    }
    const pool = LIFE_EVENTS.filter((e) => e.id !== "goodluck" && !S.events.some((a) => a.def.id === e.id));
    if (!pool.length) return;
    const def = pool[Math.floor(Math.random() * pool.length)];
    let dmg = GAME.EVENT_HIT;
    // เครื่องรางป้องกัน
    for (const id of S.owned) {
      const c = charmById(id)!;
      if (c.stat === def.stat && S.equipped === id) dmg *= 0.4;
      else if (c.stat === null) dmg *= 0.75;
    }
    hitStat(def.stat, dmg);
    S.events.push({ def, resolved: false });
    hud.banner(def.title, def.desc, "bad");
    audio.sfx("bad");
    const site = SITES.find((s) => s.cures === def.stat);
    setTimeout(() => hud.toast(`💡 แก้เคราะห์: ไหว้${site?.name ?? ""} (${site?.province ?? ""})`), 3800);
  }

  function tryResolveEvents(site: SiteDef): void {
    if (!site.cures) return;
    for (const ev of S.events) {
      if (ev.resolved || ev.def.stat !== site.cures) continue;
      ev.resolved = true;
      S.stats[site.cures] = Math.min(100, S.stats[site.cures] + GAME.EVENT_HIT + 8);
      addMerit(50);
      hud.banner("เคราะห์ดีแล้ว!", ev.def.resolved, "good");
      audio.sfx("win");
      world.burstAt(player.position, 60);
    }
    S.events = S.events.filter((e) => !e.resolved);
  }

  // ── worship / fortune ──
  function doWorship(site: SiteDef, amount: number): void {
    if (S.money < amount) {
      hud.toast("💸 เงินไม่พอ! เก็บเหรียญโบราณตามทางเถอะ");
      audio.sfx("hit");
      return;
    }
    addMoney(-amount);
    const first = !S.worshipped.has(site.id);
    let gain = Math.min(GAME.MAX_MERIT_PER_WORSHIP, amount / GAME.MERIT_DIV);
    if (first) {
      gain *= 2;
      S.worshipped.add(site.id);
    }
    addMerit(gain);
    // เสริมดวงตามสายของวัด
    if (site.cures) S.stats[site.cures] = Math.min(100, S.stats[site.cures] + 8 + charmBoost(site.cures) * 0.3);
    else {
      S.stats.love = Math.min(100, S.stats.love + 3);
      S.stats.work = Math.min(100, S.stats.work + 3);
      S.stats.money = Math.min(100, S.stats.money + 3);
    }
    tryResolveEvents(site);
    const alt = world.refs.altars.get(site.id)!;
    world.burstAt(alt, 50);
    audio.sfx("bell");
    setTimeout(() => audio.sfx("bless"), 250);
    if (first) hud.toast(`🙏 สักการะ${site.name}ครั้งแรก บุญพิเศษ!`);
    hud.closeModal();
  }

  function doFortune(site: SiteDef): void {
    if (S.money < 10) return;
    addMoney(-10);
    const first = !S.fortuned.has(site.id);
    if (first) {
      S.fortuned.add(site.id);
      addMerit(15);
    }
    const text = site.fortunes[Math.floor(Math.random() * site.fortunes.length)];
    audio.sfx("chant");
    hud.closeModal();
    hud.showFortune(site, text, weakestHint());
  }

  // ── game over / retire ──
  function endRun(collapsed: boolean): void {
    if (fsm.is("gameover")) return;
    fsm.transition("gameover");
    audio.stopMusic();
    audio.sfx(collapsed ? "lose" : "win");
    document.exitPointerLock?.();
    const charmName = S.equipped ? charmById(S.equipped)?.name ?? "—" : "ไม่มี";
    const entry = {
      merit: Math.round(S.merit),
      months: Math.floor(S.months),
      sites: S.worshipped.size,
      charm: S.equipped,
    };
    void leaderboardApi.top().then((board) => {
      hud.showGameOver(
        { collapsed, ...entry, charmName, playerName: S.name },
        board,
        async (name: string) => {
          const rank = await leaderboardApi.submit({ name, ...entry });
          if (rank !== null) {
            const fresh = await leaderboardApi.top();
            const bd = overlay.querySelector("#mu-board");
            if (bd) bd.innerHTML = hud.boardTable(fresh, name);
          }
          return rank;
        },
        resetRun,
      );
    });
  }

  function checkCollapse(): void {
    for (const k of ["love", "work", "money"] as StatKey[]) {
      if (S.stats[k] <= 0) {
        endRun(true);
        return;
      }
    }
  }

  // ── run lifecycle ──
  function resetRun(): void {
    if (fsm.is("title")) return;
    fsm.transition("playing");
    S.stats = { love: GAME.START_STAT, work: GAME.START_STAT, money: GAME.START_STAT };
    S.money = GAME.START_MONEY;
    S.merit = GAME.START_MERIT;
    S.months = 0;
    S.owned.clear();
    S.equipped = "";
    S.worshipped.clear();
    S.fortuned.clear();
    S.events = [];
    S.eventGap = 22;
    player.reset(world.refs.spawnPos);
    hud.setCharms(S.owned, S.equipped);
    hud.closeModal();
    audio.startMusic();
    hud.toast(`🐘 ${S.name} เริ่มเดินทาง — สาธุ!`);
  }

  function startJourney(name: string): void {
    S.name = name;
    hud.closeScreens();
    if (!fsm.is("playing")) fsm.transition("playing");
    resetRun();
  }

  function showTitle(): void {
    void leaderboardApi.top().then((board) => hud.showTitle(board, startJourney));
  }
  showTitle();

  hud.onMuteClick(() => {
    const m = audio.toggleMute();
    hud.setMuteLabel(m);
  });

  // ── interaction scan ──
  function nearestInteract(): { kind: "site" | "stall"; site?: SiteDef; dist: number } | null {
    const p = player.position;
    let best: { kind: "site" | "stall"; site?: SiteDef; dist: number } | null = null;
    for (const site of SITES) {
      const alt = world.refs.altars.get(site.id)!;
      const d = Math.hypot(p.x - alt.x, p.z - alt.z);
      if (d < GAME.INTERACT_RANGE && (!best || d < best.dist)) best = { kind: "site", site, dist: d };
    }
    const sd = Math.hypot(p.x - world.refs.stallPos.x, p.z - world.refs.stallPos.z);
    if (sd < 8 && (!best || sd < best.dist)) best = { kind: "stall", dist: sd };
    return best;
  }

  function openInteraction(target: { kind: "site" | "stall"; site?: SiteDef }): void {
    if (target.kind === "site" && target.site) {
      const site = target.site;
      audio.sfx("ui");
      hud.openSiteMenu(
        site,
        S.worshipped.has(site.id),
        S.fortuned.has(site.id),
        S.money,
        (amount) => doWorship(site, amount),
        () => doFortune(site),
      );
    } else {
      audio.sfx("ui");
      hud.openStall(
        S.owned,
        S.equipped,
        S.money,
        (id) => {
          const c = charmById(id)!;
          if (S.money < c.price) return;
          addMoney(-c.price);
          S.owned.add(id);
          S.equipped = id;
          audio.sfx("coin");
          hud.toast(`🎐 ได้${c.name}มาคุ้มครอง!`);
          hud.closeModal();
        },
        (id) => {
          S.equipped = id;
          audio.sfx("ui");
          hud.closeModal();
        },
      );
    }
  }

  // ── fixed-step update ──
  const update = (dt: number) => {
    const st = fsm.state;

    // ปุ่มทั่วไป (ทุก state)
    if (input.actions.has("KeyM")) {
      const m = audio.toggleMute();
      hud.setMuteLabel(m);
    }

    // Esc ปิดเมนูโมดัล
    if (input.actions.has("Escape") && hud.modalOpen) {
      hud.closeModal();
      input.actions.clear();
      return;
    }

    if (st === "title") {
      S.titleAngle += dt * 0.06;
      if (input.actions.has("Space") || input.actions.has("Enter")) {
        const nameInput = overlay.querySelector("#mu-name") as HTMLInputElement | null;
        startJourney(nameInput?.value.trim() || "นักเดินทางนิรนาม");
      }
    }

    if (st === "playing" && !hud.modalOpen && !hud.screenOpen) {
      player.update(dt, input, world.refs.bounds);

      // เหรียญ
      const picked = world.updateCoins(dt, player.position);
      if (picked > 0) {
        for (let i = 0; i < picked; i++) addMoney(GAME.COIN_MIN + Math.random() * (GAME.COIN_MAX - GAME.COIN_MIN));
        audio.sfx("coin");
        hud.toast(`🪙 เหรียญโบราณ +${thaiNum(picked)} ชิ้น`);
      }

      // เวลาเดิน → เดือนผ่าน, ดวงเสื่อม
      const prevMonth = Math.floor(S.months);
      S.months += dt / GAME.SECONDS_PER_MONTH;
      if (Math.floor(S.months) > prevMonth) {
        const decay = (S.worshipped.has("pho") ? 0.5 : 1) * GAME.DECAY_PER_MONTH; // พระนอน = อายุยืน
        hitStat("love", decay);
        hitStat("work", decay);
        hitStat("money", decay);
        hud.toast("🌙 ผ่านไปอีกเดือน กาลเวลาเปลืองดวง…");
      }

      // เหตุการณ์ชีวิต
      S.eventGap -= dt;
      if (S.eventGap <= 0) {
        fireEvent();
        S.eventGap = GAME.EVENT_MIN_GAP + Math.random() * (GAME.EVENT_MAX_GAP - GAME.EVENT_MIN_GAP);
      }

      // โต้ตอบ
      const target = nearestInteract();
      S.prompt = target
        ? target.kind === "site"
          ? `<b>E</b> — สักการะ${target.site!.name}`
          : "<b>E</b> — ซื้อเครื่องราง"
        : "";
      if (target && input.actions.has("KeyE")) openInteraction(target);

      // สลับเครื่องราง 1-4
      ["Digit1", "Digit2", "Digit3", "Digit4"].forEach((code, i) => {
        if (input.actions.has(code)) {
          const c = CHARMS[i];
          if (c && S.owned.has(c.id)) {
            S.equipped = c.id;
            audio.sfx("ui");
            hud.toast(`🎐 สวมใส่${c.name}`);
          }
        }
      });

      // พัก
      if (input.actions.has("Escape")) {
        fsm.transition("paused");
        document.exitPointerLock?.();
        audio.sfx("ui");
        hud.showPause(
          () => {
            if (fsm.is("paused")) fsm.transition("playing");
          },
          () => {
            if (fsm.is("paused")) fsm.transition("playing");
            endRun(false);
          },
          () => resetRun(),
        );
      }

      checkCollapse();
    }

    input.consumeLook?.();
    world.update(dt, player.position);
    npcs.update(dt);

    // เคลียร์ one-frame actions ที่ไม่มีใครกิน
    input.actions.clear();
  };

  // ── render ──
  let frames = 0;
  const render = () => {
    frames++;
    const st = fsm.state;
    if (st === "title" || st === "gameover") {
      // กล้องวนรอบวัดพระแก้วช้าๆ
      const cx = 0;
      const cz = 175;
      camera.position.set(cx + Math.sin(S.titleAngle) * 55, 26 + Math.sin(S.titleAngle * 0.7) * 6, cz + Math.cos(S.titleAngle) * 55);
      camera.lookAt(cx, 8, cz + 8);
    } else {
      player.applyCamera(camera);
    }
    renderer.render(scene, camera);
    hud.updateStats(S.stats, S.money, S.merit, S.months);
    hud.setCharms(S.owned, S.equipped);
    hud.showPrompt(S.prompt);
    hud.drawMinimap(player.position.x, player.position.z, player.heading);
    window.__GAME_READY__ = true;
  };

  const loop = new GameLoop({ update, render });
  loop.start();

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  window.addEventListener("resize", onResize);

  window.__gameProbe = () => ({ x: player.position.x, y: player.position.y, z: player.position.z });
  window.__muDebug = {
    tp: (x, z) => player.group.position.set(x, 0, z),
    hideLabel: (substr) => {
      let n = 0;
      scene.traverse((o) => {
        if (o.name.startsWith("label:") && o.name.includes(substr)) {
          o.visible = false;
          n++;
        }
      });
      return n;
    },
    state: () => ({
      money: S.money,
      merit: S.merit,
      months: S.months,
      stats: { ...S.stats },
      owned: [...S.owned],
      equipped: S.equipped,
      screen: fsm.state,
      frames,
      held: [...inputDebugHeld()],
      labels: (() => {
        const out: { n: string; x: number; y: number; z: number }[] = [];
        const v = new THREE.Vector3();
        scene.traverse((o) => {
          if (o.name.startsWith("label:")) {
            o.getWorldPosition(v);
            out.push({ n: o.name, x: Math.round(v.x), y: Math.round(v.y), z: Math.round(v.z) });
          }
        });
        return out;
      })(),
    }),
  };
  const inputDebugHeld = () => input["held" as keyof typeof input] as unknown as string[];

  session = {
    dispose: () => {
      loop.stop();
      window.removeEventListener("resize", onResize);
      input.dispose();
      audio.dispose();
      npcs.dispose();
      hud.dispose();
      renderer.dispose();
      delete window.__gameProbe;
      delete window.__muDebug;
      window.__GAME_READY__ = false;
    },
  };
}

export function stopGame(): void {
  session?.dispose();
  session = null;
}
