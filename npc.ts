/**
 * npc.ts — NPC ชาวบ้านและพระสงฆ์เดินวนใกล้วัด เพิ่มความมีชีวิตให้โลก
 * จำนวนคงที่ ปิด allocation ในลูปร้อน
 */
import * as THREE from "three";
import { MAT } from "./architecture";
import { SITES } from "./data";

interface Npc {
  group: THREE.Group;
  home: THREE.Vector3;
  radius: number;
  angle: number;
  speed: number;
  pauseT: number;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  phase: number;
}

function makeMonk(): { g: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh } {
  const g = new THREE.Group();
  const robe = MAT.clothOrange;
  const skin = new THREE.MeshStandardMaterial({ color: 0xb5825c, roughness: 0.85 });
  // ร่างห่ม
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.15, 8), robe);
  body.position.y = 1.1;
  g.add(body);
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), robe);
  shoulder.position.y = 1.68;
  g.add(shoulder);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skin);
  head.position.y = 1.98;
  g.add(head);
  // บาตร
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.22, 8), MAT.woodDark);
  bowl.position.set(0.35, 1.05, 0.1);
  g.add(bowl);
  const legGeo = new THREE.BoxGeometry(0.16, 0.55, 0.18);
  const legL = new THREE.Mesh(legGeo, skin);
  legL.position.set(-0.13, 0.28, 0);
  g.add(legL);
  const legR = new THREE.Mesh(legGeo, skin);
  legR.position.set(0.13, 0.28, 0);
  g.add(legR);
  return { g, legL, legR };
}

function makeVillager(color: number): { g: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh } {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc8916a, roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.95, 8), cloth);
  body.position.y = 1.05;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), skin);
  head.position.y = 1.75;
  g.add(head);
  // ผ้านุ่ง
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.6, 8), new THREE.MeshStandardMaterial({ color: 0x8a6d4a, roughness: 0.95 }));
  skirt.position.y = 0.55;
  g.add(skirt);
  const legGeo = new THREE.BoxGeometry(0.15, 0.5, 0.17);
  const legL = new THREE.Mesh(legGeo, skin);
  legL.position.set(-0.12, 0.25, 0);
  g.add(legL);
  const legR = new THREE.Mesh(legGeo, skin);
  legR.position.set(0.12, 0.25, 0);
  g.add(legR);
  return { g, legL, legR };
}

export class NpcSystem {
  private npcs: Npc[] = [];

  constructor(private scene: THREE.Scene) {
    const villagerColors = [0x7a9e7e, 0xa67c52, 0x6b7f9e, 0x9e6b7f, 0xb8a15c, 0x5f9e96];
    let vi = 0;
    for (const site of SITES) {
      // พระ 2 รูปต่อวัด
      for (let k = 0; k < 2; k++) {
        const { g, legL, legR } = makeMonk();
        const home = new THREE.Vector3(site.x + (k === 0 ? 8 : -9), 0, site.z + 16 + k * 3);
        g.position.copy(home);
        scene.add(g);
        this.npcs.push({ group: g, home, radius: 5 + k * 3, angle: Math.random() * 6.28, speed: 0.5 + Math.random() * 0.4, pauseT: 0, legL, legR, phase: Math.random() * 6.28 });
      }
      // ชาวบ้าน 1-2 คน
      const n = 1 + (site.id.length % 2);
      for (let k = 0; k < n; k++) {
        const { g, legL, legR } = makeVillager(villagerColors[vi++ % villagerColors.length]);
        const home = new THREE.Vector3(site.x - 14 + k * 26, 0, site.z + 22);
        g.position.copy(home);
        scene.add(g);
        this.npcs.push({ group: g, home, radius: 7 + Math.random() * 5, angle: Math.random() * 6.28, speed: 0.65 + Math.random() * 0.5, pauseT: Math.random() * 3, legL, legR, phase: Math.random() * 6.28 });
      }
    }
  }

  update(dt: number): void {
    for (const n of this.npcs) {
      if (n.pauseT > 0) {
        n.pauseT -= dt;
        n.legL.rotation.x = 0;
        n.legR.rotation.x = 0;
        continue;
      }
      n.angle += dt * n.speed * 0.25;
      const px = n.home.x + Math.cos(n.angle) * n.radius;
      const pz = n.home.z + Math.sin(n.angle) * n.radius;
      const dx = px - n.group.position.x;
      const dz = pz - n.group.position.z;
      n.group.position.set(px, 0, pz);
      n.group.rotation.y = Math.atan2(dx, dz);
      n.phase += dt * 6;
      const swing = Math.sin(n.phase) * 0.45;
      n.legL.rotation.x = swing;
      n.legR.rotation.x = -swing;
      if (Math.random() < dt * 0.06) n.pauseT = 2 + Math.random() * 4;
    }
  }

  dispose(): void {
    for (const n of this.npcs) this.scene.remove(n.group);
    this.npcs = [];
  }
}
