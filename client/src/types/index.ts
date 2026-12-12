export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Reading {
  id: number;
  reading_date: string;
  time_slot: string;
  value: number;
}

export interface ReportSummary {
  total_readings: number;
  average: number | null;
  minimum: number | null;
  maximum: number | null;
  days_recorded?: number;
}

export interface DailyReport {
  date: string;
  summary: ReportSummary;
  readings: Reading[];
}

export interface DailyBreakdown {
  date: string;
  total_readings: number;
  average: number;
  minimum: number;
  maximum: number;
}

export interface MonthlyReport {
  month: string;
  start_date: string;
  end_date: string;
  summary: ReportSummary;
  daily_breakdown: DailyBreakdown[];
}