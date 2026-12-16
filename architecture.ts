/**
 * architecture.ts — สถาปัตยกรรมไทยแบบพาราเมทริก สร้างจากพารามิเตอร์ล้วน
 * (หลังคาทรงจั่วซ้อนชั้น เจดีย์ลาด พระปรางค์ พระพุทธรูปปางมารวิชัย พระนอน)
 * ใช้วัสดุร่วมกันทั้งโมดูลเพื่อลดการสร้าง material
 */
import * as THREE from "three";

// ── วัสดุร่วม (สร้างครั้งเดียว) ──────────────────────────────
export const MAT = {
  gold: new THREE.MeshStandardMaterial({ color: 0xd8ab3a, metalness: 0.85, roughness: 0.32 }),
  goldBright: new THREE.MeshStandardMaterial({
    color: 0xf0c24e,
    metalness: 0.9,
    roughness: 0.22,
    emissive: 0x664411,
    emissiveIntensity: 0.55,
  }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9 }),
  roofRed: new THREE.MeshStandardMaterial({ color: 0x9c3a2e, roughness: 0.75 }),
  roofDark: new THREE.MeshStandardMaterial({ color: 0x54343a, roughness: 0.8 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6e4a2f, roughness: 0.85 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 }),
  jade: new THREE.MeshStandardMaterial({
    color: 0x1f8a66,
    roughness: 0.35,
    metalness: 0.2,
    emissive: 0x0a3a2a,
    emissiveIntensity: 0.4,
  }),
  stone: new THREE.MeshStandardMaterial({ color: 0xa89f8d, roughness: 0.95 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x7d766a, roughness: 0.95 }),
  clothOrange: new THREE.MeshStandardMaterial({ color: 0xd97a1e, roughness: 0.9 }),
  lanternGlow: new THREE.MeshStandardMaterial({
    color: 0xffc46b,
    emissive: 0xff9a2e,
    emissiveIntensity: 1.6,
    roughness: 0.5,
  }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3d7a3a, roughness: 0.95, flatShading: true }),
  leafDark: new THREE.MeshStandardMaterial({ color: 0x2c5c33, roughness: 0.95, flatShading: true }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.95, flatShading: true }),
  mountain: new THREE.MeshStandardMaterial({ color: 0x6d7261, roughness: 1, flatShading: true }),
};

/** แยก box ไม่ต้องสร้าง geometry ใหม่ทุกชิ้น — ใช้ unit box ร่วมกัน */
const unitBox = new THREE.BoxGeometry(1, 1, 1);
function box(mat: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(unitBox, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}

/** หลังคาทรงปีกกาแบบไทย: พีระมิด 4 หน้าซ้อนชั้น (ตีนเปรียวจำลองด้วยความกว้างชั้นล่างยื่น) */
export function tieredRoof(w: number, d: number, tiers: number, mat: THREE.Material = MAT.roofRed): THREE.Group {
  const g = new THREE.Group();
  let y = 0;
  let tw = w;
  let td = d;
  for (let i = 0; i < tiers; i++) {
    const h = 1.1 - i * 0.15;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 1, 1, 4, 1), mat);
    // สเกลพีระมิด 4 หน้า: หมุน 45 องศาให้เหลี่ยมมุมหันไปทางแกน
    cone.rotation.y = Math.PI / 4;
    cone.scale.set((tw * Math.SQRT2) / 2, h, (td * Math.SQRT2) / 2);
    cone.position.y = y + h / 2;
    g.add(cone);
    // ชายคาบางๆ ยื่นออก (แผ่นบางใต้ชั้นบน)
    const eave = box(mat, tw * 0.92, 0.12, td * 0.92, 0, y + 0.05, 0);
    g.add(eave);
    y += h * 0.92;
    tw *= 0.72;
    td *= 0.72;
  }
  // ยอดจั่วทอง
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.35, 1.4, 6), MAT.goldBright);
  spire.position.y = y + 0.6;
  g.add(spire);
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), MAT.goldBright);
  bud.position.y = y + 1.35;
  g.add(bud);
  return g;
}

/** พระอุโบสถ/วิหาร: ฐาน ผนัง หลังคาซ้อนชั้น ประตูแกะสลัก */
export function ubosot(
  w: number,
  d: number,
  wallH: number,
  tiers = 2,
  opts: { roofMat?: THREE.Material; wallMat?: THREE.Material; doors?: boolean } = {},
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = opts.wallMat ?? MAT.white;
  // แท่นฐานสองชั้น
  g.add(box(MAT.stone, w + 4, 0.9, d + 4, 0, 0.45, 0));
  g.add(box(MAT.stoneDark, w + 2.4, 0.5, d + 2.4, 0, 1.05, 0));
  const baseY = 1.3;
  // ผนัง
  g.add(box(wallMat, w, wallH, d, 0, baseY + wallH / 2, 0));
  // เสาหน้าบัน
  const cols = Math.max(4, Math.round(w / 2.2));
  for (let i = 0; i < cols; i++) {
    const x = -w / 2 + 0.8 + (i * (w - 1.6)) / (cols - 1);
    g.add(box(MAT.gold, 0.28, wallH * 0.95, 0.28, x, baseY + (wallH * 0.95) / 2, d / 2 + 0.25));
  }
  // ประตู (ด้านหน้า +z)
  if (opts.doors !== false) {
    g.add(box(MAT.woodDark, w * 0.28, wallH * 0.62, 0.18, 0, baseY + wallH * 0.33, d / 2 + 0.06));
    g.add(box(MAT.gold, w * 0.3, 0.18, 0.2, 0, baseY + wallH * 0.66, d / 2 + 0.07));
  }
  // หน้าต่างด้านข้าง
  g.add(box(MAT.woodDark, 0.16, wallH * 0.4, d * 0.3, w / 2 + 0.03, baseY + wallH * 0.45, 0));
  g.add(box(MAT.woodDark, 0.16, wallH * 0.4, d * 0.3, -w / 2 - 0.03, baseY + wallH * 0.45, 0));
  // หลังคา
  const roof = tieredRoof(w + 3, d + 3, tiers, opts.roofMat ?? MAT.roofRed);
  roof.position.y = baseY + wallH;
  g.add(roof);
  return g;
}

/** เจดีย์ทรงระฆัง (ลาด) — หมุนรอบแกน y */
export function chedi(r: number, h: number, bodyMat: THREE.Material = MAT.gold): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  pts.push(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(r * 1.25, 0));
  pts.push(new THREE.Vector2(r * 1.2, h * 0.1));
  pts.push(new THREE.Vector2(r * 0.85, h * 0.16));
  pts.push(new THREE.Vector2(r * 1.02, h * 0.38));
  pts.push(new THREE.Vector2(r * 0.72, h * 0.62));
  pts.push(new THREE.Vector2(r * 0.4, h * 0.7));
  pts.push(new THREE.Vector2(r * 0.36, h * 0.78));
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), bodyMat);
  g.add(lathe);
  // เพชรพลอยยอดฉัตร
  const rings = h * 0.2;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, r * 0.3, rings, 8), MAT.goldBright);
  spire.position.y = h * 0.78 + rings / 2;
  g.add(spire);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, r * 0.12, rings, 8), MAT.goldBright);
  tip.position.y = h * 0.78 + rings + rings / 2.6;
  g.add(tip);
  return g;
}

/** พระปรางค์แบบเขมรไทย โค้งซ้อนชั้น */
export function prang(r: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const rad = r * (1.12 - 0.78 * Math.pow(t, 0.7)) * (1 + 0.14 * Math.sin(t * Math.PI * 6));
    pts.push(new THREE.Vector2(Math.max(0.02, rad), t * h * 0.86));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), MAT.gold);
  g.add(body);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, r * 0.16, h * 0.14, 8), MAT.goldBright);
  tip.position.y = h * 0.86 + h * 0.07;
  g.add(tip);
  return g;
}

/** พระพุทธรูปปางมารวิชัย (ประทับนั่ง) — หันหน้าไปทาง +z */
export function seatedBuddha(scale = 1, mat: THREE.Material = MAT.gold): THREE.Group {
  const g = new THREE.Group();
  // ฐานบัลลังก์
  g.add(box(MAT.stoneDark, 1.7 * scale, 0.3 * scale, 1.2 * scale, 0, 0.15 * scale, 0));
  // องค์พระ (ทรงระฆัง) — lathe
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(0.72 * scale, 0),
    new THREE.Vector2(0.85 * scale, 0.18 * scale),
    new THREE.Vector2(0.78 * scale, 0.75 * scale),
    new THREE.Vector2(0.55 * scale, 1.15 * scale),
    new THREE.Vector2(0.3 * scale, 1.32 * scale),
    new THREE.Vector2(0.22 * scale, 1.42 * scale),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), mat);
  body.position.y = 0.3 * scale;
  g.add(body);
  // พระเศียร + อุณาโลม
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 14, 12), mat);
  head.position.y = 1.82 * scale;
  g.add(head);
  const ushnisha = new THREE.Mesh(new THREE.ConeGeometry(0.1 * scale, 0.22 * scale, 10), mat);
  ushnisha.position.y = 2.05 * scale;
  g.add(ushnisha);
  // พระกรรณ์ยาว
  g.add(box(mat, 0.05 * scale, 0.3 * scale, 0.08 * scale, 0.26 * scale, 1.72 * scale, 0));
  g.add(box(mat, 0.05 * scale, 0.3 * scale, 0.08 * scale, -0.26 * scale, 1.72 * scale, 0));
  return g;
}

/** พระพุทธไสยาสน์ (พระนอน) — วางยาวไปทางแกน x หันพระบาทไปทาง +x */
export function recliningBuddha(len: number): THREE.Group {
  const g = new THREE.Group();
  const s = len / 14;
  // พระนาภีองค์พระ
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.15 * s, len * 0.72, 6, 12), MAT.gold);
  body.rotation.z = Math.PI / 2;
  body.position.set(-len * 0.06, 1.5 * s, 0);
  g.add(body);
  // พระเศียร + พระหัตถ์ค้ำ
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.05 * s, 14, 12), MAT.gold);
  head.position.set(-len * 0.44, 2.1 * s, 0);
  g.add(head);
  const ushnisha = new THREE.Mesh(new THREE.ConeGeometry(0.38 * s, 0.8 * s, 10), MAT.goldBright);
  ushnisha.position.set(-len * 0.44, 3.0 * s, 0);
  g.add(ushnisha);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * s, 0.42 * s, 2.4 * s, 8), MAT.gold);
  arm.position.set(-len * 0.5, 1.3 * s, 0.9 * s);
  arm.rotation.x = 0.15;
  g.add(arm);
  // พระบาทประดับลวดลาย (ทองสว่าง)
  const foot = box(MAT.goldBright, 1.9 * s, 2.3 * s, 1.15 * s, len * 0.47, 1.7 * s, 0);
  g.add(foot);
  // ปลายพระเกศา
  g.add(box(MAT.gold, 0.5 * s, 0.18 * s, 0.18 * s, -len * 0.44, 1.15 * s, -0.5 * s));
  return g;
}

/** วิหารคลุมพระนอน — เสาสองแถว + หลังคาซ้อนสามชั้น */
export function viharnForReclining(len: number): THREE.Group {
  const g = new THREE.Group();
  const s = len / 14;
  const w = 6 * s;
  g.add(box(MAT.stone, len + 4 * s, 0.7, w + 3, 0, 0.35, 0));
  const n = 6;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i * len) / (n - 1);
    for (const zz of [-w / 2, w / 2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.42 * s, 5.4 * s, 8), MAT.white);
      col.position.set(x, 2.7 * s + 0.7, zz);
      g.add(col);
    }
  }
  const roof = tieredRoof(len + 4 * s, w + 4.5, 3, MAT.roofDark);
  roof.position.y = 5.4 * s + 0.7;
  g.add(roof);
  return g;
}

/** เสาโคมไฟวัด — ไฟเรืองแสง (emissive) */
export function lanternPost(h = 3.4): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, h, 6), MAT.woodDark);
  pole.position.y = h / 2;
  g.add(pole);
  const cage = box(MAT.woodDark, 0.5, 0.1, 0.5, 0, h - 0.35, 0);
  g.add(cage);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 4), MAT.roofRed);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = h + 0.05;
  g.add(roof);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), MAT.lanternGlow);
  glow.position.y = h - 0.35;
  g.add(glow);
  return g;
}

/** กำแพงแก้วรอบวัด (ทึบบาง มีช่องประตูหันหน้าไปทาง +z) */
export function fence(size: number, gapFront = true): THREE.Group {
  const g = new THREE.Group();
  const half = size / 2;
  const h = 1.1;
  const segs = 10;
  const run = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const wall = box(MAT.white, len, h, 0.24, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    wall.rotation.y = -Math.abs(dz) > Math.abs(dx) ? Math.PI / 2 : 0;
    g.add(wall);
    const n = Math.round(len / 2.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const post = box(MAT.stoneDark, 0.34, h + 0.5, 0.34, x0 + dx * t, (h + 0.5) / 2, z0 + dz * t);
      g.add(post);
    }
  };
  // สร้างขอบทั้งสี่ โดยเว้นช่องประตูด้านหน้า
  const gap = 7;
  if (gapFront) {
    run(-half, half, -gap, half);
    run(gap, half, half, half);
  } else {
    run(-half, half, half, half);
  }
  run(-half, -half, half, -half);
  run(-half, -half, -half, half);
  run(half, -half, half, half);
  return g;
}

/** ซุ้มหมอดู — เพิงลายทางแดงขาว + โต๊ะ + ป้าย */
export function fortuneTent(): THREE.Group {
  const g = new THREE.Group();
  // เสาสี่มุม
  for (const [x, z] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]) {
    g.add(box(MAT.wood, 0.14, 2.6, 0.14, x, 1.3, z));
  }
  // หลังคาลายทาง (แถบสลับสี)
  const stripes = 6;
  for (let i = 0; i < stripes; i++) {
    const m = new THREE.Mesh(
      unitBox,
      i % 2 === 0 ? MAT.roofRed : MAT.white,
    );
    m.scale.set(3.6, 0.1, 3.0 / stripes);
    m.position.set(0, 2.65, -1.5 + (i + 0.5) * (3.0 / stripes));
    g.add(m);
  }
  // ผ้าม่านหลัง
  g.add(box(MAT.roofRed, 3.4, 2.2, 0.08, 0, 1.35, -1.35));
  // โต๊ะหมอดู
  g.add(box(MAT.woodDark, 2.2, 0.12, 0.9, 0, 0.85, -0.6));
  g.add(box(MAT.woodDark, 0.12, 0.8, 0.8, -0.95, 0.42, -0.6));
  g.add(box(MAT.woodDark, 0.12, 0.8, 0.8, 0.95, 0.42, -0.6));
  // ลูกแก้วทำนาย + ตำรา
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), MAT.jade);
  orb.position.set(-0.6, 1.05, -0.6);
  g.add(orb);
  g.add(box(MAT.clothOrange, 0.5, 0.08, 0.35, 0.5, 0.95, -0.6));
  return g;
}

/** แผงขายเครื่องราง — ร้านขายพระเครื่อง/หยก */
export function amuletStall(): THREE.Group {
  const g = new THREE.Group();
  // แผงไม้
  g.add(box(MAT.wood, 4.2, 0.18, 1.6, 0, 1.0, 0));
  g.add(box(MAT.woodDark, 0.16, 1.0, 1.5, -1.9, 0.5, 0));
  g.add(box(MAT.woodDark, 0.16, 1.0, 1.5, 1.9, 0.5, 0));
  // ชั้นวางสองชั้น
  g.add(box(MAT.wood, 3.8, 0.12, 0.7, 0, 1.7, -0.3));
  // เสาหลังคา
  for (const [x, z] of [[-2, -0.7], [2, -0.7], [-2, 0.7], [2, 0.7]]) {
    g.add(box(MAT.wood, 0.12, 2.9, 0.12, x, 1.45, z));
  }
  // หลังคาเพิงเอนทางหน้า
  const roofTop = box(MAT.roofDark, 4.8, 0.12, 2.4, 0, 3.0, 0);
  roofTop.rotation.x = 0.12;
  g.add(roofTop);
  // เครื่องรางจิ๋วเรืองแสงบนชั้น
  const items = 8;
  for (let i = 0; i < items; i++) {
    const amu = box(MAT.goldBright, 0.22, 0.3, 0.06, -1.6 + (i * 3.2) / (items - 1), 1.92, -0.3);
    g.add(amu);
  }
  for (let i = 0; i < 5; i++) {
    const amu = box(MAT.jade, 0.2, 0.26, 0.06, -1.3 + (i * 2.6) / 4, 1.1, 0.3);
    g.add(amu);
  }
  return g;
}

/** ขั้นบันไดนาค (คู่ประนม) — ใช้ประดับทางขึ้นดอยสุเทพ */
export function nagaStairs(len: number, rise: number): THREE.Group {
  const g = new THREE.Group();
  const steps = Math.round(rise / 0.35);
  for (let i = 0; i < steps; i++) {
    g.add(box(MAT.stone, 3.2, 0.35, len / steps + 0.1, 0, 0.175 + i * 0.35, -len / 2 + (i + 0.5) * (len / steps)));
  }
  // ลำตัวนาคสองข้าง (ทรงกระบอกซ้อนตอมะ)
  for (const side of [-1.9, 1.9]) {
    const segs = 9;
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, len / segs, 8), MAT.jade);
      seg.rotation.x = Math.PI / 2;
      seg.position.set(side, 0.6 + t * rise + Math.sin(t * Math.PI * 2) * 0.25, -len / 2 + (i + 0.5) * (len / segs));
      g.add(seg);
    }
    // พานาคเจ็ดเศียร
    for (let k = -1; k <= 1; k++) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 6), MAT.jade);
      neck.position.set(side + k * 0.3, rise + 1.3, -len / 2 - 0.3);
      neck.rotation.x = -0.35;
      g.add(neck);
      const headN = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), MAT.jade);
      headN.position.set(side + k * 0.3, rise + 2.05, -len / 2 - 0.62);
      g.add(headN);
    }
  }
  return g;
}

/** แท่นบูชาสักการะ (จุด interact) — โต๊ะหิน + กระถางธูป + ดอกไม้ */
export function altar(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(MAT.stoneDark, 2.2, 0.9, 1.2, 0, 0.45, 0));
  g.add(box(MAT.stone, 2.5, 0.14, 1.5, 0, 0.97, 0));
  // กระถางธูป (กรวยเล็ก)
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.5, 8), MAT.stoneDark);
  pot.position.set(-0.6, 1.25, 0);
  g.add(pot);
  // ธูปสามดอก (เส้นบาง + จุดไฟ)
  for (let i = 0; i < 3; i++) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), MAT.woodDark);
    stick.position.set(-0.6 + (i - 1) * 0.07, 1.7, (i - 1) * 0.05);
    g.add(stick);
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), MAT.lanternGlow);
    ember.position.set(-0.6 + (i - 1) * 0.07, 1.95, (i - 1) * 0.05);
    g.add(ember);
  }
  // พานดอกไม้
  g.add(box(MAT.gold, 0.5, 0.1, 0.5, 0.6, 1.08, 0));
  for (let i = 0; i < 5; i++) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshStandardMaterial({ color: [0xe74c3c, 0xf39c12, 0xf5e17a, 0xe2657f, 0xffffff][i], roughness: 0.8 }));
    fl.position.set(0.6 + Math.cos(i * 1.26) * 0.15, 1.2, Math.sin(i * 1.26) * 0.15);
    g.add(fl);
  }
  return g;
}
