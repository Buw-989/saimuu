import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  int,
  // bigint,
} from "drizzle-orm/mysql-core";

/** กระดานอันดับผู้เล่น — เก็บผลลัพธ์แต่ละเดินทาง (journey) ของเกม เส้นทางสายมู รัชกาลที่ ๕ */
export const leaderboard = mysqlTable("leaderboard", {
  id: serial("id").primaryKey(),
  /** ชื่อผู้เล่น (ตั้งเองได้ ภาษาไทย/อังกฤษ ไม่เกิน 24 ตัวอักษร) */
  name: varchar("name", { length: 24 }).notNull(),
  /** แต้มบุญที่ทำได้ในเดินทางนี้ */
  merit: int("merit").notNull(),
  /** จำนวนเดือน (ในเกม) ที่อยู่รอด */
  months: int("months").notNull(),
  /** จำนวนสถานที่ศักดิ์สิทธิ์ที่สักการะครบ */
  sites: int("sites").notNull(),
  /** ไอเทมคุ้มครองที่พกติดตัวตอนจบทริป (เก็บเป็น id ของ charm) */
  charm: varchar("charm", { length: 32 }).notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// TODO: Add your tables here. See docs/Database.md for schema examples and patterns.
//
// Example:
// export const posts = mysqlTable("posts", {
//   id: serial("id").primaryKey(),
//   title: varchar("title", { length: 255 }).notNull(),
//   content: text("content"),
//   createdAt: timestamp("created_at").notNull().defaultNow(),
// });
//
// Note: FK columns referencing a serial() PK must use:
//   bigint("columnName", { mode: "number", unsigned: true }).notNull()
