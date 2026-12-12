import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware";
import {
  getDailyReport,
  getMonthToDateReport,
  getMonthlyReport,
} from "../controllers/reportController";

const router = Router();

router.use(authenticate);

router.get("/daily", getDailyReport);
router.get("/month-to-date", getMonthToDateReport);
router.get("/monthly", getMonthlyReport);

export default router;