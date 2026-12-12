import { Router } from "express";
import { register, login } from "../controllers/authController";
import { authenticate } from "../middleware/authMiddleware";
import type { AuthRequest } from "../middleware/authMiddleware";
import pool from "../db";

const router = Router();

router.post("/register", register);
router.post("/login", login);

router.get("/me", authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email FROM users WHERE id = $1",
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    return res.json({
      user: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
});

export default router;