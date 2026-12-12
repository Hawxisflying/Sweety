import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pool from "./db";
import authRoutes from "./routes/authRoutes";
import readingRoutes from "./routes/readingRoutes";
import reportRoutes from "./routes/reportRoutes";
import redis from "./redis";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/readings", readingRoutes);
app.use("/api/reports", reportRoutes);

app.get("/", (req, res) => {
  res.json({ message: "Sweety API is running" });
});

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      status: "success",
      database: "Connected",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "error",
      database: "Connection failed",
    });
  }
});

app.get("/api/redis-health", async (req, res) => {
  try {
    const result = await redis.ping();

    res.json({
      status: "success",
      redis: result,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: "Redis connection failed",
    });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});