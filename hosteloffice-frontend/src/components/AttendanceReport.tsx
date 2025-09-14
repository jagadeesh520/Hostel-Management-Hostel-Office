// AttendanceReport.tsx
import React, { useState } from "react";
import { API_BASE_URL } from "../config";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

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
        <p className="mb-0">© {new Date().getFullYear()} Hostel Management System. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default function AttendanceReport() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [block, setBlock] = useState("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<any[]>([]);

  async function fetchReport() {
    if (!startDate || !endDate) {
      alert("Please select start and end dates");
      return;
    }
    setLoading(true);
    try {
      const url = new URL(`${API_BASE_URL}/api/attendance/report`);
      url.searchParams.set("startDate", startDate);
      url.searchParams.set("endDate", endDate);
      if (block) url.searchParams.set("block", block);

      const res = await fetch(url.toString());
      const data = await res.json();
      setReport(data);
    } catch (err) {
      console.error("fetchReport error", err);
      alert("Failed to load report");
    } finally {
      setLoading(false);
    }
  }

  function downloadExcel() {
    const ws = XLSX.utils.json_to_sheet(report);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendance Report");
    const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([excelBuffer], { type: "application/octet-stream" });
    saveAs(blob, `attendance_report_${startDate}_to_${endDate}.xlsx`);
  }

  return (
    <div className="d-flex flex-column min-vh-100">
      <Header />
      
      <main className="container-fluid flex-grow-1 py-4 bg-light">
        {/* Page header */}
        <div className="mb-4 text-center">
          <h2 className="fw-bold">📊 Attendance Report</h2>
          <p className="text-muted">
            Generate and download attendance summary for a selected date range.
          </p>
        </div>

        {/* Filters card */}
        <div className="card shadow-sm mb-4 mx-auto" style={{ maxWidth: '1200px' }}>
          <div className="card-body">
            <h5 className="card-title mb-3">Filter Options</h5>
            <div className="row g-3">
              <div className="col-md-3">
                <label className="form-label">Start Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label">End Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label">Block (optional)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Godavari / Krishna"
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                />
              </div>
              <div className="col-md-3 d-flex align-items-end">
                <button
                  className="btn btn-primary w-100"
                  onClick={fetchReport}
                  disabled={loading}
                >
                  {loading ? (
                    <span className="spinner-border spinner-border-sm me-2"></span>
                  ) : (
                    "Generate Report"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Report card */}
        {report.length > 0 && (
          <div className="card shadow-sm mx-auto" style={{ maxWidth: '1200px' }}>
            <div className="card-body">
              <h5 className="card-title mb-3">Report Results</h5>
              <div className="table-responsive">
                <table className="table table-bordered table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Roll No</th>
                      <th>Student Name</th>
                      <th>Room No</th>
                      <th>Block</th>
                      <th className="text-success">Present</th>
                      <th className="text-danger">Absent</th>
                      <th className="text-warning">Leave</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.map((r) => (
                      <tr key={r.studentId}>
                        <td>{r.rollNo}</td>
                        <td>{r.studentName}</td>
                        <td>{r.roomNo}</td>
                        <td>{r.blockName}</td>
                        <td className="text-success fw-bold">{r.present}</td>
                        <td className="text-danger fw-bold">{r.absent}</td>
                        <td className="text-warning fw-bold">{r.leave}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button className="btn btn-success mt-3" onClick={downloadExcel}>
                ⬇️ Download Excel
              </button>
            </div>
          </div>
        )}

        {/* No data message */}
        {!loading && report.length === 0 && (
          <div className="alert alert-info mt-3 mx-auto" style={{ maxWidth: '1200px' }}>
            No report generated yet. Please select filters and click{" "}
            <b>Generate Report</b>.
          </div>
        )}
      </main>
      
      <Footer />
    </div>
  );
}