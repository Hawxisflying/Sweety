import type { Response } from "express";
import type { AuthRequest } from "../middleware/authMiddleware";
import pool from "../db";
import { getCache, setCache } from "../utils/cache";

const validDate = (date: unknown): date is string =>
  typeof date === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  !date.startsWith("0000") &&
  !isNaN(Date.parse(date)) &&
  new Date(date).toISOString().slice(0, 10) === date;

const formatDate = (date: Date) =>
  date.toISOString().slice(0, 10);

// DAILY REPORT
export const getDailyReport = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const { date } = req.query;

    if (!validDate(date)) {
      return res.status(400).json({
        message: "Valid date is required (YYYY-MM-DD)",
      });
    }

    const cacheKey = `report:daily:${req.userId}:v2:${date}`;

    const cached = await getCache(cacheKey);

    if (cached) {
      console.log("Daily report: Cache HIT");
      return res.json(cached);
    }

    console.log("Daily report: Cache MISS");

    const readings = await pool.query(
      `SELECT id, time_slot, value,
       TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date
       FROM readings
       WHERE user_id = $1 AND reading_date = $2
       ORDER BY CASE time_slot
         WHEN 'morning' THEN 1
         WHEN 'after_breakfast' THEN 2
         WHEN 'after_lunch' THEN 3
         WHEN 'after_dinner' THEN 4
       END`,
      [req.userId, date]
    );

    const summary = await pool.query(
      `SELECT
         COUNT(*)::int AS total_readings,
         ROUND(AVG(value), 1)::float AS average,
         MIN(value) AS minimum,
         MAX(value) AS maximum
       FROM readings
       WHERE user_id = $1 AND reading_date = $2`,
      [req.userId, date]
    );

    const report = {
      date,
      summary: summary.rows[0],
      readings: readings.rows,
    };

    await setCache(cacheKey, report, 300);

    return res.json(report);
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// COMMON REPORT GENERATOR
const generateRangeReport = async (
  req: AuthRequest,
  res: Response,
  type: "mtd" | "monthly"
) => {
  try {
    const { date } = req.query;

    if (!validDate(date)) {
      return res.status(400).json({
        message: "Valid date is required (YYYY-MM-DD)",
      });
    }

    let startDate: string;
    let endDate: string;

    if (type === "mtd") {
      startDate = `${date.slice(0, 7)}-01`;
      endDate = date;
    } else {
      const previousMonthEnd = new Date(
        `${date.slice(0, 7)}-01T00:00:00Z`
      );

      previousMonthEnd.setUTCDate(0);

      endDate = formatDate(previousMonthEnd);
      startDate = `${endDate.slice(0, 7)}-01`;
    }

    const cacheKey =
      `report:${type}:${req.userId}:v2:${startDate}:${endDate}`;

    const cached = await getCache(cacheKey);

    if (cached) {
      console.log(`${type}: Cache HIT`);
      return res.json(cached);
    }

    console.log(`${type}: Cache MISS`);

    const summary = await pool.query(
      `SELECT
         COUNT(*)::int AS total_readings,
         COUNT(DISTINCT reading_date)::int AS days_recorded,
         ROUND(AVG(value), 1)::float AS average,
         MIN(value) AS minimum,
         MAX(value) AS maximum
       FROM readings
       WHERE user_id = $1
       AND reading_date BETWEEN $2::date AND $3::date`,
      [req.userId, startDate, endDate]
    );

    const dailyBreakdown = await pool.query(
      `SELECT
         TO_CHAR(reading_date, 'YYYY-MM-DD') AS date,
         COUNT(*)::int AS total_readings,
         ROUND(AVG(value), 1)::float AS average,
         MIN(value) AS minimum,
         MAX(value) AS maximum
       FROM readings
       WHERE user_id = $1
       AND reading_date BETWEEN $2::date AND $3::date
       GROUP BY reading_date
       ORDER BY reading_date`,
      [req.userId, startDate, endDate]
    );

    const report = {
      month: startDate.slice(0, 7),
      start_date: startDate,
      end_date: endDate,
      summary: summary.rows[0],
      daily_breakdown: dailyBreakdown.rows,
    };

    await setCache(cacheKey, report, 300);

    return res.json(report);
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// MONTH-TO-DATE REPORT
export const getMonthToDateReport = (
  req: AuthRequest,
  res: Response
) => generateRangeReport(req, res, "mtd");

// PREVIOUS MONTH REPORT
export const getMonthlyReport = (
  req: AuthRequest,
  res: Response
) => generateRangeReport(req, res, "monthly");