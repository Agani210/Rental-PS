import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import membersRouter from "./members";
import employeesRouter from "./employees";
import psUnitsRouter from "./psUnits";
import sessionsRouter from "./sessions";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(membersRouter);
router.use(employeesRouter);
router.use(psUnitsRouter);
router.use(sessionsRouter);
router.use(dashboardRouter);

export default router;
