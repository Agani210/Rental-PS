import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { membersTable } from "./members";

export const memberTokensTable = pgTable("member_tokens", {
  token: text("token").primaryKey(),
  memberId: integer("member_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type MemberToken = typeof memberTokensTable.$inferSelect;
