import { pgTable, serial, integer, text, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { membersTable } from "./members";
import { employeesTable } from "./employees";
import { psUnitsTable } from "./psUnits";

export const sessionsTable = pgTable("sessions", {
  id: serial("id").primaryKey(),
  psUnitId: integer("ps_unit_id").notNull().references(() => psUnitsTable.id),
  memberId: integer("member_id").references(() => membersTable.id),
  guestName: text("guest_name"),
  startTime: timestamp("start_time").notNull().defaultNow(),
  endTime: timestamp("end_time"),
  plannedDurationMinutes: integer("planned_duration_minutes"),
  durationMinutes: integer("duration_minutes"),
  amount: numeric("amount", { precision: 12, scale: 2 }),
  paymentMethod: text("payment_method"),
  status: text("status").notNull().default("active"),
  employeeId: integer("employee_id").notNull().references(() => employeesTable.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSessionSchema = createInsertSchema(sessionsTable).omit({ id: true, endTime: true, durationMinutes: true, amount: true, paymentMethod: true, status: true, createdAt: true });
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessionsTable.$inferSelect;
