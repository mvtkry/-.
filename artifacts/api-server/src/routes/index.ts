import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import usersRouter from "./users.js";
import invoicesRouter from "./invoices.js";
import dashboardRouter from "./dashboard.js";
import auditRouter from "./audit.js";
import suppliersRouter from "./suppliers.js";
import accountsRouter from "./accounts.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/users", usersRouter);
router.use("/invoices", invoicesRouter);
router.use("/dashboard", dashboardRouter);
router.use("/audit", auditRouter);
router.use("/suppliers", suppliersRouter);
router.use("/accounts", accountsRouter);

export default router;
