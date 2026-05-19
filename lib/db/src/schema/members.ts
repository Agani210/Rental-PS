import { pgTable, serial, text, integer, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const membersTable = pgTable("members", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  rfidCode: text("rfid_code").unique(),
  membershipType: text("membership_type").notNull().default("regular"),
  balance: numeric("balance", { precision: 12, scale: 2 }).notNull().default("0"),
  bonusBalance: numeric("bonus_balance", { precision: 12, scale: 2 }).notNull().default("0"),
  totalTopUp: numeric("total_top_up", { precision: 12, scale: 2 }).notNull().default("0"),
  totalSessions: integer("total_sessions").notNull().default(0),
  totalSpent: numeric("total_spent", { precision: 12, scale: 2 }).notNull().default("0"),
  pin: text("pin").notNull().default("1234"),
  isActive: boolean("is_active").notNull().default(false),
  referralCode: text("referral_code").unique(),
  referredBy: integer("referred_by"),
  referralCount: integer("referral_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertMemberSchema = createInsertSchema(membersTable).omit({ id: true, totalSessions: true, totalSpent: true, createdAt: true });
export type InsertMember = z.infer<typeof insertMemberSchema>;
export type Member = typeof membersTable.$inferSelect;
