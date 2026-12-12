import type { Response } from "express";
import type { AuthRequest } from "../middleware/authMiddleware";
import { invalidateReports } from "../utils/cache";
import { readingQueue } from "../queues/readingQueue";
import pool from "../db";

// Add background job
const enqueueReadingJob = async (
  action: string,
  userId: number | undefined
) => {
  try {
    await readingQueue.add("reading-event", {
      action,
      userId,
    });
  } catch (error) {
    console.error("Queue error:", error);
  }
};

const validSlots = [
  "morning",
  "after_breakfast",
  "after_lunch",
  "after_dinner",
];

// Validate glucose reading
const validateReading = (body: any): string | null => {
  const { reading_date, time_slot, value } = body;

  if (!reading_date || !time_slot || value === undefined) {
    return "All fields are required";
  }

  if (
    typeof reading_date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(reading_date)
  ) {
    return "Invalid date format. Use YYYY-MM-DD";
  }

  const date = new Date(reading_date);

  if (
    isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== reading_date ||
    reading_date.startsWith("0000")
  ) {
    return "Invalid date";
  }

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  if (reading_date > today) {
    return "Future dates are not allowed";
  }

  if (!validSlots.includes(time_slot)) {
    return "Invalid time slot";
  }

  if (!Number.isInteger(value) || value < 40 || value > 600) {
    return "Glucose value must be an integer between 40 and 600";
  }

  return null;
};

const validId = (id: unknown) =>
  typeof id === "string" &&
  /^\d+$/.test(id) &&
  Number(id) > 0 &&
  Number(id) <= 2147483647;

const handleError = (error: any, res: Response) => {
  if (error.code === "23505") {
    return res.status(409).json({
      message: "A reading already exists for this date and time slot",
    });
  }

  console.error(error);

  return res.status(500).json({
    message: "Internal server error",
  });
};

// CREATE READING
export const createReading = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const validation = validateReading(req.body ?? {});

    if (validation) {
      return res.status(400).json({ message: validation });
    }

    const { reading_date, time_slot, value } = req.body;

    const result = await pool.query(
      `INSERT INTO readings
       (user_id, reading_date, time_slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id,
       TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
       time_slot, value, created_at, updated_at`,
      [req.userId, reading_date, time_slot, value]
    );

    // Invalidate Redis cache
    await invalidateReports(req.userId);

    // Add BullMQ background job
    await enqueueReadingJob("created", req.userId);

    return res.status(201).json({
      message: "Reading added successfully",
      reading: result.rows[0],
    });
  } catch (error) {
    return handleError(error, res);
  }
};

// GET ALL READINGS
export const getReadings = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const result = await pool.query(
      `SELECT id, user_id,
       TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
       time_slot, value, created_at, updated_at
       FROM readings
       WHERE user_id = $1
       ORDER BY reading_date DESC,
       CASE time_slot
         WHEN 'morning' THEN 1
         WHEN 'after_breakfast' THEN 2
         WHEN 'after_lunch' THEN 3
         WHEN 'after_dinner' THEN 4
       END`,
      [req.userId]
    );

    return res.json({
      readings: result.rows,
      total: result.rowCount,
    });
  } catch (error) {
    return handleError(error, res);
  }
};

// GET SINGLE READING
export const getReadingById = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid reading ID",
      });
    }

    const result = await pool.query(
      `SELECT id, user_id,
       TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
       time_slot, value, created_at, updated_at
       FROM readings
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        message: "Reading not found",
      });
    }

    return res.json({
      reading: result.rows[0],
    });
  } catch (error) {
    return handleError(error, res);
  }
};

// UPDATE READING
export const updateReading = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid reading ID",
      });
    }

    const validation = validateReading(req.body ?? {});

    if (validation) {
      return res.status(400).json({ message: validation });
    }

    const { reading_date, time_slot, value } = req.body;

    const result = await pool.query(
      `UPDATE readings
       SET reading_date = $1,
           time_slot = $2,
           value = $3,
           updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING id, user_id,
       TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
       time_slot, value, created_at, updated_at`,
      [reading_date, time_slot, value, req.params.id, req.userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        message: "Reading not found",
      });
    }

    // Invalidate Redis cache
    await invalidateReports(req.userId);

    // Add BullMQ background job
    await enqueueReadingJob("updated", req.userId);

    return res.json({
      message: "Reading updated successfully",
      reading: result.rows[0],
    });
  } catch (error) {
    return handleError(error, res);
  }
};

// DELETE READING
export const deleteReading = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid reading ID",
      });
    }

    const result = await pool.query(
      `DELETE FROM readings
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [req.params.id, req.userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        message: "Reading not found",
      });
    }

    // Invalidate Redis cache
    await invalidateReports(req.userId);

    // Add BullMQ background job
    await enqueueReadingJob("deleted", req.userId);

    return res.json({
      message: "Reading deleted successfully",
    });
  } catch (error) {
    return handleError(error, res);
  }
};