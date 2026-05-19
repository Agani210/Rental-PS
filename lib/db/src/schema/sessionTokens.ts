import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { employeesTable } from "./employees";

export const sessionTokensTable = pgTable("session_tokens", {
  token: text("token").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employeesTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type SessionToken = typeof sessionTokensTable.$inferSelect;
