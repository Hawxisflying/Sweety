import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware";

import {
  createReading,
  getReadings,
  getReadingById,
  updateReading,
  deleteReading,
} from "../controllers/readingController";

const router = Router();

router.use(authenticate);

router.post("/", createReading);
router.get("/", getReadings);
router.get("/:id", getReadingById);
router.put("/:id", updateReading);
router.delete("/:id", deleteReading);

export default router;