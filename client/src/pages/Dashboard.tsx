import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity, LogOut, Plus, Pencil, Trash2,
  Droplet, TrendingUp, CalendarDays,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import axios from "axios";
import api from "../services/api";
import type {
  Reading, DailyReport, MonthlyReport,
} from "../types";

const slots = [
  { value: "morning", label: "Morning" },
  { value: "after_breakfast", label: "After Breakfast" },
  { value: "after_lunch", label: "After Lunch" },
  { value: "after_dinner", label: "After Dinner" },
];

const slotLabel = (value: string) =>
  slots.find((s) => s.value === value)?.label || value;

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const errorMessage = (err: unknown) =>
  axios.isAxiosError(err)
    ? err.response?.data?.message || "Request failed"
    : "Something went wrong";

export default function Dashboard() {
  const navigate = useNavigate();

  const [readings, setReadings] = useState<Reading[]>([]);
  const [daily, setDaily] = useState<DailyReport | null>(null);
  const [monthly, setMonthly] = useState<MonthlyReport | null>(null);

  const [date, setDate] = useState(today);
  const [mtd, setMtd] = useState<MonthlyReport | null>(null);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);

  const [formDate, setFormDate] = useState(today);
  const [slot, setSlot] = useState("morning");
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  useEffect(() => {
      let active = true;

      Promise.all([
        api.get("/readings"),
        api.get("/reports/daily", { params: { date } }),
        api.get("/reports/month-to-date", { params: { date } }),
        api.get("/reports/monthly", { params: { date } }),
      ])
        .then(([r, d, mt, m]) => {
          if (!active) return;

          setReadings(r.data.readings);
          setDaily(d.data);
          setMtd(mt.data);
          setMonthly(m.data);
        })
        .catch((err) => {
          if (!active) return;

          if (
            axios.isAxiosError(err) &&
            err.response?.status === 401
          ) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            navigate("/login", { replace: true });
          } else {
            setError(errorMessage(err));
          }
        });

      return () => {
        active = false;
      };
    }, [date, refresh, navigate]);
  const resetForm = () => {
    setEditing(null);
    setFormDate(today);
    setSlot("morning");
    setValue("");
  };

  const saveReading = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    const payload = {
      reading_date: formDate,
      time_slot: slot,
      value: Number(value),
    };

    try {
      if (editing !== null) {
        await api.put(`/readings/${editing}`, payload);
        setSuccess("Reading updated successfully");
      } else {
        await api.post("/readings", payload);
        setSuccess("Reading added successfully");
      }

      setDate(formDate);
      setPage(1);
      resetForm();
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const editReading = (reading: Reading) => {
    setEditing(reading.id);
    setFormDate(reading.reading_date);
    setSlot(reading.time_slot);
    setValue(String(reading.value));
    setError("");
    setSuccess("");
    document.getElementById("reading-form")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const deleteReading = async (id: number) => {
    if (!window.confirm("Delete this reading?")) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/readings/${id}`);
      setSuccess("Reading deleted successfully");
      if (editing === id) resetForm();
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const filtered = readings.filter(
    (r) => !filter || r.reading_date === filter
  );

  const pageSize = 8;
  const totalPages = Math.max(
    1, Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(page, totalPages);

  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const previousMonthDate = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  previousMonthDate.setUTCMonth(previousMonthDate.getUTCMonth() - 1);
  const previousMonth = previousMonthDate.toISOString().slice(0, 7);

  const stats = [
    {
      label: "Daily average",
      value: daily?.summary.average?.toFixed(1) ?? "—",
      icon: Activity,
    },
    {
      label: "Minimum",
      value: daily?.summary.minimum ?? "—",
      icon: Droplet,
    },
    {
      label: "Maximum",
      value: daily?.summary.maximum ?? "—",
      icon: TrendingUp,
    },
    {
      label: "Daily readings",
      value: `${daily?.summary.total_readings ?? 0}/4`,
      icon: CalendarDays,
    },
  ];

  return (
    <div className="dashboard">
      <header className="dash-header">
        <div className="brand">
            <Activity size={28} />
            <span>Sweety</span>
        </div>

        <button
            type="button"
            className="logout-btn"
            onClick={logout}
        >
            <LogOut size={18} />
            Logout
        </button>
        </header>

      <main className="dash-main">
        <div className="dash-heading">
          <div>
            <h1>Glucose overview</h1>
            <p>Monitor and manage your daily glucose readings.</p>
          </div>

          <input
            aria-label="Daily report date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
          />
        </div>

        {error && <div className="error">{error}</div>}
        {success && <div className="success-msg">{success}</div>}

        <div className="stats-grid">
          {stats.map((stat) => (
            <div className="stat-card" key={stat.label}>
              <stat.icon size={23} />
              <p>{stat.label}</p>
              <h2>{stat.value}</h2>
              {stat.label !== "Daily readings" &&
                <small>mg/dL</small>}
            </div>
          ))}
        </div>

        <div className="dash-grid">
          <section className="panel" id="reading-form">
            <h2>{editing !== null ? "Edit reading" : "Add reading"}</h2>

            <form className="reading-form" onSubmit={saveReading}>
              <label htmlFor="reading-date">Reading date</label>
              <input
                id="reading-date"
                type="date"
                value={formDate}
                max={today}
                onChange={(e) => setFormDate(e.target.value)}
                required
              />

              <label htmlFor="reading-slot">Time slot</label>
              <select
                id="reading-slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
              >
                {slots.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>

              <label htmlFor="reading-value">Glucose (mg/dL)</label>
              <input
                id="reading-value"
                type="number"
                min={40}
                max={600}
                step={1}
                placeholder="Enter glucose value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />

              <button className="primary-btn" disabled={saving}>
                <Plus size={18} />
                {saving ? "Saving..." :
                  editing !== null ? "Update reading" : "Add reading"}
              </button>

              {editing !== null && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
            </form>
          </section>

          <section className="panel">
            <h2>Daily glucose trend</h2>
            <p className="muted">{date}</p>

            {daily?.readings.length ? (
              <ResponsiveContainer width="100%" height={270}>
                <LineChart data={daily.readings.map((r) => ({
                  ...r,
                  label: slotLabel(r.time_slot),
                }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="value"
                    name="Glucose (mg/dL)"
                    stroke="#0d9488"
                    strokeWidth={3}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty">No readings for this date.</div>
            )}
            {!!daily?.readings.length && (
              <div className="monthly-summary">
                {daily.readings.map((r) => (
                  <span key={r.id}>{slotLabel(r.time_slot)}: <b>{r.value} mg/dL</b></span>
                ))}
              </div>
            )}
          </section>
        </div>

        {[
          { title: "Month-to-date report", report: mtd, range: `${date.slice(0, 7)}-01 to ${date}` },
          { title: "Monthly report (previous month)", report: monthly, range: previousMonth },
        ].map(({ title, report, range }) => (
          <section className="panel" key={title}>
            <div className="section-heading">
              <h2>{title}</h2>
              <p className="muted">{range}</p>
            </div>
            <div className="monthly-summary">
              <span>Average: <b>{report?.summary.average?.toFixed(1) ?? "—"}</b></span>
              <span>Minimum: <b>{report?.summary.minimum ?? "—"}</b></span>
              <span>Maximum: <b>{report?.summary.maximum ?? "—"}</b></span>
              <span>Readings: <b>{report?.summary.total_readings ?? 0}</b></span>
            </div>
            {report?.daily_breakdown?.length ? (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={report.daily_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="average" name="Daily average (mg/dL)" stroke="#0d9488" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty">No readings for this period.</div>
            )}
          </section>
        ))}

        <section className="panel">
          <div className="section-heading">
            <h2>Reading history</h2>

            <div className="filter-group">
              <input
                aria-label="Filter reading history"
                type="date"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(1);
                }}
              />

              <button
                className="secondary-btn"
                onClick={() => {
                  setFilter("");
                  setPage(1);
                }}
              >
                Clear filter
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="reading-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time slot</th>
                  <th>Glucose (mg/dL)</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td>{r.reading_date}</td>
                    <td>{slotLabel(r.time_slot)}</td>
                    <td><strong>{r.value}</strong></td>
                    <td>
                      <div className="actions">
                        <button
                          className="edit-btn"
                          title="Edit reading"
                          aria-label="Edit reading"
                          onClick={() => editReading(r)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="delete-btn"
                          title="Delete reading"
                          aria-label="Delete reading"
                          onClick={() => deleteReading(r.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {!visible.length && (
                  <tr>
                    <td colSpan={4} className="empty">
                      No readings found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <span>
              {filtered.length} readings · Page {currentPage} of {totalPages}
            </span>

            <button
              className="secondary-btn"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </button>

            <button
              className="secondary-btn"
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}