import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import { addMerit, meritRank, topMerits } from "./queries/leaderboard";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),

  leaderboard: createRouter({
    /** ดึงอันดับสูงสุดตามแต้มบุญ */
    top: publicQuery.query(async () => {
      return topMerits(10);
    }),
    /** บันทึกผลเดินทางใหม่ แล้วคืนอันดับของผลลัพธ์นั้น */
    submit: publicQuery
      .input(
        z.object({
          name: z.string().trim().min(1).max(24),
          merit: z.number().int().min(0).max(1_000_000),
          months: z.number().int().min(0).max(1_000_000),
          sites: z.number().int().min(0).max(100),
          charm: z.string().max(32).default(""),
        }),
      )
      .mutation(async ({ input }) => {
        await addMerit(input);
        const rank = await meritRank(input.merit);
        return { rank };
      }),
  }),
});

export type AppRouter = typeof appRouter;
