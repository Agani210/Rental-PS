import { pgTable, serial, integer, numeric, text, timestamp } from "drizzle-orm/pg-core";
import { membersTable } from "./members";
import { employeesTable } from "./employees";

export const topupHistoryTable = pgTable("topup_history", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id").references(() => employeesTable.id),
  type: text("type").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  bonusAmount: numeric("bonus_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type TopupHistory = typeof topupHistoryTable.$inferSelect;
