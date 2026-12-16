/**
 * player.ts — ตัวละครขุนนางสยามยุครัชกาลที่ ๕:
 * เสื้อคอตั้งขาว โจงกระเบน หมวกปานามา เดิน/วิบาก กล้องตามหลังแบบ orbit
 */
import * as THREE from "three";
import { GAME, INPUT_CONFIG } from "./config";
import { MAT } from "./architecture";
import type { Input } from "./input";

export class Player {
  group = new THREE.Group();
  pos = new THREE.Group(); // จุดตั้งต้นเคลื่อนที่
  heading = 0; // ทิศที่ตัวละครหันหน้า
  private camYaw = 0;
  private camPitch = 0.42;
  private camDist = 11;
  private legL: THREE.Group;
  private legR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private body: THREE.Group;
  private walkPhase = 0;
  private moving = false;
  speed = 0;

  constructor() {
    // ── ร่างกาย (ประกอบจากพารามิเตอร์) ──
    const skin = new THREE.MeshStandardMaterial({ color: 0xc8916a, roughness: 0.8 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.85 });
    const pants = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.9 });
    const sash = new THREE.MeshStandardMaterial({ color: 0xc9a13b, roughness: 0.6, metalness: 0.3 });

    this.body = new THREE.Group();
    // ลำตัวเสื้อคอตั้ง
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.95, 10), shirt);
    torso.position.y = 1.42;
    this.body.add(torso);
    // ผ้าพาดบ่าทอง (สไบ)
    const sashM = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.5), sash);
    sashM.position.set(-0.12, 1.45, 0.05);
    sashM.rotation.z = 0.5;
    this.body.add(sashM);
    // เข็มขัด
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.44, 0.12, 10), sash);
    belt.position.y = 0.98;
    this.body.add(belt);
    // พระเศียร
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), skin);
    head.position.y = 2.12;
    this.body.add(head);
    // ผมส่วนกลางยุค ร.๕ (สกินเฮด)
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x1d1712, roughness: 0.95 }));
    hair.position.y = 2.16;
    this.body.add(hair);
    // หมวกปานามา
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0xe6d7ae, roughness: 0.9 }));
    hatTop.position.y = 2.38;
    this.body.add(hatTop);
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0xdcc98f, roughness: 0.9 }));
    hatBrim.position.y = 2.3;
    this.body.add(hatBrim);
    // แขนสองข้าง (กลุ่มหมุนที่ไหล่)
    this.armL = this.makeLimb(0.13, 0.72, shirt, skin);
    this.armL.position.set(-0.42, 1.82, 0);
    this.body.add(this.armL);
    this.armR = this.makeLimb(0.13, 0.72, shirt, skin);
    this.armR.position.set(0.42, 1.82, 0);
    this.body.add(this.armR);

    // ขาสองข้าง (โจงกระเบน) — หมุนที่สะโพก
    this.legL = new THREE.Group();
    const thighL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.8, 0.26), pants);
    thighL.position.y = -0.4;
    this.legL.add(thighL);
    const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.2), skin);
    shinL.position.y = -0.95;
    this.legL.add(shinL);
    this.legL.position.set(-0.16, 0.95, 0);
    const legR = this.legL.clone();
    legR.position.set(0.16, 0.95, 0);
    this.legR = legR;

    this.body.add(this.legL, this.legR);
    this.group.add(this.body);
    this.group.add(this.pos);
    this.group.position.copy(this.pos.position);
  }

  private makeLimb(r: number, len: number, upper: THREE.Material, lower: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const up = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len * 0.55, 8), upper);
    up.position.y = -len * 0.27;
    g.add(up);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.7, len * 0.45, 8), lower);
    fore.position.y = -len * 0.75;
    g.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(r * 0.75, 8, 6), lower);
    hand.position.y = -len;
    g.add(hand);
    return g;
  }

  reset(spawn: THREE.Vector3): void {
    this.group.position.copy(spawn);
    this.heading = Math.PI; // หันหน้าไปทางเหนือ (-z)
    this.camYaw = 0; // กล้องอยู่ทางใต้ มองเห็นหลังตัวละคร — W เดินไปข้างหน้า (หนีกล้อง)
    this.camPitch = 0.42;
  }

  /**
   * อัปเดตการเคลื่อนที่ตามกล้อง + แอนิเมชันเดิน
   * คืนค่า true ถ้ากำลังเคลื่อนที่ (เอาไปเล่นเสียงก้าว)
   */
  update(dt: number, input: Input, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): void {
    // กล้อง orbit จากเมาส์
    this.camYaw += input.yawDelta * (INPUT_CONFIG.INVERT_X ? -1 : 1);
    this.camPitch += input.pitchDelta * (INPUT_CONFIG.INVERT_Y ? -1 : 1) * -1;
    this.camPitch = Math.max(0.08, Math.min(1.25, this.camPitch));

    const run = input.actions.has("ShiftLeft") || input.actions.has("ShiftRight");
    const targetSpeed = run ? GAME.RUN_SPEED : GAME.WALK_SPEED;

    const mx = input.moveX;
    const mz = input.moveZ;
    const mag = Math.hypot(mx, mz);
    this.moving = mag > 0.05;
    let vx = 0;
    let vz = 0;
    if (this.moving) {
      const inv = 1 / Math.max(1, mag);
      // แปลงแกนอินพุตเป็นทิศทางเทียบกล้อง (แกนหน้าของกล้อง = -sin(yaw), -cos(yaw))
      const dirX = (mx * Math.cos(this.camYaw) - mz * Math.sin(this.camYaw)) * inv;
      const dirZ = (-mx * Math.sin(this.camYaw) - mz * Math.cos(this.camYaw)) * inv;
      vx = dirX * targetSpeed;
      vz = dirZ * targetSpeed;
      // หันตัวไปทางเดิน (ลื่น)
      const want = Math.atan2(vx, vz);
      let diff = want - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 10);
    }
    this.speed = this.moving ? targetSpeed : 0;
    this.group.position.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.group.position.x + vx * dt));
    this.group.position.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, this.group.position.z + vz * dt));

    // แอนิเมชันเดิน
    if (this.moving) this.walkPhase += dt * (run ? 11 : 7.5);
    const swing = this.moving ? Math.sin(this.walkPhase) * 0.55 : 0;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.7;
    this.armR.rotation.x = swing * 0.7;
    const bob = this.moving ? Math.abs(Math.sin(this.walkPhase)) * 0.08 : 0;
    this.body.position.y = bob;
    this.body.rotation.y = this.heading;
    this.body.rotation.x = this.moving ? 0.06 : 0;
  }

  /** ตั้งกล้องตามหลังตัวละคร */
  applyCamera(camera: THREE.PerspectiveCamera): void {
    const p = this.group.position;
    const cy = Math.cos(this.camPitch);
    const sy = Math.sin(this.camPitch);
    camera.position.set(
      p.x + Math.sin(this.camYaw) * this.camDist * cy,
      p.y + 2.2 + this.camDist * sy,
      p.z + Math.cos(this.camYaw) * this.camDist * cy,
    );
    camera.lookAt(p.x, p.y + 2.2, p.z);
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }
}
