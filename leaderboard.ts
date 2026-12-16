import { desc, asc, sql } from "drizzle-orm";
import { getDb } from "./connection";
import { leaderboard } from "../../db/schema";

export interface LeaderboardEntry {
  name: string;
  merit: number;
  months: number;
  sites: number;
  charm: string;
}

/** อันดับผู้เล่นตามแต้มบุญสูงสุด */
export async function topMerits(limit = 10) {
  const db = getDb();
  return db
    .select({
      id: leaderboard.id,
      name: leaderboard.name,
      merit: leaderboard.merit,
      months: leaderboard.months,
      sites: leaderboard.sites,
      charm: leaderboard.charm,
      createdAt: leaderboard.createdAt,
    })
    .from(leaderboard)
    .orderBy(desc(leaderboard.merit), asc(leaderboard.createdAt))
    .limit(limit);
}

/** อันดับของผลลัพธ์นี้หลังบันทึก (1-based) โดยนับจำนวนแถวที่บุญสูงกว่า */
export async function meritRank(merit: number): Promise<number> {
  const db = getDb();
  const rows = await db
    .select({ n: sql<number>`count(*)` })
    .from(leaderboard)
    .where(sql`merit > ${merit}`);
  return Number(rows[0]?.n ?? 0) + 1;
}

export async function addMerit(entry: LeaderboardEntry) {
  const db = getDb();
  await db.insert(leaderboard).values(entry);
}
