// components/DuesUpload.tsx
import React, { useCallback, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import axios from "axios";
import type { AxiosResponse } from "axios";
import { API_BASE_URL } from "../config";

// Common Header Component
const Header = () => {
  return (
    <header className="bg-primary text-white shadow-lg">
      <div className="container-fluid d-flex justify-content-between align-items-center py-3">
        <div className="d-flex align-items-center">
          <h1 className="h4 mb-0">🏫 Hostel Management System</h1>
        </div>
        <div>
          <a href="/" className="btn btn-light btn-sm">
            🏠 Home
          </a>
        </div>
      </div>
    </header>
  );
};

// Common Footer Component
const Footer = () => {
  return (
    <footer className="bg-dark text-light mt-auto py-3">
      <div className="container-fluid text-center">
        <p className="mb-0">
          © {new Date().getFullYear()} Hostel Management System. All rights
          reserved.
        </p>
      </div>
    </footer>
  );
};

interface UploadResponse {
  success?: boolean;
  message?: string;
  processedCount?: number;
  processedRows?: number;
  bulkResult?: Record<string, unknown>;
  errors?: Array<{ row?: number; index?: number; reason?: string }>;
  error?: string;
}

type StudentRow = {
  _id?: string;
  rollNo?: string;
  studentName?: string;
  messDue?: number;
  estDue?: number;
  totalDue?: number;
  credit?: number;
  lastUploadBy?: string;
  lastUploadAt?: string | null;
};

type LogRow = {
  _id?: string;
  rollNo?: string;
  studentName?: string;
  refNo?: string;
  challanId?: string;
  status?: string;
  createdAt?: string;
  appliedAt?: string;
  amtPaidEst?: number;
  amtPaidMess?: number;
  amount?: number;
  beforeEstDue?: number;
  beforeMessDue?: number;
  afterTotalDue?: number;
  note?: string;
  month?: number | null;
  year?: number | null;
  // UI helpers:
  displayStatus?: string;
  displayAmount?: number; // actual paid for that log
  displayBalance?: number;

  amtBilledEst?: number;
  amtBilledMess?: number;
};

type GroupedLogsRow = {
  rollNo: string;
  studentName: string;
  amtPaid: number; // sum of child displayAmount (for filtered logs)
  billedLastMonth: number; // sum of displayAmount in previous month
  estDue: number;
  messDue: number;
  totalDue: number; // authoritative balance (from students)
  children: LogRow[]; // per-log rows
  expanded?: boolean;
};

export default function DuesUpload(): JSX.Element {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [msg, setMsg] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [resp, setResp] = useState<UploadResponse | null>(null);

  // tab
  const [activeTab, setActiveTab] = useState<"students" | "logs">("students");

  // students
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentFilter, setStudentFilter] = useState<string>("");
  const [studentPage, setStudentPage] = useState<number>(1);
  const [studentPageSize] = useState<number>(50);

  // logs (server-side)
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [groupedLogs, setGroupedLogs] = useState<GroupedLogsRow[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logRollFilter, setLogRollFilter] = useState<string>("");
  const [logPage, setLogPage] = useState<number>(1);
  const [logPageSize] = useState<number>(200);
  const [logTotal, setLogTotal] = useState<number | null>(null);
  const [logStatus, setLogStatus] = useState<string>(""); // e.g. pending, applied, billed
  const [dateFilterType, setDateFilterType] = useState<"created" | "applied">(
    "created"
  );
  const [dateFilter, setDateFilter] = useState<{
    startDate: string;
    endDate: string;
  }>({ startDate: "", endDate: "" });

  const humanFileSize = (bytes: number) => {
    if (!bytes) return "0 B";
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
  };

  // Helper function to format date as YYYY-MM-DD
  const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // previous month helper (used to compute "Billed last month")
  const getPrevMonthYear = () => {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { month: prev.getMonth() + 1, year: prev.getFullYear() };
  };

  // Set default date range to current month
  useEffect(() => {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDayOfMonth = new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0
    );

    setDateFilter({
      startDate: formatDate(firstDayOfMonth),
      endDate: formatDate(lastDayOfMonth),
    });
  }, []);

  const onFile = useCallback((f?: File | null) => {
    setMsg("");
    setResp(null);
    if (!f) {
      setFile(null);
      return;
    }
    // Basic validation
    const allowed = [".csv", ".xlsx", ".xls"];
    const ext = (f.name.match(/\.[^.]+$/) || [""])[0].toLowerCase();
    if (!allowed.includes(ext)) {
      setMsg("❌ Invalid file type — please upload .csv, .xlsx or .xls");
      setFile(null);
      return;
    }
    setFile(f);
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFile(e.target.files[0]);
    } else {
      onFile(null);
    }
  };

  const handleDrop = (ev: React.DragEvent<HTMLDivElement>) => {
    ev.preventDefault();
    setDragOver(false);
    if (ev.dataTransfer.files && ev.dataTransfer.files.length > 0) {
      onFile(ev.dataTransfer.files[0]);
      ev.dataTransfer.clearData();
    }
  };

  // ---------- Students (client-side fetch) ----------
  const loadStudents = useCallback(async () => {
    try {
      setStudentsLoading(true);
      setMsg("");
      const url = `${API_BASE_URL}/api/dues`;
      const res: AxiosResponse = await axios.get(url, { timeout: 30_000 });
      const payload = res.data;
      const rows: any[] = Array.isArray(payload) ? payload : payload.data || [];
      const normalized: StudentRow[] = (rows || []).map((r: any) => ({
        _id: (r._id || "").toString(),
        rollNo: r.rollNo || "",
        studentName: r.studentName || r.name || "",
        messDue: Number(r.messDue ?? 0),
        estDue: Number(r.estDue ?? 0),
        totalDue: Number(
          r.totalDue ?? Number(r.messDue || 0) + Number(r.estDue || 0)
        ),
        credit: Number(r.credit ?? 0),
        lastUploadBy: r.lastUploadBy || "",
        lastUploadAt: r.lastUploadAt
          ? new Date(r.lastUploadAt).toISOString()
          : null,
      }));
      setStudents(normalized);
      setStudentPage(1);
    } catch (err: unknown) {
      console.error("loadStudents error", err);
      setMsg(
        "❌ Failed to load students: " +
          (err instanceof Error ? err.message : String(err))
      );
      setStudents([]);
    } finally {
      setStudentsLoading(false);
    }
  }, []);

  // ---------- Logs (grouped) ----------
  const loadLogs = useCallback(
    async (opts?: { page?: number }) => {
      try {
        setLogsLoading(true);
        setMsg("");
        const p = opts?.page ?? logPage; // use logPage state
        const q = new URLSearchParams();

        // server query (we'll fetch all docs then flatten on client)
        if (logRollFilter) q.set("rollNo", logRollFilter.trim().toUpperCase());
        const url = `${API_BASE_URL}/api/dues${
          q.toString() ? `?${q.toString()}` : ""
        }`;
        console.debug("Fetching all student docs from", url);

        const res: AxiosResponse = await axios.get(url, { timeout: 30_000 });

        // server may return array or { data: [...] }
        const docs: any[] = Array.isArray(res.data)
          ? res.data
          : res.data.data || res.data.rows || [];
        if (!Array.isArray(docs)) {
          console.warn("Unexpected /api/dues response shape:", res.data);
          setMsg("❌ Failed to load logs: unexpected server response");
          setLogs([]);
          setGroupedLogs([]);
          setLogTotal(null);
          return;
        }

        // Build flat logs and group by rollNo
        const flatLogs: LogRow[] = [];

        docs.forEach((doc: any) => {
          const baseRoll = doc.rollNo || "";
          const baseName = doc.studentName || doc.name || "";

          const logsArr =
            Array.isArray(doc.paymentLogs) && doc.paymentLogs.length
              ? doc.paymentLogs
              : [
                  {
                    createdAt: doc.lastUploadAt || null,
                    status: "",
                    beforeEstDue: doc.estDue || 0,
                    beforeMessDue: doc.messDue || 0,
                    amount: 0,
                    amtPaidEst: 0,
                    amtPaidMess: 0,
                    afterTotalDue: doc.totalDue || 0,
                    refNo: "",
                    note: "",
                    challanId: "",
                    appliedAt: null,
                  },
                ];

          logsArr.forEach((log: any) => {
            const paidEst = Number(log.amtPaidEst || 0);
            const paidMess = Number(log.amtPaidMess || 0);
            const sumPaid = paidEst + paidMess;
            const explicitAmount = Number(log.amount || 0);
            const paymentAmount = sumPaid > 0 ? sumPaid : explicitAmount;

            const rawStatus = (log.status || "").toString().toLowerCase();
            let displayStatus = rawStatus;
            if (rawStatus === "applied") displayStatus = "Credit Paid";
            else if (rawStatus === "pending") displayStatus = "Balance";
            else if (rawStatus)
              displayStatus =
                rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1);

            const lr: LogRow = {
              _id: log._id ? String(log._id) : "",
              rollNo: baseRoll,
              studentName: (log.studentName || baseName || "").toString(),
              refNo: log.refNo || "",
              challanId: log.challanId ? String(log.challanId) : "",
              status: rawStatus,
              createdAt: log.createdAt
                ? new Date(log.createdAt).toISOString()
                : "",
              appliedAt: log.appliedAt
                ? new Date(log.appliedAt).toISOString()
                : "",
              beforeEstDue: Number(log.beforeEstDue || 0),
              beforeMessDue: Number(log.beforeMessDue || 0),
              amtPaidEst: paidEst,
              amtPaidMess: paidMess,
              amount: explicitAmount,
              afterTotalDue: Number(log.afterTotalDue || 0),
              note: log.note || "",
              month: log.month ?? null,
              year: log.year ?? null,
              amtBilledEst: Number(log.amtBilledEst || 0),
              amtBilledMess: Number(log.amtBilledMess || 0),
              // UI helpers:
              displayStatus,
              displayAmount: paymentAmount,
              displayBalance: Number(log.afterTotalDue || 0),
            };

            flatLogs.push(lr);
          });
        });

        // Apply client filters on flatLogs (status + date + roll) — we've already applied roll server-side but re-filter
        let filteredFlat = flatLogs;

        if (logRollFilter) {
          const rf = logRollFilter.trim().toUpperCase();
          filteredFlat = filteredFlat.filter((r) =>
            (r.rollNo || "").toString().toUpperCase().includes(rf)
          );
        }

        if (logStatus) {
          const st = String(logStatus).trim().toLowerCase();
          filteredFlat = filteredFlat.filter(
            (r) => (r.status || "").toString().toLowerCase() === st
          );
        }

        const start = dateFilter.startDate
          ? new Date(dateFilter.startDate)
          : null;
        const end = dateFilter.endDate ? new Date(dateFilter.endDate) : null;
        if (end) end.setHours(23, 59, 59, 999);
        if (start || end) {
          const which =
            dateFilterType === "applied" ? "appliedAt" : "createdAt";
          filteredFlat = filteredFlat.filter((r) => {
            const dStr = (r as any)[which];
            if (!dStr) return false;
            const d = new Date(dStr);
            if (start && d < start) return false;
            if (end && d > end) return false;
            return true;
          });
        }

        // sort flat logs by createdAt desc
        filteredFlat.sort((a, b) => {
          const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tb - ta;
        });

        // Now rebuild grouping using filteredFlat
        const finalGroupMap = new Map<string, LogRow[]>();
        for (const lr of filteredFlat) {
          const key = lr.rollNo || "";
          if (!finalGroupMap.has(key)) finalGroupMap.set(key, []);
          finalGroupMap.get(key)!.push(lr);
        }

        // prev month/year for "Billed last month"
        const { month: prevMonth, year: prevYear } = getPrevMonthYear();

        // Convert finalGroupMap -> groupedRows
        const grouped: GroupedLogsRow[] = [];
        finalGroupMap.forEach((children, rollNo) => {
          // Find matching student for up-to-date totals (so parent reflects Student Dues)
          const student = students.find(
            (s) =>
              (s.rollNo || "").toString().toUpperCase() ===
              (rollNo || "").toString().toUpperCase()
          );
          const est = student
            ? Number(student.estDue || 0)
            : children[0]?.beforeEstDue ?? 0;
          const mess = student
            ? Number(student.messDue || 0)
            : children[0]?.beforeMessDue ?? 0;
          const total = student
            ? Number(student.totalDue || 0)
            : children[0]?.afterTotalDue ?? 0;

          // Sum of payments for this student's currently filtered logs
          const sumPaid = children.reduce(
            (acc, c) => acc + Number(c.displayAmount || 0),
            0
          );

          // Sum of payments in previous month (prefer log.month/year else infer from createdAt)
          const lastMonthSum = children.reduce((acc, c) => {
            const lm = c.month ?? null;
            const ly = c.year ?? null;
            if (lm != null && ly != null) {
              if (lm === prevMonth && ly === prevYear)
                return acc + Number(c.displayAmount || 0);
              return acc;
            }
            // fallback: infer from createdAt
            if (c.createdAt) {
              const d = new Date(c.createdAt);
              const m = d.getMonth() + 1;
              const y = d.getFullYear();
              if (m === prevMonth && y === prevYear)
                return acc + Number(c.displayAmount || 0);
            }
            return acc;
          }, 0);

          grouped.push({
            rollNo: rollNo,
            studentName: (children[0]?.studentName ||
              student?.studentName ||
              "") as string,
            amtPaid: sumPaid,
            billedLastMonth: lastMonthSum,
            estDue: est,
            messDue: mess,
            totalDue: total,
            children,
            expanded: false, // collapsed by default
          });
        });

        // Include students that had no logs in the filtered set (so admin can still expand)
        students.forEach((s) => {
          const roll = s.rollNo || "";
          if (!finalGroupMap.has(roll)) {
            // last month billed is zero because there are no logs in the filtered set
            grouped.push({
              rollNo: roll,
              studentName: s.studentName || "",
              amtPaid: 0,
              billedLastMonth: 0,
              estDue: Number(s.estDue ?? 0),
              messDue: Number(s.messDue ?? 0),
              totalDue: Number(s.totalDue ?? 0),
              children: [],
              expanded: false,
            });
          }
        });

        // Sort grouped by rollNo ascending
        grouped.sort((a, b) => (a.rollNo || "").localeCompare(b.rollNo || ""));

        // Apply pagination to grouped rows
        const totalGroups = grouped.length;
        const startIndex = (p - 1) * logPageSize;
        const pageGroups = grouped.slice(startIndex, startIndex + logPageSize);

        // Save states
        setLogs(filteredFlat); // flat logs for CSV/export
        setGroupedLogs(pageGroups);
        setLogTotal(totalGroups);
        setLogPage(p);
      } catch (err: unknown) {
        console.error("loadLogs error", err);
        setMsg(
          "❌ Failed to load logs: " +
            (err instanceof Error ? err.message : String(err))
        );
        setLogs([]);
        setGroupedLogs([]);
        setLogTotal(null);
      } finally {
        setLogsLoading(false);
      }
    },
    [
      logRollFilter,
      logPage,
      logPageSize,
      logStatus,
      dateFilter,
      dateFilterType,
      students,
    ]
  );

  // initial load
  useEffect(() => {
    loadStudents().catch(() => {});
    // loadLogs will re-run after students load because students is in the dependency array
    loadLogs({ page: 1 }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // uploading
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMsg("");
    setResp(null);

    if (!file) {
      setMsg("Please select a file before uploading.");
      return;
    }

    setLoading(true);
    const fd = new FormData();
    fd.append("file", file);

    try {
      const res: AxiosResponse<UploadResponse> = await axios.post(
        `${API_BASE_URL}/api/dues/upload`,
        fd,
        {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 60_000,
        }
      );

      setResp(res.data || null);
      setMsg(
        res.data?.success
          ? "✅ Upload successful"
          : `⚠️ ${res.data?.message || "Completed with warnings"}`
      );

      // refresh both students and logs to show the newly created/updated entries
      await loadStudents();
      await loadLogs({ page: 1 });
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const serverMsg =
          (err.response?.data as { error?: string } | undefined)?.error ??
          err.message ??
          "Axios error";
        setMsg("❌ Error (axios): " + serverMsg);
      } else if (err instanceof Error) {
        setMsg("❌ Error: " + err.message);
      } else {
        setMsg("❌ Unknown error: " + String(err));
      }
      setResp(null);
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setFile(null);
    setMsg("");
    setResp(null);
  };

  const downloadResponse = () => {
    if (!resp) return;
    const blob = new Blob([JSON.stringify(resp, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dues-upload-response-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // CSV export helpers (unchanged - logs export uses flat logs)
  const exportStudentsCSV = () => {
    const rows = [
      [
        "RollNo",
        "StudentName",
        "MessDue",
        "EstDue",
        "TotalDue",
        "Credit",
        "LastUploadBy",
        "LastUploadAt",
      ],
    ];
    for (const s of students) {
      rows.push([
        s.rollNo || "",
        s.studentName || "",
        String(s.messDue ?? 0),
        String(s.estDue ?? 0),
        String(s.totalDue ?? Number(s.messDue || 0) + Number(s.estDue || 0)),
        String(s.credit ?? 0),
        s.lastUploadBy || "",
        s.lastUploadAt ? new Date(s.lastUploadAt).toLocaleString() : "",
      ]);
    }
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dues_students_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportLogsCSV = () => {
    const rows = [
      [
        "RollNo",
        "StudentName",
        "Status",
        "RefNo",
        "ChallanId",
        "CreatedAt",
        "AppliedAt",
        "AmtPaidEst",
        "AmtPaidMess",
        "Amount",
        "BeforeEstDue",
        "BeforeMessDue",
        "AfterTotalDue",
        "Note",
        "Month",
        "Year",
      ],
    ];
    for (const r of logs) {
      rows.push([
        r.rollNo || "",
        r.studentName || "",
        r.status || "",
        r.refNo || "",
        r.challanId || "",
        r.createdAt || "",
        r.appliedAt || "",
        String(r.amtPaidEst ?? 0),
        String(r.amtPaidMess ?? 0),
        String(r.amount ?? 0),
        String(r.beforeEstDue ?? 0),
        String(r.beforeMessDue ?? 0),
        String(r.afterTotalDue ?? 0),
        r.note || "",
        String(r.month ?? ""),
        String(r.year ?? ""),
      ]);
    }
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dues_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // client-side filtered students with pagination
  const filteredStudents = students.filter((s) => {
    const q = (studentFilter || "").trim().toLowerCase();
    if (!q) return true;
    return (
      (s.rollNo || "").toLowerCase().includes(q) ||
      (s.studentName || "").toLowerCase().includes(q)
    );
  });
  const studentTotalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / studentPageSize)
  );
  useEffect(() => {
    if (studentPage > studentTotalPages) setStudentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentTotalPages]);
  const studentPageItems = filteredStudents.slice(
    (studentPage - 1) * studentPageSize,
    studentPage * studentPageSize
  );

  // logs pagination controls rely on groupedLogs (we store paginated groups in state)
  const logTotalPages = Math.max(
    1,
    Math.ceil((logTotal ?? groupedLogs.length) / logPageSize)
  );

  // Expand/collapse helpers
  const toggleExpand = (rollNo: string) => {
    setGroupedLogs((prev) =>
      prev.map((g) =>
        g.rollNo === rollNo ? { ...g, expanded: !g.expanded } : g
      )
    );
  };
  const expandAll = () => {
    setGroupedLogs((prev) => prev.map((g) => ({ ...g, expanded: true })));
  };
  const collapseAll = () => {
    setGroupedLogs((prev) => prev.map((g) => ({ ...g, expanded: false })));
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Header />
      <div className="card shadow-sm">
        <div className="card-header bg-secondary text-white d-flex align-items-center">
          <h2 className="h5 mb-0 me-3">
            <i className="bi bi-cloud-upload me-2"></i> Upload Hostel Fee Dues
          </h2>

          <div className="btn-group ms-auto">
            <button
              className={`btn btn-sm ${
                activeTab === "students" ? "btn-light" : "btn-outline-light"
              }`}
              onClick={() => setActiveTab("students")}
            >
              Students
            </button>
            <button
              className={`btn btn-sm ${
                activeTab === "logs" ? "btn-light" : "btn-outline-light"
              }`}
              onClick={() => setActiveTab("logs")}
            >
              Payment Logs
            </button>
          </div>
        </div>

        <div className="card-body">
          {/* Upload section */}
          <form onSubmit={submit}>
            <div className="mb-4">
              <div
                onDragOver={(ev) => {
                  ev.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`border rounded p-4 text-center ${
                  dragOver
                    ? "border-primary bg-light"
                    : "border-dashed border-secondary bg-light bg-opacity-50"
                }`}
                role="button"
                aria-label="Drop file here or click to browse"
                onClick={() => {
                  const el = document.getElementById(
                    "dues-file-input"
                  ) as HTMLInputElement | null;
                  el?.click();
                }}
              >
                <div className="mb-3">
                  <i className="bi bi-cloud-arrow-up display-4 text-muted"></i>
                </div>

                {file ? (
                  <div>
                    <p className="mb-1">
                      <strong>{file.name}</strong>
                    </p>
                    <p className="text-muted small mb-2">
                      ({humanFileSize(file.size)})
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        clear();
                      }}
                      className="btn btn-sm btn-outline-danger"
                      title="Remove file"
                    >
                      <i className="bi bi-x-circle me-1"></i> Remove
                    </button>
                  </div>
                ) : (
                  <div>
                    <p className="mb-1">
                      Drag & drop a file here or click to browse
                    </p>
                    <p className="text-muted small">
                      Supports .csv, .xlsx, .xls files
                    </p>
                  </div>
                )}
              </div>

              <input
                id="dues-file-input"
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileChange}
                className="d-none"
              />

              <div className="form-text mt-2">
                First sheet will be used. Columns: Admission.No / Name /
                Mess-Dues / Estab-Dues
              </div>
            </div>

            <div className="d-flex align-items-center gap-2 flex-wrap">
              <button
                type="submit"
                disabled={!file || loading}
                className="btn btn-primary d-flex align-items-center"
              >
                {loading ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                    ></span>{" "}
                    Uploading...
                  </>
                ) : (
                  <>
                    <i className="bi bi-cloud-upload me-2"></i> Upload
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={clear}
                className="btn btn-outline-secondary"
                disabled={!file}
              >
                Clear
              </button>

              <div className="ms-auto d-flex gap-2">
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => {
                    if (activeTab === "students") exportStudentsCSV();
                    else exportLogsCSV();
                  }}
                  type="button"
                >
                  <i className="bi bi-download me-1"></i> Export{" "}
                  {activeTab === "students" ? "Students CSV" : "Logs CSV"}
                </button>
                <button
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => {
                    loadStudents().catch(() => {});
                    loadLogs({ page: 1 }).catch(() => {});
                  }}
                  type="button"
                >
                  <i className="bi bi-arrow-repeat me-1"></i> Refresh All
                </button>
              </div>
            </div>
          </form>

          {msg && (
            <div
              className={`alert mt-4 ${
                msg.startsWith("✅")
                  ? "alert-success"
                  : msg.startsWith("❌")
                  ? "alert-danger"
                  : "alert-warning"
              }`}
            >
              {msg}
            </div>
          )}

          {resp && (
            <div className="card mt-4">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h5 className="mb-0">Server Response</h5>
                <div className="btn-group">
                  <button
                    onClick={downloadResponse}
                    className="btn btn-sm btn-outline-secondary"
                  >
                    <i className="bi bi-download me-1"></i> JSON
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        JSON.stringify(resp, null, 2)
                      );
                    }}
                    className="btn btn-sm btn-outline-secondary"
                  >
                    <i className="bi bi-clipboard me-1"></i> Copy
                  </button>
                </div>
              </div>

              <div className="card-body">
                <p>
                  Processed rows:{" "}
                  <strong>
                    {resp.processedCount ?? resp.processedRows ?? "—"}
                  </strong>
                </p>
                {Array.isArray(resp.errors) && resp.errors.length > 0 ? (
                  <div className="mt-3">
                    <h6>Errors</h6>
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered">
                        <thead className="table-light">
                          <tr>
                            <th>Row</th>
                            <th>Reason</th>
                          </tr>
                        </thead>
                        <tbody>
                          {resp.errors!.map((er, idx) => (
                            <tr key={idx}>
                              <td>{er.row ?? er.index ?? "-"}</td>
                              <td>{er.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="alert alert-info mb-0">
                    No errors reported.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- Students Tab ---------- */}
          {activeTab === "students" && (
            <div className="card mt-4">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h5 className="mb-0">Student Dues</h5>
                <span className="badge bg-secondary">
                  {students.length} students
                </span>
              </div>

              <div className="card-body">
                <div className="row mb-3">
                  <div className="col-md-6">
                    <div className="input-group mb-2">
                      <span className="input-group-text">
                        <i className="bi bi-search"></i>
                      </span>
                      <input
                        className="form-control"
                        placeholder="Filter by rollNo or name"
                        value={studentFilter}
                        onChange={(e) => {
                          setStudentFilter(e.target.value);
                          setStudentPage(1);
                        }}
                      />
                    </div>
                  </div>
                  <div className="col-md-6 d-flex justify-content-end">
                    <button
                      className="btn btn-outline-secondary me-2"
                      onClick={() => {
                        setStudentFilter("");
                        setStudentPage(1);
                      }}
                    >
                      Reset Filter
                    </button>
                    <button
                      className="btn btn-outline-primary"
                      onClick={loadStudents}
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-striped table-hover table-sm">
                    <thead>
                      <tr>
                        <th>RollNo</th>
                        <th>Student</th>
                        <th>Mess Due</th>
                        <th>Est Due</th>
                        <th>Total Due</th>
                        <th>Credit</th>
                        <th>LastUpload</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentsLoading ? (
                        <tr>
                          <td colSpan={7} className="text-center py-4">
                            <div
                              className="spinner-border spinner-border-sm me-2"
                              role="status"
                            ></div>{" "}
                            Loading students...
                          </td>
                        </tr>
                      ) : studentPageItems.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="text-center py-4 text-muted"
                          >
                            No students found
                          </td>
                        </tr>
                      ) : (
                        studentPageItems.map((s, idx) => (
                          <tr key={s._id || `${s.rollNo}-${idx}`}>
                            <td>{s.rollNo}</td>
                            <td>{s.studentName || "-"}</td>
                            <td
                              style={{
                                color:
                                  s.messDue && s.messDue > 0 ? "red" : "green",
                              }}
                            >
                              ₹{s.messDue ?? 0}
                            </td>
                            <td
                              style={{
                                color:
                                  s.estDue && s.estDue > 0 ? "red" : "green",
                              }}
                            >
                              ₹{s.estDue ?? 0}
                            </td>
                            <td
                              style={{
                                fontWeight: 700,
                                color:
                                  s.totalDue && s.totalDue > 0
                                    ? "red"
                                    : "green",
                              }}
                            >
                              ₹
                              {s.totalDue ??
                                Number(s.messDue || 0) + Number(s.estDue || 0)}
                            </td>
                            <td>₹{s.credit ?? 0}</td>
                            <td>
                              {s.lastUploadAt
                                ? new Date(s.lastUploadAt).toLocaleString()
                                : ""}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="d-flex justify-content-between align-items-center mt-2">
                  <div>
                    <small className="text-muted">
                      Page {studentPage} of {studentTotalPages}
                    </small>
                  </div>
                  <div>
                    <button
                      className="btn btn-sm btn-outline-primary me-1"
                      onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                      disabled={studentPage === 1}
                    >
                      Prev
                    </button>
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() =>
                        setStudentPage((p) =>
                          Math.min(studentTotalPages, p + 1)
                        )
                      }
                      disabled={studentPage === studentTotalPages}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ---------- Logs Tab (grouped by student) ---------- */}
          {activeTab === "logs" && (
            <div className="card mt-4">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h5 className="mb-0">Payment Logs</h5>
                <div className="d-flex align-items-center gap-2">
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    onClick={expandAll}
                  >
                    Expand all
                  </button>
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    onClick={collapseAll}
                  >
                    Collapse all
                  </button>
                  <span className="badge bg-secondary">
                    {logTotal ?? groupedLogs.length} logs
                  </span>
                </div>
              </div>

              <div className="card-body">
                <div className="row mb-3">
                  <div className="col-md-3 mb-2">
                    <div className="input-group">
                      <span className="input-group-text">
                        <i className="bi bi-search"></i>
                      </span>
                      <input
                        className="form-control"
                        placeholder="Filter by rollNo (e.g. 23191A0509)"
                        value={logRollFilter}
                        onChange={(e) => {
                          setLogRollFilter(e.target.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            loadLogs({ page: 1 });
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className="col-md-2 mb-2">
                    <select
                      className="form-select"
                      value={logStatus}
                      onChange={(e) => setLogStatus(e.target.value)}
                    >
                      <option value="">All status</option>
                      <option value="pending">pending</option>
                      <option value="applied">applied</option>
                      <option value="billed">billed</option>
                      <option value="reversed">reversed</option>
                    </select>
                  </div>

                  <div className="col-md-2 mb-2">
                    <select
                      className="form-select"
                      name="dateFilterType"
                      value={dateFilterType}
                      onChange={(e) =>
                        setDateFilterType(
                          e.target.value as "created" | "applied"
                        )
                      }
                    >
                      <option value="created">Created Date</option>
                      <option value="applied">Applied Date</option>
                    </select>
                  </div>

                  <div className="col-md-2 mb-2">
                    <input
                      type="date"
                      className="form-control"
                      name="startDate"
                      value={dateFilter.startDate}
                      onChange={(e) =>
                        setDateFilter((prev) => ({
                          ...prev,
                          startDate: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="col-md-2 mb-2">
                    <input
                      type="date"
                      className="form-control"
                      name="endDate"
                      value={dateFilter.endDate}
                      onChange={(e) =>
                        setDateFilter((prev) => ({
                          ...prev,
                          endDate: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="col-md-1 mb-2 d-flex gap-1">
                    <button
                      className="btn btn-outline-primary"
                      onClick={() => loadLogs({ page: 1 })}
                    >
                      Apply
                    </button>
                    <button
                      className="btn btn-outline-secondary"
                      onClick={() => {
                        setLogRollFilter("");
                        setLogStatus("");
                        setDateFilter({ startDate: "", endDate: "" });
                        loadLogs({ page: 1 });
                      }}
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-striped table-hover table-sm">
                    <thead>
                      <tr>
                        <th style={{ width: 36 }}></th>
                        <th>RollNo</th>
                        <th>Student</th>
                        <th>Amt Paid</th>
                        <th>Billed (last month)</th>
                        <th>Est-Due</th>
                        <th>Mess-Due</th>
                        <th>Balance</th>
                        <th>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logsLoading ? (
                        <tr>
                          <td colSpan={9} className="text-center py-4">
                            <div
                              className="spinner-border spinner-border-sm me-2"
                              role="status"
                            ></div>{" "}
                            Loading logs...
                          </td>
                        </tr>
                      ) : groupedLogs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={9}
                            className="text-center py-4 text-muted"
                          >
                            No logs found
                          </td>
                        </tr>
                      ) : (
                        groupedLogs.map((g) => (
                          <React.Fragment key={g.rollNo}>
                            {/* Parent row */}
                            <tr>
                              <td>
                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  onClick={() => toggleExpand(g.rollNo)}
                                  type="button"
                                  aria-label={
                                    g.expanded ? "Collapse" : "Expand"
                                  }
                                >
                                  {g.expanded ? "−" : "+"}
                                </button>
                              </td>
                              <td style={{ fontWeight: 700 }}>{g.rollNo}</td>
                              <td>{g.studentName || "-"}</td>
                              <td>₹{g.amtPaid ?? 0}</td>
                              <td>₹{g.billedLastMonth ?? 0}</td>
                              <td>₹{g.estDue ?? "—"}</td>
                              <td>₹{g.messDue ?? "—"}</td>
                              <td
                                style={{
                                  color: g.totalDue > 0 ? "red" : "green",
                                  fontWeight: 700,
                                }}
                              >
                                ₹{g.totalDue ?? 0}
                              </td>
                              <td></td>
                            </tr>

                            {/* Child rows (logs) */}
                            {g.expanded && g.children.length > 0 && (
                              <tr>
                                <td colSpan={9} className="p-0 border-0">
                                  <div className="table-responsive">
                                    <table className="table table-borderless table-sm mb-0">
                                      <thead>
                                        <tr className="text-muted small">
                                          <th style={{ width: 120 }}>Status</th>
                                          <th>RefNo / Challan</th>
                                          <th>CreatedAt</th>
                                          <th>AppliedAt</th>
                                          <th>Est-Due</th>
                                          <th>Mess-Due</th>
                                          <th>LastMntEstAmt</th> {/* NEW */}
                                          <th>LastMntMessAmt</th> {/* NEW */}
                                          <th>AmtPaidEst</th>
                                          <th>AmtPaidMess</th>
                                          <th>AmountPaid</th>
                                          <th>Total-Due</th>
                                          <th style={{ width: 180 }}>Note</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {g.children.map((r) => (
                                          <tr
                                            key={
                                              r._id ||
                                              `${g.rollNo}-${r.createdAt}`
                                            }
                                          >
                                            <td>
                                              <span
                                                className={`badge ${
                                                  r.status === "applied"
                                                    ? "bg-success"
                                                    : r.status === "pending"
                                                    ? "bg-warning"
                                                    : r.status === "billed"
                                                    ? "bg-info"
                                                    : r.status === "reversed"
                                                    ? "bg-danger"
                                                    : "bg-secondary"
                                                }`}
                                              >
                                                {r.displayStatus ??
                                                  r.status ??
                                                  ""}
                                              </span>
                                            </td>
                                            <td>
                                              <div>{r.refNo || "—"}</div>
                                              {r.challanId ? (
                                                <div
                                                  style={{ fontSize: 12 }}
                                                  className="text-muted"
                                                >
                                                  #{r.challanId}
                                                </div>
                                              ) : null}
                                            </td>
                                            <td>
                                              {r.createdAt
                                                ? new Date(
                                                    r.createdAt
                                                  ).toLocaleString()
                                                : ""}
                                            </td>
                                            <td>
                                              {r.appliedAt
                                                ? new Date(
                                                    r.appliedAt
                                                  ).toLocaleString()
                                                : ""}
                                            </td>
                                            <td>₹{r.beforeEstDue ?? 0}</td>
                                            <td>₹{r.beforeMessDue ?? 0}</td>
                                            <td>₹{r.amtBilledEst ?? 0}</td>{" "}
                                            {/* NEW */}
                                            <td>
                                              ₹{r.amtBilledMess ?? 0}
                                            </td>{" "}
                                            {/* NEW */}
                                            <td>₹{r.amtPaidEst ?? 0}</td>
                                            <td>₹{r.amtPaidMess ?? 0}</td>
                                            <td>
                                              ₹
                                              {r.displayAmount ?? r.amount ?? 0}
                                            </td>
                                            <td>₹{r.afterTotalDue ?? 0}</td>
                                            <td style={{ maxWidth: 180 }}>
                                              {r.note}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}

                            {/* If expanded but no children, show a small empty message row */}
                            {g.expanded && g.children.length === 0 && (
                              <tr>
                                <td
                                  colSpan={9}
                                  className="text-center small text-muted py-2"
                                >
                                  No logs for this student
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="d-flex justify-content-between align-items-center mt-2">
                  <div>
                    <small className="text-muted">
                      Page {logPage} of {logTotalPages}
                    </small>
                  </div>
                  <div>
                    <button
                      className="btn btn-sm btn-outline-primary me-1"
                      onClick={() => {
                        if (logPage > 1) {
                          loadLogs({ page: logPage - 1 });
                        }
                      }}
                      disabled={logPage === 1}
                    >
                      Prev
                    </button>
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => {
                        if (logPage < logTotalPages) {
                          loadLogs({ page: logPage + 1 });
                        }
                      }}
                      disabled={logPage >= logTotalPages}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
