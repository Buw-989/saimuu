/**
 * backend.ts — ไคลเอนต์ tRPC สำหรับกระดานอันดับ (เชื่อมฐานข้อมูลจริง)
 * สร้างครั้งเดียวที่ module scope — ไม่เรียกต่อเฟรม เรียกเฉพาะเหตุการณ์ (game over / เปิดกระดาน)
 */
import { createTRPCClient, httpBatchLink, TRPCClientError } from "@trpc/client";
import superjson from "superjson";
import { trpc } from "@/providers/trpc";
import type { CreateTRPCReact } from "@trpc/react-query";

type AppRouter = typeof trpc extends CreateTRPCReact<infer R, any> ? R : never;

export const backend = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      fetch: (input, init) => globalThis.fetch(input, { ...(init ?? {}), credentials: "include" }),
    }),
  ],
});

export interface RankRow {
  name: string;
  merit: number;
  months: number;
  sites: number;
  charm: string;
}

export const leaderboardApi = {
  /** ดึง top 10 — ถ้าเซิร์ฟเวอร์ล่ม/ยังไม่พร้อม คืนค่า [] (ไม่ทำเกมพัง) */
  async top(): Promise<RankRow[]> {
    try {
      const rows = await backend.leaderboard.top.query();
      return rows.map((r) => ({ name: r.name, merit: r.merit, months: r.months, sites: r.sites, charm: r.charm }));
    } catch (e) {
      if (e instanceof TRPCClientError) console.warn("[leaderboard] top failed:", e.message);
      return [];
    }
  },

  /** บันทึกผลเดินทาง — คืนอันดับของผลนี้ หรือ null ถ้าบันทึกไม่สำเร็จ */
  async submit(entry: RankRow): Promise<number | null> {
    try {
      const res = await backend.leaderboard.submit.mutate(entry);
      return res.rank;
    } catch (e) {
      if (e instanceof TRPCClientError) console.warn("[leaderboard] submit failed:", e.message);
      return null;
    }
  },
};
