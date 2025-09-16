import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Table,
  Alert,
  Spinner,
  Form,
  Modal,
  Image,
  Badge,
  InputGroup,
  Tooltip,
  OverlayTrigger
} from "react-bootstrap";
import {
  Upload,
  Download,
  Camera,
  ArrowClockwise,
  Pencil,
  Filter,
  CheckCircle,
  XCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDoubleLeft,
  ChevronDoubleRight,
} from "react-bootstrap-icons";
import { API_BASE_URL } from "../config";
import Header from "./common/Header";

type Student = {
  _id: string;
  "College Name"?: string;
  studentName?: string;
  "Student Name"?: string;
  Gender?: string;
  rollNo?: string;
  "Roll No"?: string;
  Year?: string;
  year?: string;
  "Room No"?: string;
  roomNo?: string;
  "Block Name"?: string;
  blockName?: string;
  Address?: string;
  "Student Phone"?: string;
  studentPhone?: string;
  "Parent Phone"?: string;
  parentPhone?: string;
  faceImages?: string[]; // server URLs (may be relative)
  isCompleted?: boolean;
};

function parseJwtPayload(token: string | null) {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const b = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b + "=".repeat((4 - (b.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    return payload;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Failed to parse JWT payload", e);
    return null;
  }
}

export default function StudentUploadManage(): JSX.Element {
  // ---------------- Auth helpers ----------------
  const getStoredToken = () => {
    const keys = ["authToken", "adminToken", "token"];
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v) return v;
    }
    for (const k of keys) {
      const v = sessionStorage.getItem(k);
      if (v) return v;
    }
    return null;
  };

  const [token, setToken] = useState<string | null>(() => getStoredToken());

  // decode token payload
  const payload = useMemo(() => {
    const p = parseJwtPayload(token);
    // eslint-disable-next-line no-console
    console.log("Decoded token payload:", p);
    return p;
  }, [token]);

  const role = (payload?.role || payload?.roles || payload?.roleName || "")?.toString().toLowerCase() || "";
  const assignedBlock = (payload?.assignedBlock || payload?.block || "")?.toString() || "";

  useEffect(() => {
    const handler = () => setToken(getStoredToken());
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------- Image helper & placeholder ----------------
  const placeholderDataUrl =
    `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect fill="#e9f2ff" width="100%" height="100%"/><text x="50%" y="50%" font-size="32" dominant-baseline="middle" text-anchor="middle" fill="#3a6fb0" font-family="Arial, Helvetica, sans-serif">ST</text></svg>'
    )}`;

  const getImageUrl = (p?: string) => {
    if (!p) return "";
    if (p.startsWith("http://") || p.startsWith("https://")) return p;
    const base = API_BASE_URL.replace(/\/+$/, "");
    return `${base}${p.startsWith("/") ? "" : "/"}${p}`;
  };

  // Upload preview state
  const [studentsToUpload, setStudentsToUpload] = useState<Student[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Student list + selection
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Filters
  const [filterBlock, setFilterBlock] = useState<string>("");
  const [filterYear, setFilterYear] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<"all" | "completed" | "pending">("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Pagination
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Edit modal state
  const [editing, setEditing] = useState<Student | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Camera & captured images
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturedFiles, setCapturedFiles] = useState<{ url: string; file: Blob }[]>([]);
  const [availableCams, setAvailableCams] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamId, setSelectedCamId] = useState<string | null>(null);

  // Generic UI states
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Required fields to show in preview / table
  const requiredFields = [
    "College Name",
    "Student Name",
    "Gender",
    "Roll No",
    "Year",
    "Room No",
    "Block Name",
    "Address",
    "Student Phone",
    "Parent Phone",
  ];

  // Helper: common headers with auth
  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  // ---------- Excel / CSV upload & preview ----------
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
    ];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(xls|xlsx|csv)$/i)) {
      setUploadError("Please select a valid Excel/CSV file.");
      return;
    }

    try {
      setIsUploading(true);
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(new Uint8Array(data), { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const parsed = (XLSX.utils.sheet_to_json(sheet) as unknown) as Student[];
      setStudentsToUpload(parsed || []);
      setSuccessMsg(null);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("parse error", err);
      setUploadError("Failed to parse uploaded file. Check format.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownloadTemplate = () => {
    const sample: Student[] = [
      {
        "College Name": "ABC College",
        "Student Name": "John Doe",
        Gender: "Male",
        "Roll No": "12345",
        Year: "2",
        "Room No": "101",
        "Block Name": "A Block",
        Address: "Address 1",
        "Student Phone": "9876543210",
        "Parent Phone": "9123456789",
        _id: ""
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "student_upload_template.xlsx");
  };

  const handleUploadToServer = async () => {
    try {
      setUploadError(null);
      const usedToken = token ?? getStoredToken();
      if (!usedToken) {
        setUploadError("Not authenticated. Log in first.");
        return;
      }
      if (!studentsToUpload || studentsToUpload.length === 0) {
        setUploadError("No records to upload.");
        return;
      }

      // allow admin and hostelofficer (frontend guard only)
      if (role !== "admin" && role !== "hostelofficer") {
        setUploadError("Only admin or hostelofficer may bulk upload student data.");
        return;
      }

      setIsUploading(true);
      const res = await fetch(`${API_BASE_URL}/api/students/upload`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${usedToken}`,
        },
        body: JSON.stringify({ students: studentsToUpload }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setUploadError(data?.message || "Upload failed.");
        return;
      }

      setSuccessMsg("Upload successful — list refreshed.");
      setStudentsToUpload([]);
      if (fileInputRef.current) fileInputRef.current.value = "";

      // refresh list
      await fetchStudents();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      setUploadError("Upload failed. Try again.");
    } finally {
      setIsUploading(false);
    }
  };

  // ---------- Fetch students list ----------
  const fetchStudents = useCallback(async () => {
    try {
      setLoadingList(true);
      setListError(null);

      const usedToken = token ?? getStoredToken();
      // eslint-disable-next-line no-console
      console.log("fetchStudents using token:", Boolean(usedToken));

      const res = await fetch(`${API_BASE_URL}/api/students`, {
        headers: usedToken ? { Authorization: `Bearer ${usedToken}` } : undefined,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setListError(err?.message || `Failed to fetch (${res.status})`);
        return;
      }
      const data = (await res.json()) as Student[];

      // NORMALIZE: compute isCompleted from faceImages presence
      const normalized = (data || []).map((s: Student) => {
        const arr = Array.isArray(s.faceImages) ? s.faceImages.filter(Boolean) : [];
        return {
          ...s,
          isCompleted: !!(arr && arr.length > 0),
          faceImages: Array.isArray(s.faceImages) ? s.faceImages : [],
        } as Student;
      });

      setStudents(normalized);
      // if user is hostelofficer with assignedBlock, default filter
      if (role === "hostelofficer" && assignedBlock) {
        setFilterBlock(assignedBlock);
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      setListError("Failed to fetch students.");
    } finally {
      setLoadingList(false);
    }
  }, [token, role, assignedBlock]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // derive unique block & year options for UI filter
  const blockOptions = useMemo(() => {
    const s = Array.from(new Set(students.map((x) => (x.blockName ?? x["Block Name"] ?? "").toString()).filter(Boolean)));
    return s;
  }, [students]);

  const yearOptions = useMemo(() => {
    const s = Array.from(new Set(students.map((x) => (x.year ?? x["Year"] ?? "").toString()).filter(Boolean)));
    s.sort();
    return s;
  }, [students]);

  // ---------- Filtering ----------
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (filterBlock) {
        const b = (s.blockName ?? s["Block Name"] ?? "").toString();
        if (b !== filterBlock) return false;
      }
      if (filterYear) {
        const y = (s.year ?? s["Year"] ?? "").toString();
        if (y !== filterYear) return false;
      }
      if (filterStatus === "completed") {
        // check computed presence instead of relying only on stored flag
        const arr = Array.isArray(s.faceImages) ? s.faceImages.filter(Boolean) : [];
        if (!(arr && arr.length > 0)) return false;
      }
      if (filterStatus === "pending") {
        const arr = Array.isArray(s.faceImages) ? s.faceImages.filter(Boolean) : [];
        if (arr && arr.length > 0) return false;
      }

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const name = (s.studentName ?? s["Student Name"] ?? "").toString().toLowerCase();
        const rollNo = (s.rollNo ?? s["Roll No"] ?? "").toString().toLowerCase();
        const roomNo = (s.roomNo ?? s["Room No"] ?? "").toString().toLowerCase();

        if (!name.includes(query) && !rollNo.includes(query) && !roomNo.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [students, filterBlock, filterYear, filterStatus, searchQuery]);

  // ---------- Pagination ----------
  const total = filteredStudents.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [filterBlock, filterYear, filterStatus, pageSize, totalPages]);

  const visibleStudents = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, page, pageSize]);

  const paginationRange = useMemo(() => {
    const maxButtons = 7;
    const pages: number[] = [];
    const start = Math.max(1, page - Math.floor(maxButtons / 2));
    let end = start + maxButtons - 1;
    if (end > totalPages) {
      end = totalPages;
    }
    for (let i = start; i <= end; i++) pages.push(i);
    if (pages.length < maxButtons && totalPages > maxButtons) {
      const need = maxButtons - pages.length;
      const newStart = Math.max(1, start - need);
      pages.length = 0;
      for (let i = newStart; i <= Math.min(newStart + maxButtons - 1, totalPages); i++) pages.push(i);
    }
    return pages;
  }, [page, totalPages]);

  // ---------- Camera utilities ----------
  useEffect(() => {
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => setAvailableCams(devices.filter((d) => d.kind === "videoinput")))
      .catch(() => setAvailableCams([]));
  }, []);

  const openCameraModal = async () => {
    try {
      const constraints: MediaStreamConstraints = {
        video: selectedCamId ? { deviceId: selectedCamId } : { facingMode: "user" },
        audio: false,
      };
      const s = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(s);
      setCameraOpen(true);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play();
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      setAvailableCams(devices.filter((d) => d.kind === "videoinput"));
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("camera open failed", err);
      alert("Unable to access camera. Please allow permissions or use file upload fallback.");
    }
  };

  const closeCameraModal = () => {
    setCameraOpen(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
    }
    setCameraStream(null);
  };

  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    if (capturedFiles.length >= 5) {
      alert("Max 5 images allowed.");
      return;
    }
    const v = videoRef.current;
    const canvas = canvasRef.current ?? document.createElement("canvas");
    canvas.width = v.videoWidth || 1280;
    canvas.height = v.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((res) => canvas.toBlob((b) => res(b), "image/jpeg", 0.85));
    if (!blob) {
      alert("Capture failed");
      return;
    }
    const url = URL.createObjectURL(blob);
    setCapturedFiles((p) => [...p, { url, file: blob }]);
  };

  const handleFileImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files;
    if (!f) return;
    const arr = Array.from(f).slice(0, 5 - capturedFiles.length);
    const mapped = arr.map((file) => ({ url: URL.createObjectURL(file), file }));
    setCapturedFiles((p) => [...p, ...mapped]);
    e.currentTarget.value = "";
  };

  const removeCaptured = (index: number) => {
    setCapturedFiles((p) => {
      const copy = [...p];
      URL.revokeObjectURL(copy[index].url);
      copy.splice(index, 1);
      return copy;
    });
  };

  // ---------- Save updated student (PATCH multipart/form-data) ----------
  const saveStudent = async () => {
    if (!editing) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const usedToken = token ?? getStoredToken();
      if (!usedToken) {
        setErrorMsg("Not authenticated.");
        setIsSaving(false);
        return;
      }
      const fd = new FormData();
      fd.append("studentName", editing.studentName ?? editing["Student Name"] ?? "");
      fd.append("rollNo", editing.rollNo ?? editing["Roll No"] ?? "");
      fd.append("roomNo", editing.roomNo ?? editing["Room No"] ?? "");
      fd.append("year", editing.year ?? editing["Year"] ?? "");
      fd.append("studentPhone", editing.studentPhone ?? editing["Student Phone"] ?? "");
      fd.append("parentPhone", editing.parentPhone ?? editing["Parent Phone"] ?? "");

      // set isCompleted only if we actually have images to upload
      const willHaveImages = (capturedFiles && capturedFiles.length > 0);
      fd.append("isCompleted", willHaveImages ? "true" : "false");

      capturedFiles.forEach((c, idx) => {
        const name = `face_${idx + 1}.jpg`;
        fd.append("faceImages", c.file, name);
      });

      const res = await fetch(`${API_BASE_URL}/api/students/${editing._id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${usedToken}` },
        body: fd,
      });

      const resBody = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(resBody?.message || `Save failed (${res.status})`);
        return;
      }

      // Prefer server response if it returns updated student
      const updated = resBody?.student || null;
      if (updated) {
        const normalizedUpdated = {
          ...updated,
          faceImages: Array.isArray(updated.faceImages) ? updated.faceImages : [],
          isCompleted: Array.isArray(updated.faceImages) ? updated.faceImages.filter(Boolean).length > 0 : false,
        } as Student;
        setStudents(prev => prev.map(s => s._id === normalizedUpdated._id ? { ...s, ...normalizedUpdated } : s));
      } else {
        // fallback: mark completed only if we uploaded images
        setStudents((prev) =>
          prev.map((s) =>
            s._id === editing._id
              ? { ...s, ...editing, isCompleted: capturedFiles.length > 0, faceImages: capturedFiles.length > 0 ? (s.faceImages ?? []) : (s.faceImages ?? []) }
              : s
          )
        );
      }

      setSuccessMsg("Student updated");
      setEditing(null);
      capturedFiles.forEach((c) => URL.revokeObjectURL(c.url));
      setCapturedFiles([]);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      setErrorMsg("Save failed.");
    } finally {
      setIsSaving(false);
    }
  };

  // cleanup on unmount
  useEffect(() => {
    return () => {
      capturedFiles.forEach((c) => URL.revokeObjectURL(c.url));
      if (cameraStream) cameraStream.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Render ----------
  return (
    <div className="d-flex flex-column min-vh-100 bg-light">
      <Header title={"Student Details"} />
      <Container fluid className="py-4 flex-grow-1">
        <Row className="justify-content-center">
          <Col xl={11}>
            {successMsg && <Alert variant="success" className="d-flex align-items-center" dismissible onClose={() => setSuccessMsg(null)}>
              <CheckCircle size={18} className="me-2" /> {successMsg}
            </Alert>}
            {errorMsg && <Alert variant="danger" className="d-flex align-items-center" dismissible onClose={() => setErrorMsg(null)}>
              <XCircle size={18} className="me-2" /> {errorMsg}
            </Alert>}

            {role === "admin" || role === "hostelofficer" ? (
              <Card className="mb-4 border-0 shadow-sm">
                <Card.Header className="bg-white border-0 pt-4">
                  <h5 className="mb-0 fw-semibold text-dark">Upload Student Data</h5>
                  <p className="text-muted mb-0">Upload an Excel (.xlsx/.xls) or CSV file with students.</p>
                </Card.Header>
                <Card.Body className="pb-4">
                  <div className="d-flex gap-2 flex-wrap mb-3">
                    <Button variant="outline-primary" onClick={handleDownloadTemplate} className="d-flex align-items-center">
                      <Download size={16} className="me-2" /> Download Template
                    </Button>

                    <div>
                      <OverlayTrigger
                        placement="top"
                        overlay={<Tooltip>Select Excel or CSV file to upload</Tooltip>}
                      >
                        <label className={`btn btn-primary mb-0 d-flex align-items-center ${isUploading ? "disabled" : ""}`}>
                          {isUploading ? (
                            <>
                              <Spinner animation="border" size="sm" className="me-2" /> Processing...
                            </>
                          ) : (
                            <>
                              <Upload size={16} className="me-2" /> Select Excel File
                            </>
                          )}
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.xls,.csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
                            onChange={handleFileSelect}
                            style={{ display: "none" }}
                            disabled={isUploading}
                          />
                        </label>
                      </OverlayTrigger>
                    </div>

                    <Button 
                      variant="success" 
                      onClick={handleUploadToServer} 
                      disabled={isUploading || studentsToUpload.length === 0}
                      className="d-flex align-items-center"
                    >
                      {isUploading ? (
                        <>
                          <Spinner animation="border" size="sm" className="me-2" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload size={16} className="me-2" /> Upload to Server
                        </>
                      )}
                    </Button>
                  </div>

                  {uploadError && <Alert variant="danger">{uploadError}</Alert>}

                  {studentsToUpload.length > 0 && (
                    <>
                      <hr />
                      <h6 className="fw-semibold">Preview ({studentsToUpload.length} records, showing first 10)</h6>
                      <div className="table-responsive">
                        <Table striped bordered size="sm" className="mb-0">
                          <thead className="table-light">
                            <tr>
                              {requiredFields.map((f) => (
                                <th key={f}>{f}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {studentsToUpload.slice(0, 10).map((r, idx) => (
                              <tr key={idx}>
                                {requiredFields.map((f) => (
                                  <td key={f} className="text-truncate" style={{maxWidth: '150px'}}>{(r as any)[f] ?? "-"}</td>
                                ))}
                              </tr>
                            ))}
                            {studentsToUpload.length > 10 && (
                              <tr>
                                <td colSpan={requiredFields.length} className="text-center small text-muted py-3">
                                  ... and {studentsToUpload.length - 10} more
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </Table>
                      </div>
                    </>
                  )}
                </Card.Body>
              </Card>
            ) : (
              <Alert variant="info" className="mb-4">
                Bulk upload available to admins only. You can still view and update students for your block.
              </Alert>
            )}

            <Card className="shadow-sm border-0">
              <Card.Header className="bg-white border-0 d-flex justify-content-between align-items-center flex-wrap gap-3 py-4">
                <div>
                  <h5 className="mb-0 fw-semibold text-dark">Students</h5>
                  <p className="text-muted mb-0 small">Manage student records and enrollment status</p>
                </div>
                
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <InputGroup size="sm" style={{ width: 220 }}>
                    <InputGroup.Text className="bg-light">
                      <Search size={14} />
                    </InputGroup.Text>
                    <Form.Control
                      placeholder="Search students..."
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                    />
                  </InputGroup>

                  <Form.Select size="sm" style={{ width: 180 }} value={filterBlock} onChange={(e) => { setFilterBlock(e.target.value); setPage(1); }}>
                    <option value="">All blocks {assignedBlock ? `(default ${assignedBlock})` : ""}</option>
                    {blockOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </Form.Select>

                  <Form.Select size="sm" style={{ width: 150 }} value={filterYear} onChange={(e) => { setFilterYear(e.target.value); setPage(1); }}>
                    <option value="">All years</option>
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Form.Select>

                  <Form.Select size="sm" style={{ width: 150 }} value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value as "all" | "completed" | "pending"); setPage(1); }}>
                    <option value="all">All status</option>
                    <option value="completed">Completed</option>
                    <option value="pending">Pending</option>
                  </Form.Select>

                  <Form.Select size="sm" style={{ width: 110 }} value={pageSize.toString()} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
                    <option value="10">10 / page</option>
                    <option value="25">25 / page</option>
                    <option value="50">50 / page</option>
                    <option value="100">100 / page</option>
                  </Form.Select>

                  <OverlayTrigger
                    placement="top"
                    overlay={<Tooltip>Refresh student list</Tooltip>}
                  >
                    <Button size="sm" variant="outline-secondary" onClick={fetchStudents} className="d-flex align-items-center">
                      <ArrowClockwise size={14} />
                    </Button>
                  </OverlayTrigger>
                </div>
              </Card.Header>
              <Card.Body className="p-0">
                <div className="d-flex justify-content-between align-items-center p-3 border-bottom bg-light">
                  <div className="small text-muted">
                    Showing {visibleStudents.length} of {total} matching students
                  </div>
                  <div className="small text-muted">
                    Page {page} of {totalPages}
                  </div>
                </div>

                {loadingList ? (
                  <div className="text-center py-5">
                    <Spinner animation="border" variant="primary" />
                    <p className="mt-2 text-muted">Loading students...</p>
                  </div>
                ) : listError ? (
                  <Alert variant="danger" className="m-3">{listError}</Alert>
                ) : (
                  <>
                    <div className="table-responsive">
                      <Table hover className="mb-0">
                        <thead className="table-light">
                          <tr>
                            <th style={{width: '80px'}}>Photo</th>
                            <th>Name</th>
                            <th>Roll No</th>
                            <th>Room No</th>
                            <th>Year</th>
                            <th>Block</th>
                            <th>Status</th>
                            <th style={{width: '100px'}}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleStudents.map((s) => {
                            const faceArr = Array.isArray(s.faceImages) ? s.faceImages.filter(Boolean) : [];
                            const hasFaceImages = faceArr.length > 0;
                            const imgPath = hasFaceImages ? (faceArr[0] as string) : "";
                            const resolved = imgPath ? getImageUrl(imgPath) : "";
                            // eslint-disable-next-line no-console
                            console.log("Resolved student image URL:", s.rollNo, resolved);
                            return (
                              <tr key={s._id}>
                                <td>
                                  {resolved ? (
                                    <Image
                                      src={resolved}
                                      rounded
                                      style={{ width: 48, height: 48, objectFit: "cover" }}
                                      alt={s.studentName ?? "student"}
                                      onError={(e: any) => {
                                        (e.currentTarget as HTMLImageElement).src = placeholderDataUrl;
                                      }}
                                    />
                                  ) : (
                                    <div className="d-flex align-items-center justify-content-center rounded" style={{ width: 48, height: 48, background: "#e9f2ff", fontWeight: 600, color: '#3a6fb0' }}>
                                      {(s.studentName || s["Student Name"] || "ST").toString().split(" ").map(p => p[0]).slice(0,2).join("").toUpperCase()}
                                    </div>
                                  )}
                                </td>
                                <td className="fw-medium">{s.studentName ?? s["Student Name"]}</td>
                                <td>{s.rollNo ?? s["Roll No"]}</td>
                                <td>{s.roomNo ?? s["Room No"]}</td>
                                <td>{s.year ?? s["Year"]}</td>
                                <td>
                                  <Badge bg="light" text="dark">
                                    {s.blockName ?? s["Block Name"]}
                                  </Badge>
                                </td>
                                <td>
                                  {hasFaceImages ? (
                                    <Badge bg="success" className="d-flex align-items-center" style={{width: 'fit-content'}}>
                                      <CheckCircle size={12} className="me-1" /> Completed
                                    </Badge>
                                  ) : (
                                    <Badge bg="warning" text="dark" className="d-flex align-items-center" style={{width: 'fit-content'}}>
                                      <XCircle size={12} className="me-1" /> Pending
                                    </Badge>
                                  )}
                                </td>
                                <td>
                                  <OverlayTrigger
                                    placement="top"
                                    overlay={<Tooltip>Edit student details</Tooltip>}
                                  >
                                    <Button 
                                      size="sm" 
                                      variant="outline-primary" 
                                      onClick={() => { setEditing(s); setCapturedFiles([]); }}
                                      className="d-flex align-items-center"
                                    >
                                      <Pencil size={14} />
                                    </Button>
                                  </OverlayTrigger>
                                </td>
                              </tr>
                            );
                          })}
                          {visibleStudents.length === 0 && (
                            <tr>
                              <td colSpan={8} className="text-center text-muted py-4">
                                <div className="py-3">
                                  <Filter size={32} className="text-muted mb-2" />
                                  <p className="mb-0">No students found matching your criteria</p>
                                  <small>Try adjusting your filters or search query</small>
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </Table>
                    </div>

                    {totalPages > 1 && (
                      <div className="d-flex justify-content-between align-items-center p-3 border-top">
                        <div className="d-flex align-items-center">
                          <span className="text-muted small me-3">
                            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} entries
                          </span>
                        </div>
                        
                        <div className="d-flex gap-1">
                          <Button 
                            size="sm" 
                            variant="outline-secondary" 
                            disabled={page <= 1} 
                            onClick={() => setPage(1)}
                            className="d-flex align-items-center"
                          >
                            <ChevronDoubleLeft size={16} />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline-secondary" 
                            disabled={page <= 1} 
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="d-flex align-items-center"
                          >
                            <ChevronLeft size={16} />
                          </Button>
                          
                          {paginationRange.map((p) => (
                            <Button
                              key={p}
                              size="sm"
                              variant={p === page ? "primary" : "outline-secondary"}
                              onClick={() => setPage(p)}
                            >
                              {p}
                            </Button>
                          ))}
                          
                          <Button 
                            size="sm" 
                            variant="outline-secondary" 
                            disabled={page >= totalPages} 
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            className="d-flex align-items-center"
                          >
                            <ChevronRight size={16} />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline-secondary" 
                            disabled={page >= totalPages} 
                            onClick={() => setPage(totalPages)}
                            className="d-flex align-items-center"
                          >
                            <ChevronDoubleRight size={16} />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>

      <footer className="bg-dark text-light py-3 mt-4">
        <div className="container-fluid text-center">
          <small>© {new Date().getFullYear()} Hostel Management System</small>
        </div>
      </footer>

      <Modal show={!!editing} onHide={() => { setEditing(null); setCapturedFiles([]); closeCameraModal(); }} size="lg" centered>
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="fw-semibold">Update Student Details</Modal.Title>
        </Modal.Header>
        <Modal.Body className="pt-0">
          {errorMsg && <Alert variant="danger" className="py-2">{errorMsg}</Alert>}
          {successMsg && <Alert variant="success" className="py-2">{successMsg}</Alert>}

          <div className="mb-3">
            <Form.Label className="fw-medium">Student Images ({capturedFiles.length}/5)</Form.Label>
            <div className="d-flex gap-2 align-items-start mb-2 flex-wrap">
              {capturedFiles.map((c, i) => (
                <div key={i} className="position-relative">
                  <Image src={c.url} thumbnail style={{ width: 80, height: 80, objectFit: "cover" }} />
                  <button type="button" className="btn btn-sm btn-danger position-absolute rounded-circle" style={{ top: -6, right: -6, width: '24px', height: '24px', padding: 0 }} onClick={() => removeCaptured(i)}>×</button>
                </div>
              ))}

              {capturedFiles.length < 5 && (
                <>
                  <OverlayTrigger
                    placement="top"
                    overlay={<Tooltip>Capture using camera</Tooltip>}
                  >
                    <Button size="sm" variant="outline-primary" onClick={openCameraModal} className="d-flex align-items-center">
                      <Camera size={14} className="me-1" /> Camera
                    </Button>
                  </OverlayTrigger>

                  <OverlayTrigger
                    placement="top"
                    overlay={<Tooltip>Upload from device</Tooltip>}
                  >
                    <label className="btn btn-sm btn-outline-secondary mb-0 d-flex align-items-center">
                      <Upload size={14} className="me-1" /> Upload
                      <input type="file" accept="image/*" multiple onChange={handleFileImages} style={{ display: "none" }} />
                    </label>
                  </OverlayTrigger>
                </>
              )}
            </div>
            <Form.Text className="text-muted">Add up to 5 images of the student's face for recognition</Form.Text>
          </div>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label className="fw-medium">Full Name</Form.Label>
                <Form.Control 
                  value={editing?.studentName ?? editing?.["Student Name"] ?? ""} 
                  onChange={(e) => setEditing(p => p && ({ ...p, studentName: e.target.value }))} 
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label className="fw-medium">Roll No</Form.Label>
                <Form.Control 
                  value={editing?.rollNo ?? editing?.["Roll No"] ?? ""} 
                  onChange={(e) => setEditing(p => p && ({ ...p, rollNo: e.target.value }))} 
                />
              </Form.Group>
            </Col>
          </Row>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label className="fw-medium">Room No</Form.Label>
                <Form.Control 
                  value={editing?.roomNo ?? editing?.["Room No"] ?? ""} 
                  onChange={(e) => setEditing(p => p && ({ ...p, roomNo: e.target.value }))} 
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label className="fw-medium">Year</Form.Label>
                <Form.Control 
                  as="select" 
                  value={editing?.year ?? editing?.Year ?? ""} 
                  onChange={(e) => setEditing(p => p && ({ ...p, year: e.target.value }))}
                >
                  <option value="">Select Year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </Form.Control>
              </Form.Group>
            </Col>
          </Row>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label className="fw-medium">Student Phone</Form.Label>
                <Form.Control 
                  value={editing?.studentPhone ?? editing?.["Student Phone"] ?? ""} 
                  onChange={(e) => setEditing(p => p && ({ ...p, studentPhone: e.target.value }))} 
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label className="fw-medium">Parent Phone</Form.Label>
                <Form.Control 
                  value={editing?.parentPhone ?? editing?.["Parent Phone"] ?? ""} 
                  onChange={(e) => setEditing(p => p && ({ ...p, parentPhone: e.target.value }))} 
                />
              </Form.Group>
            </Col>
          </Row>

        </Modal.Body>
        <Modal.Footer className="border-0">
          <Button variant="outline-secondary" onClick={() => { setEditing(null); setCapturedFiles([]); closeCameraModal(); }}>Cancel</Button>
          <Button variant="primary" onClick={saveStudent} disabled={isSaving} className="d-flex align-items-center">
            {isSaving ? <><Spinner animation="border" size="sm" className="me-2" />Saving...</> : 'Save Changes'}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={cameraOpen} onHide={closeCameraModal} size="lg" centered>
        <Modal.Header closeButton className="border-0">
          <Modal.Title className="fw-semibold">Capture Student Images</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="d-flex justify-content-between mb-3 align-items-center">
            <div style={{width: '250px'}}>
              <Form.Label className="fw-medium me-2">Camera</Form.Label>
              <Form.Control 
                as="select" 
                value={selectedCamId ?? ""} 
                onChange={async (e) => {
                  const id = e.target.value || null;
                  setSelectedCamId(id);
                  if (cameraStream) cameraStream.getTracks().forEach((t) => t.stop());
                  try {
                    const s = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: id } : { facingMode: "user" } });
                    setCameraStream(s);
                    if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play(); }
                  } catch (err) {
                    // eslint-disable-next-line no-console
                    console.error("switch camera", err);
                  }
                }}
              >
                <option value="">Default Camera</option>
                {availableCams.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || d.deviceId}</option>)}
              </Form.Control>
            </div>

            <div>
              <Button variant="primary" className="me-2 d-flex align-items-center" onClick={captureFromCamera}>
                <Camera size={16} className="me-1" /> Capture
              </Button>
              <Button variant="outline-secondary" onClick={closeCameraModal}>Close</Button>
            </div>
          </div>

          <div className="border rounded overflow-hidden">
            <video ref={videoRef} style={{ width: "100%", height: "400px" }} playsInline autoPlay />
            <canvas ref={canvasRef} style={{ display: "none" }} />
          </div>
          <div className="mt-2 text-center">
            <small className="text-muted">After capturing, images will appear in the student update form. Maximum 5 images allowed.</small>
          </div>
        </Modal.Body>
      </Modal>
    </div>
  );
}
