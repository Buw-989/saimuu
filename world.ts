/**
 * world.ts — ประกอบโลกสยาม: ผืนดิน น้ำทะเล ท้องฟ้าเย็นวันทอง
 * วัด 6 วัด (ตาม data.ts) เส้นทางเดิน ต้นไม้ เหรียญโบราณ และอนุภาคต่างๆ
 */
import * as THREE from "three";
import { MAT, ubosot, chedi, prang, seatedBuddha, recliningBuddha, viharnForReclining, lanternPost, fence, fortuneTent, amuletStall, nagaStairs, altar } from "./architecture";
import { SITES, type SiteDef } from "./data";
import { GAME } from "./config";

export interface WorldRefs {
  altars: Map<string, THREE.Vector3>; // siteId → ตำแหน่งแท่นบูชา (จุด interact)
  tents: Map<string, THREE.Vector3>; // siteId → ตำแหน่งซุ้มหมอดู
  stallPos: THREE.Vector3; // แผงขายเครื่องราง
  spawnPos: THREE.Vector3;
  coinPositions: THREE.Vector3[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/** เส้นทางเดิน (polylines) ระหว่างวัด */
const PATHS: THREE.Vector3[][] = [
  // กรุงเทพฯ → ฉะเชิงเทรา
  [new THREE.Vector3(0, 0, 185), new THREE.Vector3(25, 0, 150), new THREE.Vector3(55, 0, 110), new THREE.Vector3(88, 0, 55)],
  // ฉะเชิงเทรา → นครพนม (อีสาน)
  [new THREE.Vector3(88, 0, 55), new THREE.Vector3(82, 0, -10), new THREE.Vector3(95, 0, -70), new THREE.Vector3(92, 0, -135)],
  // กรุงเทพฯ → พิษณุโลก
  [new THREE.Vector3(0, 0, 185), new THREE.Vector3(-12, 0, 90), new THREE.Vector3(-28, 0, 0), new THREE.Vector3(-33, 0, -55), new THREE.Vector3(-38, 0, -105)],
  // พิษณุโลก → ดอยสุเทพ
  [new THREE.Vector3(-38, 0, -105), new THREE.Vector3(-52, 0, -155), new THREE.Vector3(-65, 0, -190), new THREE.Vector3(-75, 0, -225)],
];

const LAND_W = 280;
const LAND_L = 600;

function distToSeg(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): number {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz)));
  const cx = a.x + abx * t;
  const cz = a.z + abz * t;
  return Math.hypot(p.x - cx, p.z - cz);
}

function distToPaths(p: THREE.Vector3): number {
  let d = Infinity;
  for (const path of PATHS) {
    for (let i = 0; i < path.length - 1; i++) {
      d = Math.min(d, distToSeg(p, path[i], path[i + 1]));
    }
  }
  return d;
}

/** สร้าง texture ผืนดินแบบวาดบน canvas (ทุ่งนา เส้นทาง เขา) */
function makeGroundTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 2048;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const toX = (x: number) => ((x + LAND_W / 2) / LAND_W) * W;
  const toY = (z: number) => ((z + LAND_L / 2) / LAND_L) * H;

  // พื้นหลังทุ่งหญ้า — เหนือเขียวเข้ม ใต้อ่อนเหลือง
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#4a7a3d");
  grad.addColorStop(0.45, "#5f8f42");
  grad.addColorStop(0.75, "#7da04b");
  grad.addColorStop(1, "#9aa653");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // จุดสีกระจาย (ทุ่งนา/สวน)
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const north = 1 - y / H;
    const g = Math.floor(90 + Math.random() * 70 + north * 20);
    ctx.fillStyle = `rgba(${Math.floor(g * 0.55)},${g},${Math.floor(g * 0.4)},0.18)`;
    const s = 3 + Math.random() * 14;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * (0.5 + Math.random() * 0.8), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // ลานวัด (กรวดทราย)
  for (const s of SITES) {
    ctx.fillStyle = "#c9b98a";
    ctx.beginPath();
    ctx.ellipse(toX(s.x), toY(s.z), 46, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(160,140,95,0.5)";
    ctx.beginPath();
    ctx.ellipse(toX(s.x), toY(s.z), 34, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // เส้นทางเดินดินสีอิฐ
  ctx.strokeStyle = "#b99a6b";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const path of PATHS) {
    ctx.beginPath();
    ctx.moveTo(toX(path[0].x), toY(path[0].z));
    for (let i = 1; i < path.length; i++) ctx.lineTo(toX(path[i].x), toY(path[i].z));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** texture คลื่นน้ำแบบวนซ้ำ */
function makeWaterTexture(): THREE.CanvasTexture {
  const s = 256;
  const cv = document.createElement("canvas");
  cv.width = s;
  cv.height = s;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#1a4a66";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.04 + Math.random() * 0.08})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    const y = Math.random() * s;
    ctx.moveTo(Math.random() * s, y);
    ctx.bezierCurveTo(Math.random() * s, y + 8, Math.random() * s, y - 8, Math.random() * s, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 30);
  return tex;
}

/** ป้ายชื่อสถานที่ลอยบนหัววัด */
function makeLabel(text: string, sub: string): THREE.Sprite {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 160;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "rgba(20,14,8,0.62)";
  ctx.beginPath();
  ctx.roundRect(16, 16, 480, 128, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(232,182,76,0.9)";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9b0";
  ctx.font = "bold 52px 'Sarabun', 'Segoe UI', sans-serif";
  ctx.fillText(text, 256, 76);
  ctx.fillStyle = "#d8c690";
  ctx.font = "36px 'Sarabun', sans-serif";
  ctx.fillText(sub, 256, 122);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(34, 10.6, 1);
  spr.name = `label:${text}`;
  return spr;
}

/** อนุภาคแบบ Points หนึ่งชุด (สระว่ายน้ำคงที่ ไม่จองหน่วยความจำในลูป) */
class ParticleField {
  points: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private size: Float32Array;
  private cursor = 0;
  private readonly n: number;
  private gravity: number;
  private drag: number;

  constructor(n: number, color: number, sizePx: number, opts: { gravity?: number; drag?: number; opacity?: number } = {}) {
    this.n = n;
    this.gravity = opts.gravity ?? 0;
    this.drag = opts.drag ?? 0;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    this.size = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size: sizePx,
      transparent: true,
      opacity: opts.opacity ?? 0.7,
      depthWrite: false,
      sizeAttenuation: true,
      map: makeSoftDot(),
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    // ซ่อนทุกจุดเริ่มต้น
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;
  }

  /** สปอว์นอนุภาค (ถ้าสระเต็มจะเขียนทับตัวเก่าสุด — ปลอดภัยในลูปร้อน) */
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.n;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size[i] = size;
  }

  update(dt: number): void {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -999;
        continue;
      }
      const k = 1 - this.drag * dt;
      this.vel[i * 3] *= k;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * k - this.gravity * dt;
      this.vel[i * 3 + 2] *= k;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}

let softDot: THREE.Texture | null = null;
function makeSoftDot(): THREE.Texture {
  if (softDot) return softDot;
  const s = 64;
  const cv = document.createElement("canvas");
  cv.width = s;
  cv.height = s;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  softDot = new THREE.CanvasTexture(cv);
  return softDot;
}

export class World {
  refs: WorldRefs;
  smoke!: ParticleField;
  spark!: ParticleField;
  mote!: ParticleField;
  private waterTex: THREE.CanvasTexture | null = null;
  private coins: THREE.InstancedMesh;
  private coinTaken: boolean[] = [];
  private coinSpin = 0;
  private sun: THREE.DirectionalLight;
  private t = 0;

  constructor(private scene: THREE.Scene) {
    this.refs = {
      altars: new Map(),
      tents: new Map(),
      stallPos: new THREE.Vector3(-22, 0, 168),
      spawnPos: new THREE.Vector3(-12, 0, 146),
      coinPositions: [],
      bounds: { minX: -LAND_W / 2 + 6, maxX: LAND_W / 2 - 6, minZ: -LAND_L / 2 + 6, maxZ: LAND_L / 2 - 6 },
    };

    // ── ท้องฟ้าและแสง (ยามเย็นสีทอง) ──
    scene.background = new THREE.Color(0xe8a35c);
    scene.fog = new THREE.Fog(0xe8a35c, 220, 780);
    const hemi = new THREE.HemisphereLight(0xffd9a8, 0x5a4a36, 0.75);
    scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xffc478, 2.1);
    this.sun.position.set(-180, 220, 120);
    scene.add(this.sun);

    // ── ผืนดิน ──
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(LAND_W, LAND_L, 1, 1),
      new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // ── ทะเลรอบเกาะ ──
    this.waterTex = makeWaterTexture();
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000),
      new THREE.MeshStandardMaterial({ map: this.waterTex, roughness: 0.25, metalness: 0.35, color: 0x9cc4d8 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -1.2;
    scene.add(water);

    // ── ภูเขาทางเหนือและขอบเขต ──
    const mtnSpots: [number, number, number, number][] = [
      [-95, -235, 55, 42], [-45, -250, 60, 50], [20, -245, 50, 38], [-110, -190, 40, 30],
      [-125, 0, 36, 26], [128, -60, 40, 30], [125, 130, 34, 24], [-120, 230, 40, 28],
      [60, -260, 55, 40], [115, -190, 45, 32],
    ];
    for (const [x, z, r, h] of mtnSpots) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), MAT.mountain);
      m.position.set(x, h / 2 - 1, z);
      m.rotation.y = (x * 7 + z) % 3;
      scene.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.45, h * 0.35, 7), new THREE.MeshStandardMaterial({ color: 0x8a8f82, roughness: 1, flatShading: true }));
      cap.position.set(x, h - h * 0.17 - 1, z);
      cap.rotation.y = m.rotation.y;
      scene.add(cap);
    }

    // ── วัดแต่ละแห่ง ──
    for (const site of SITES) {
      this.buildSite(site);
    }

    // ── แผงขายเครื่องราง (กรุงเทพฯ) ──
    const stall = amuletStall();
    stall.position.copy(this.refs.stallPos);
    stall.rotation.y = 0.6;
    scene.add(stall);
    const stallLabel = makeLabel("ตลาดเครื่องราง", "ซื้อของมงคลเสริมดวง");
    stallLabel.position.set(this.refs.stallPos.x, 8, this.refs.stallPos.z);
    scene.add(stallLabel);
    this.labels.push(stallLabel);

    // ── โคมไฟตามเส้นทาง ──
    for (const path of PATHS) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const segLen = a.distanceTo(b);
        const n = Math.floor(segLen / 32);
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const p = a.clone().lerp(b, t);
          const side = k % 2 === 0 ? 4 : -4;
          const dir = b.clone().sub(a).normalize();
          const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(side);
          const lp = lanternPost(3.2);
          lp.position.copy(p).add(perp);
          scene.add(lp);
        }
      }
    }

    // ── ต้นไม้ (instanced สองชิ้น: ลำต้น + พุ่ม) ──
    this.buildTrees();

    // ── เหรียญโบราณ (instanced) ──
    this.coins = this.buildCoins();
    scene.add(this.coins);

    // ── อนุภาค ──
    this.smoke = new ParticleField(360, 0x6a6a74, 1.9, { gravity: -0.12, drag: 0.1, opacity: 0.16 });
    this.spark = new ParticleField(300, 0xffd77a, 1.7, { gravity: 1.6, drag: 0.6, opacity: 0.95 });
    this.mote = new ParticleField(220, 0xffc46b, 1.1, { gravity: -0.05, drag: 0.2, opacity: 0.55 });
    scene.add(this.smoke.points, this.spark.points, this.mote.points);
  }

  // ── สร้างวัดตาม builderId ──────────────────────────────
  private buildSite(site: SiteDef): void {
    const g = new THREE.Group();
    g.position.set(site.x, 0, site.z);
    let labelH = 30;
    let altarLocal = new THREE.Vector3(0, 0, 14);

    switch (site.builder) {
      case "emerald": {
        const main = ubosot(13, 22, 6.5, 2, { wallMat: MAT.jade, roofMat: MAT.gold });
        main.position.set(0, 0, -4);
        g.add(main);
        const c = chedi(5, 22);
        c.position.set(13, 0.5, -14);
        g.add(c);
        const c2 = chedi(5, 22);
        c2.position.set(-13, 0.5, -14);
        g.add(c2);
        const p = prang(2.6, 17);
        p.position.set(0, 0.5, -24);
        g.add(p);
        labelH = 34;
        break;
      }
      case "reclining": {
        const v = viharnForReclining(26);
        v.position.set(0, 0, -4);
        g.add(v);
        const rb = recliningBuddha(22);
        rb.position.set(0, 1.2, -4);
        g.add(rb);
        const bell = chedi(2.6, 14);
        bell.position.set(-16, 0, -16);
        g.add(bell);
        break;
      }
      case "sothon": {
        const main = ubosot(12, 16, 5.5, 2, { roofMat: MAT.roofRed });
        main.position.set(0, 0, -6);
        g.add(main);
        const bud = seatedBuddha(3.2, MAT.goldBright);
        bud.position.set(0, 1.0, 3.5);
        g.add(bud);
        const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 1, 8), MAT.stone);
        pedestal.position.set(0, 0.5, 3.5);
        g.add(pedestal);
        break;
      }
      case "chinnarat": {
        const main = ubosot(14, 18, 6, 3, { roofMat: MAT.roofDark });
        main.position.set(0, 0, -6);
        g.add(main);
        const bud = seatedBuddha(3.8, MAT.gold);
        bud.position.set(0, 1.1, 6);
        g.add(bud);
        const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 1.1, 10), MAT.stoneDark);
        pedestal.position.set(0, 0.55, 6);
        g.add(pedestal);
        for (const sx of [-1, 1]) {
          const p = prang(1.8, 12);
          p.position.set(sx * 12, 0.4, -12);
          g.add(p);
        }
        break;
      }
      case "phanom": {
        // มณฑปสี่เหลี่ยม + พระธาตุขาวทอง
        g.add(boxS(MAT.white, 18, 1.2, 18, 0, 0.6, -8));
        g.add(boxS(MAT.stone, 14, 1.2, 14, 0, 1.8, -8));
        const whiteChedi = chedi(4.2, 26, MAT.white);
        whiteChedi.position.set(0, 2.4, -8);
        g.add(whiteChedi);
        // ปลอกทองคลุมยอด
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 1.6, 6.5, 8), MAT.goldBright);
        spire.position.set(0, 2.4 + 22.5, -8);
        g.add(spire);
        // ซุ้มประดิษฐานรอบ
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const px = Math.cos(a) * 11;
          const pz = -8 + Math.sin(a) * 11;
          const arch = ubosot(4, 4, 3.4, 1, { doors: false });
          arch.position.set(px, 0, pz);
          g.add(arch);
        }
        labelH = 38;
        altarLocal = new THREE.Vector3(0, 0, 8);
        break;
      }
      case "suthep": {
        // เนินดอย (แคบลง อยู่ครึ่งหลังของวัด ไม่บังลาน/กล้องด้านหน้า)
        const hill = new THREE.Mesh(new THREE.CylinderGeometry(14, 20, 9, 24), new THREE.MeshStandardMaterial({ color: 0x51683c, roughness: 1, flatShading: true }));
        hill.position.set(0, 4.5, -16);
        g.add(hill);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 2.5, 24), new THREE.MeshStandardMaterial({ color: 0x5f7a45, roughness: 1, flatShading: true }));
        top.position.set(0, 10.2, -16);
        g.add(top);
        // เจดีย์ทองบนฐานสองชั้น
        g.add(boxS(MAT.stone, 11, 1, 11, 0, 12, -16));
        g.add(boxS(MAT.stoneDark, 8.5, 1, 8.5, 0, 13, -16));
        const c = chedi(3.2, 14, MAT.goldBright);
        c.position.set(0, 13.5, -16);
        g.add(c);
        // บันไดนาคด้านหลังเนิน (ประดับ ไม่บังลานด้านหน้า/กล้อง)
        const stairs = nagaStairs(20, 10);
        stairs.position.set(0, 2.5, -33);
        g.add(stairs);
        labelH = 36;
        // แท่นอยู่หน้าเนิน ตีนนาค — เดินถึงบนพื้นราบ
        altarLocal = new THREE.Vector3(6.5, 0, 4);
        break;
      }
    }

    // รั้ว + แท่นบูชา + ซุ้มหมอดู + โคม
    const wall = fence(46);
    wall.position.y = 0;
    g.add(wall);
    const alt = altar();
    alt.position.copy(altarLocal);
    g.add(alt);
    this.refs.altars.set(site.id, new THREE.Vector3(site.x + altarLocal.x, 0, site.z + altarLocal.z));

    const tent = fortuneTent();
    const tentLocal = new THREE.Vector3(13, 0, 10);
    tent.position.copy(tentLocal);
    tent.rotation.y = -0.7;
    g.add(tent);
    this.refs.tents.set(site.id, new THREE.Vector3(site.x + tentLocal.x, 0, site.z + tentLocal.z));

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      const lp = lanternPost(3.4);
      lp.position.set(Math.cos(a) * 19, 0, Math.sin(a) * 19);
      g.add(lp);
    }

    const label = makeLabel(site.name.replace("วัด", "วัด"), site.province);
    label.position.set(0, labelH, -4);
    g.add(label);
    this.labels.push(label);

    this.scene.add(g);
  }

  private buildTrees(): void {
    const positions: THREE.Vector3[] = [];
    let guard = 0;
    while (positions.length < 240 && guard++ < 4000) {
      const x = (Math.random() - 0.5) * (LAND_W - 30);
      const z = (Math.random() - 0.5) * (LAND_L - 30);
      const p = new THREE.Vector3(x, 0, z);
      // ห่างจากวัด เส้นทาง จุดเกิด และแผงร้าน
      let ok = distToPaths(p) > 8;
      for (const s of SITES) if (Math.hypot(x - s.x, z - s.z) < 34) ok = false;
      if (Math.hypot(x - this.refs.stallPos.x, z - this.refs.stallPos.z) < 14) ok = false;
      if (Math.hypot(x - this.refs.spawnPos.x, z - this.refs.spawnPos.z) < 18) ok = false;
      // ทางเหนือหนาแน่นกว่า
      if (z < -120 && Math.random() < 0.35) ok = false;
      if (ok) positions.push(p);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.6, 5);
    const leafGeo = new THREE.IcosahedronGeometry(1.9, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, MAT.trunk, positions.length);
    const leaves = new THREE.InstancedMesh(leafGeo, MAT.leaf, positions.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    positions.forEach((p, i) => {
      const s = 0.7 + Math.random() * 0.9;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
      sc.set(s, s, s);
      m.compose(new THREE.Vector3(p.x, 1.3 * s, p.z), q, sc);
      trunks.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(p.x, (2.6 + 1.1) * s, p.z), q, sc);
      leaves.setMatrixAt(i, m);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    this.scene.add(trunks, leaves);
  }

  private buildCoins(): THREE.InstancedMesh {
    const geo = new THREE.CylinderGeometry(0.65, 0.65, 0.14, 10);
    const coins = new THREE.InstancedMesh(geo, MAT.goldBright, GAME.COIN_COUNT);
    const m = new THREE.Matrix4();
    let guard = 0;
    while (this.refs.coinPositions.length < GAME.COIN_COUNT && guard++ < 2000) {
      const x = (Math.random() - 0.5) * (LAND_W - 60);
      const z = (Math.random() - 0.5) * (LAND_L - 60);
      let ok = distToPaths(new THREE.Vector3(x, 0, z)) < 26; // วางใกล้เส้นทางพอเก็บได้
      for (const s of SITES) if (Math.hypot(x - s.x, z - s.z) < 22) ok = false;
      if (ok) {
        this.refs.coinPositions.push(new THREE.Vector3(x, 0.9, z));
        this.coinTaken.push(false);
      }
    }
    this.refs.coinPositions.forEach((p, i) => {
      m.makeTranslation(p.x, p.y, p.z);
      coins.setMatrixAt(i, m);
    });
    coins.instanceMatrix.needsUpdate = true;
    return coins;
  }

  /** อัปเดตลูกเหรียญ: เก็บ/หมุน/ลอย — คืนค่าจำนวนเหรียญที่เก็บได้ในเฟรมนี้ */
  updateCoins(dt: number, playerPos: THREE.Vector3): number {
    this.coinSpin += dt * 2.4;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3(1, 1, 1);
    let picked = 0;
    let dirty = false;
    for (let i = 0; i < this.refs.coinPositions.length; i++) {
      if (this.coinTaken[i]) continue;
      const p = this.refs.coinPositions[i];
      if (playerPos.distanceToSquared(p) < 7.3) {
        this.coinTaken[i] = true;
        this.coinRespawnAt[i] = this.t + 24;
        picked++;
        dirty = true;
        continue;
      }
      e.set(Math.PI / 2, 0, this.coinSpin + i);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x, p.y + Math.sin(this.coinSpin * 1.3 + i * 1.7) * 0.25, p.z), q, s);
      this.coins.setMatrixAt(i, m);
      dirty = true;
    }
    // เกิดใหม่หลังหมดเวลา
    for (let i = 0; i < this.refs.coinPositions.length; i++) {
      if (this.coinTaken[i] && this.t >= this.coinRespawnAt[i]) {
        this.coinTaken[i] = false;
        const p = this.refs.coinPositions[i];
        p.x = (Math.random() - 0.5) * (LAND_W - 60);
        p.z = (Math.random() - 0.5) * (LAND_L - 60);
        dirty = true;
      }
    }
    if (dirty) this.coins.instanceMatrix.needsUpdate = true;
    return picked;
  }
  private coinRespawnAt: number[] = new Array(GAME.COIN_COUNT).fill(0);
  /** ป้ายชื่อสถานที่ทั้งหมด (ปรับขนาดตามระยะกล้อง) */
  private labels: THREE.Sprite[] = [];
  private labelTmp = new THREE.Vector3();

  /** หายใจของโลก: น้ำไหล แสงแดดอ่อนๆ ควันธูป ละอองแสง */
  update(dt: number, playerPos: THREE.Vector3): void {
    this.t += dt;
    if (this.waterTex) {
      this.waterTex.offset.x += dt * 0.008;
      this.waterTex.offset.y += dt * 0.004;
    }
    // แดดหายใจเบาๆ
    this.sun.intensity = 2.1 + Math.sin(this.t * 0.1) * 0.18;
    // ควันธูปจากทุกแท่น
    for (const pos of this.refs.altars.values()) {
      if (Math.random() < dt * 5) {
        this.smoke.spawn(
          pos.x - 0.6 + (Math.random() - 0.5) * 0.3,
          pos.y + 2.0,
          pos.z + (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 0.25,
          0.55 + Math.random() * 0.4,
          (Math.random() - 0.5) * 0.25,
          3.6 + Math.random() * 1.5,
          2.2,
        );
      }
    }
    // ละอองแสงรอบตัวผู้เล่น
    if (Math.random() < dt * 14) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 16;
      this.mote.spawn(
        playerPos.x + Math.cos(a) * r,
        0.6 + Math.random() * 5,
        playerPos.z + Math.sin(a) * r,
        (Math.random() - 0.5) * 0.4,
        0.15 + Math.random() * 0.3,
        (Math.random() - 0.5) * 0.4,
        4 + Math.random() * 3,
        1,
      );
    }
    this.smoke.update(dt);
    this.spark.update(dt);
    this.mote.update(dt);
    // ปรับขนาดป้ายให้เล็กลงเมื่อใกล้ (กันการครอบตัดขอบจอ)
    for (const spr of this.labels) {
      spr.getWorldPosition(this.labelTmp);
      const d = this.labelTmp.distanceTo(playerPos);
      const w = Math.min(34, Math.max(11, d * 0.55));
      spr.scale.set(w, (w * 10.6) / 34, 1);
    }
  }

  /** ประกายทองเมื่อสักการะสำเร็จ */
  burstAt(pos: THREE.Vector3, count = 40): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 4;
      this.spark.spawn(
        pos.x,
        pos.y + 1.6,
        pos.z,
        Math.cos(a) * sp,
        3 + Math.random() * 4,
        Math.sin(a) * sp,
        1.1 + Math.random() * 0.7,
        1,
      );
    }
  }
}

/** helper: box ที่ตำแหน่ง y คือ "กล่อง" (ใช้ภายในไฟล์นี้) */
function boxS(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
