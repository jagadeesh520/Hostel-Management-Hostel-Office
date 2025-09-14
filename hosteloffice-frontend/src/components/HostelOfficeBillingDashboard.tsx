// src/components/HostelOfficeDashboard.tsx
import React, { useEffect, useRef, useState, type JSX } from "react";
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
        <p className="mb-0">© {new Date().getFullYear()} Hostel Management System. All rights reserved.</p>
      </div>
    </footer>
  );
};

type Challan = {
  _id: string;
  refNo?: string;
  rollNo?: string;
  fields?: Record<string, any>;
  status?: "pending" | "approved" | "rejected" | string;
  createdAt?: string;
  approvedAt?: string;
};

type UploadResult = {
  ok: boolean;
  json?: {
    parsedCount: number;
    matched: Array<{ ref: string; id?: string; rollNo?: string; status?: string }>;
    notFound: string[];
  };
  error?: string;
};

export default function HostelOfficeDashboard(): JSX.Element {
  const [challans, setChallans] = useState<Challan[]>([]);
  const [loading, setLoading] = useState(false);

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(0);
  const [limit, setLimit] = useState<number>(25);
  const [total, setTotal] = useState<number | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);

  const [validating, setValidating] = useState(false);
  const [validateProgress, setValidateProgress] = useState<{ total: number; done: number; errors: number }>({
    total: 0,
    done: 0,
    errors: 0,
  });

  const [viewPdfId, setViewPdfId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchChallans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, page, limit]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim().length > 0) {
        fetchChallans({ rollNo: search.trim(), status: statusFilter });
      } else {
        fetchChallans({ status: statusFilter });
      }
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function fetchChallans(opts: { rollNo?: string; status?: string } = {}) {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      q.set("limit", String(limit));
      q.set("skip", String(page * limit));
      if (opts.status || statusFilter) q.set("status", opts.status || statusFilter);
      if (opts.rollNo) q.set("rollNo", opts.rollNo);

      const url = `${API_BASE_URL}/api/challans?${q.toString()}`;
      const res = await fetch(url);

      if (!res.ok) {
        const body = await res.text();
        console.error("fetchChallans non-OK response", res.status, url, body.slice(0, 800));
        setChallans([]);
        setTotal(null);
        return;
      }

      const xTotal = res.headers.get("x-total-count");
      if (xTotal) {
        const n = parseInt(xTotal, 10);
        if (!Number.isNaN(n)) setTotal(n);
      } else {
        setTotal(null);
      }

      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!ct.includes("application/json")) {
        const body = await res.text();
        console.error("fetchChallans expected JSON but got", ct, "body:", body.slice(0, 800));
        setChallans([]);
        setTotal(null);
        return;
      }

      const data: Challan[] = await res.json();
      setChallans(data);
      if (xTotal === null) setTotal(data.length);
    } catch (err) {
      console.error("fetchChallans error", err);
      setChallans([]);
      setTotal(null);
    } finally {
      setLoading(false);
    }
  }

  // Approve single challan
  async function handleApprove(id: string) {
    if (!confirm("Mark this challan as APPROVED?")) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/challans/${id}/approve`, { method: "PATCH" });
      if (!res.ok) {
        const body = await res.text();
        console.error("handleApprove backend error", res.status, body.slice(0, 800));
        alert("Approve failed. See console for details.");
        return;
      }
      setChallans((prev) => prev.map((c) => (c._id === id ? { ...c, status: "approved", approvedAt: new Date().toISOString() } : c)));
    } catch (err) {
      console.error("handleApprove exception", err);
      alert("Approve failed. See console for details.");
    }
  }

  // Safer upload
  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    setUploadResult(null);
    setUploadFileName(f.name);

    const form = new FormData();
    form.append("file", f);

    try {
      const url = `${API_BASE_URL}/api/adminSbiUpload/upload-sbi-statement`;
      const res = await fetch(url, { method: "POST", body: form });

      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (ct.includes("application/json")) {
        const parsed = await res.json();
        if (!res.ok) {
          setUploadResult({ ok: false, error: parsed?.error || `Upload failed (${res.status})` });
          return;
        }
        setUploadResult({ ok: true, json: parsed });
        await fetchChallans();
        return;
      }

      const txt = await res.text();
      console.error("upload returned non-json:", ct, txt.slice(0, 800));
      if (!res.ok) {
        setUploadResult({ ok: false, error: `Upload returned ${res.status} ${res.statusText} (see console)` });
        return;
      }
      setUploadResult({ ok: true, json: { parsedCount: 0, matched: [], notFound: [] } });
      await fetchChallans();
    } catch (err: any) {
      console.error("handleFileUpload exception", err);
      setUploadResult({ ok: false, error: err?.message ?? String(err) });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  // Bulk validate matched refs
  async function handleValidate() {
    if (!uploadResult || !uploadResult.ok || !uploadResult.json) {
      alert("No parsed matched references available. Upload a statement first.");
      return;
    }
    const matched = uploadResult.json.matched || [];
    if (matched.length === 0) {
      alert("No matched references to validate.");
      return;
    }
    if (!confirm(`Approve ${matched.length} matched references?`)) return;

    setValidating(true);
    setValidateProgress({ total: matched.length, done: 0, errors: 0 });

    for (let i = 0; i < matched.length; i++) {
      const entry = matched[i];
      const id = entry.id;
      if (!id) {
        setValidateProgress((p) => ({ ...p, done: p.done + 1, errors: p.errors + 1 }));
        continue;
      }
      try {
        const res = await fetch(`${API_BASE_URL}/api/challans/${id}/approve`, { method: "PATCH" });
        if (!res.ok) {
          const body = await res.text();
          console.error("bulk approve error", id, res.status, body.slice(0, 800));
          setValidateProgress((p) => ({ ...p, done: p.done + 1, errors: p.errors + 1 }));
          continue;
        }
        setChallans((prev) => prev.map((c) => (c._id === id ? { ...c, status: "approved", approvedAt: new Date().toISOString() } : c)));
        setValidateProgress((p) => ({ ...p, done: p.done + 1 }));
      } catch (err) {
        console.error("bulk approve exception", id, err);
        setValidateProgress((p) => ({ ...p, done: p.done + 1, errors: p.errors + 1 }));
      }
    }

    setValidating(false);
    await fetchChallans();
    alert(`Validation finished — ${validateProgress.done}/${validateProgress.total} processed, ${validateProgress.errors} errors.`);
  }

  function formatDate(iso?: string) {
    return iso ? new Date(iso).toLocaleString() : "-";
  }

  const smallMuted = "small text-muted";

  // --- Download helpers ---

  // 1) server CSV (recommended) - opens the backend export endpoint so browser downloads CSV
  function downloadApprovedCsvFromServer() {
    const url = `${API_BASE_URL}/api/challans/export?status=approved`;
    window.open(url, "_blank");
  }

  // 2) XLSX client-side (requires `xlsx` and `file-saver` packages)
  async function downloadApprovedXlsx() {
    try {
      // dynamic import so app still runs if not installed
      const XLSX = (await import("xlsx")).default || (await import("xlsx"));
      const { saveAs } = await import("file-saver");

      // fetch all approved challans (increase limit if needed)
      const q = new URLSearchParams({ status: "approved", limit: String(10000), skip: "0" });
      const res = await fetch(`${API_BASE_URL}/api/challans?${q.toString()}`);
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || res.statusText);
      }
      const rows: Challan[] = await res.json();
      if (!rows || rows.length === 0) {
        alert("No approved challans found.");
        return;
      }

      const wsData: any[] = [
        [
          "RefNo",
          "RollNo",
          "StudentName",
          "FatherName",
          "Course",
          "Branch",
          "YearOfStudy",
          "Category",
          "Amount",
          "NoOfMonths",
          "MonthlyMessFee",
          "Mobile",
          "Email",
          "Status",
          "UploadedAt",
          "ApprovedAt",
        ],
      ];

      for (const c of rows) {
        const f = c.fields || {};
        wsData.push([
          c.refNo || f.refNo || "",
          c.rollNo || f.rollNo || "",
          f.studentName || "",
          f.fatherName || "",
          f.course || "",
          f.branch || "",
          f.yearOfStudy || "",
          f.category || "",
          f.amount || "",
          f.noOfMonths || "",
          f.monthlyMessFee || "",
          f.mobile || "",
          f.email || "",
          c.status || "",
          c.createdAt || "",
          c.approvedAt || "",
        ]);
      }

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Approved");
      const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const blob = new Blob([wbout], { type: "application/octet-stream" });
      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      saveAs(blob, `approved_challans_${ts}.xlsx`);
    } catch (err: any) {
      console.error("downloadApprovedXlsx failed", err);
      if ((err && err.code === "ERR_MODULE_NOT_FOUND") || /Cannot find module|Cannot resolve module|not installed/i.test(err.message || "")) {
        alert("To enable XLSX download install dependencies:\n\nnpm install xlsx file-saver\n\nThen rebuild/restart your frontend.");
      } else {
        alert("Download failed: " + (err?.message ?? String(err)));
      }
    }
  }

  return (
    <div className="d-flex flex-column min-vh-100">
      <Header />
      
      <main className="container-fluid flex-grow-1 py-4 bg-light">
        {/* Header */}
        <div className="mb-4 d-flex align-items-start gap-3 px-4">
          <div>
            <h2 className="h4 mb-1">Hostel Office — Challans</h2>
            <p className="text-muted mb-0">Upload SBI statements and validate student payments.</p>
          </div>

          <div className="ms-auto d-flex gap-2">
            <button className="btn btn-outline-primary" onClick={downloadApprovedCsvFromServer}>
              Download Approved (CSV)
            </button>
            <button className="btn btn-primary" onClick={downloadApprovedXlsx}>
              Download Approved (.xlsx)
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="card mb-3 mx-4">
          <div className="card-body">
            <div className="row gx-3 gy-2 align-items-center">
              <div className="col-xl-5 col-lg-6 col-md-12">
                <label className="form-label mb-1">Search by Roll / Ref</label>
                <input className="form-control" placeholder="23191A0509 or DUO2005395" onChange={(e) => setSearch(e.target.value)} />
              </div>

              <div className="col-xl-2 col-lg-3 col-md-6">
                <label className="form-label mb-1">Status filter</label>
                <select className="form-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
                  <option value="">All</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div className="col-xl-5 col-lg-12 col-md-12">
                <label className="form-label mb-1">Upload SBI Statement (txt/csv/pdf)</label>
                <div className="d-flex align-items-center gap-2">
                  <label className={`btn ${uploading ? "btn-secondary" : "btn-primary"} mb-0`}>
                    {uploading ? "Uploading..." : "Choose file"}
                    <input ref={fileRef} type="file" accept=".txt,.csv,.pdf" onChange={handleFileUpload} hidden />
                  </label>

                  <div style={{ minWidth: 260 }}>
                    <div className="small">{uploadFileName || <span className="text-muted">No file chosen</span>}</div>
                    {uploadResult && uploadResult.ok && (
                      <div className="small text-success">
                        Parsed: {uploadResult.json?.parsedCount ?? 0} — Matched {uploadResult.json?.matched?.length ?? 0} — Not found{" "}
                        {uploadResult.json?.notFound?.length ?? 0}
                      </div>
                    )}
                    {uploadResult && !uploadResult.ok && <div className="small text-danger">Upload error: {uploadResult.error}</div>}
                  </div>

                  <div className="ms-auto d-flex gap-2">
                    <button className="btn btn-success" onClick={handleValidate} disabled={validating || !uploadResult?.ok}>
                      {validating ? `Validating ${validateProgress.done}/${validateProgress.total}` : "Validate matched"}
                    </button>
                    <button className="btn btn-outline-secondary" onClick={() => { setUploadResult(null); setUploadFileName(null); }}>
                      Clear
                    </button>
                  </div>
                </div>
                <div className="form-text">The system will try to extract reference numbers and match existing challans.</div>
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="card mb-3 mx-4">
          <div className="card-body p-0">
            <div className="table-responsive w-100">
              <table className="table table-striped table-hover table-sm mb-0 w-100">
                <thead className="table-light">
                  <tr>
                    <th>Ref No</th>
                    <th>Roll</th>
                    <th>Student</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Months</th>
                    <th>Status</th>
                    <th>Uploaded</th>
                    <th style={{ width: 180 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={9} className="text-center py-4 text-muted">Loading...</td>
                    </tr>
                  )}

                  {!loading && challans.length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center py-4 text-muted">No records found</td>
                    </tr>
                  )}

                  {challans.map((c) => (
                    <tr key={c._id}>
                      <td>{c.refNo || c.fields?.refNo || "-"}</td>
                      <td>{c.rollNo || c.fields?.rollNo || "-"}</td>
                      <td>
                        <div className="fw-semibold">{c.fields?.studentName || "-"}</div>
                        <div className={smallMuted}>{c.fields?.fatherName || ""}</div>
                      </td>
                      <td>{c.fields?.category || "-"}</td>
                      <td>{c.fields?.amount || "-"}</td>
                      <td>{c.fields?.noOfMonths || c.fields?.monthlyMessFee || "-"}</td>
                      <td>
                        <span className={`badge ${c.status === "approved" ? "bg-success" : c.status === "pending" ? "bg-warning text-dark" : "bg-danger"}`}>
                          {c.status}
                        </span>
                      </td>
                      <td>{formatDate(c.createdAt)}</td>
                      <td>
                        <div className="d-flex gap-2">
                          <button className="btn btn-sm btn-outline-primary" onClick={() => setViewPdfId(c._id)}>View</button>
                          {c.status !== "approved" && <button className="btn btn-sm btn-success" onClick={() => handleApprove(c._id)}>Approve</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Pagination */}
        <div className="d-flex align-items-center justify-content-between mb-3 px-4">
          <div>
            <button className="btn btn-outline-secondary me-2" onClick={() => page > 0 && setPage((p) => p - 1)}>Prev</button>
            <button className="btn btn-outline-secondary" onClick={() => setPage((p) => p + 1)}>Next</button>
            <span className="ms-3 text-muted">Page {page + 1}</span>
            <span className="ms-3 text-muted">• Total: {total ?? challans.length}</span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <label className="mb-0 me-1">Rows</label>
            <select className="form-select form-select-sm w-auto" value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(0); }}>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </main>
      
      <Footer />

      {/* PDF Modal */}
      {viewPdfId && (
        <div className="modal d-block" tabIndex={-1} role="dialog" style={{ backgroundColor: "rgba(0,0,0,0.6)", zIndex: 9999 }} onClick={() => setViewPdfId(null)}>
          <div className="modal-dialog modal-xl modal-dialog-centered" role="document" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Preview Challan — {viewPdfId}</h5>
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setViewPdfId(null)}></button>
              </div>
              <div className="modal-body p-0" style={{ height: "80vh" }}>
                <iframe title="challan-preview" src={`${API_BASE_URL}/api/uploadChallan/file/${viewPdfId}`} style={{ width: "100%", height: "100%", border: 0 }} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}