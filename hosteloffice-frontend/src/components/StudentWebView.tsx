// StudentWebView.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./StudentWebView.css"; // optional: styles below if you want CSS file instead of inline
import { API_BASE_URL } from "../config";

type Student = {
  faceImages?: string[]; // server URLs
  _id: string;
  studentName: string;
  rollNo: string;
  roomNo: string;
  year: string;
  blockName?: string;
  studentPhone?: string;
  parentPhone?: string;
  isCompleted?: boolean;
};

export default function StudentWebView(): JSX.Element {
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [search, setSearch] = useState("");
  const [capturedImages, setCapturedImages] = useState<{ url: string; blob: Blob }[]>(
    []
  );

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);

  // Fetch students
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const token = localStorage.getItem("adminToken");
        const res = await fetch(`${API_BASE_URL}/api/students`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        setStudents(data || []);
      } catch (e) {
        console.error("fetch students failed", e);
      }
    };
    fetchStudents();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.studentName?.toLowerCase().includes(q) ||
        s.rollNo?.toLowerCase().includes(q)
    );
  }, [students, search]);

  // enumerate devices
  useEffect(() => {
    // must be called in secure context (https) and after getUserMedia permission in some browsers
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setAvailableDevices(devices.filter((d) => d.kind === "videoinput"));
        if (!selectedDeviceId) {
          const cam = devices.find((d) => d.kind === "videoinput");
          if (cam) setSelectedDeviceId(cam.deviceId);
        }
      })
      .catch(() => {
        setAvailableDevices([]);
      });
  }, [selectedDeviceId]);

  // open camera
  const openCamera = async () => {
    // require https or localhost
    try {
      const constraints: MediaStreamConstraints = {
        video: selectedDeviceId ? { deviceId: selectedDeviceId } : true,
        audio: false,
      };
      const s = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(s);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play();
      }
      setCameraModalOpen(true);
    } catch (err) {
      console.error("camera open failed", err);
      alert(
        "Unable to open camera. Please allow camera permission or use 'Upload image' fallback."
      );
    }
  };

  const closeCamera = useCallback(() => {
    setCameraModalOpen(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    setStream(null);
  }, [stream]);

  // capture image from video -> blob & object URL
  const capture = useCallback(async () => {
    if (!videoRef.current || capturedImages.length >= 5) {
      if (capturedImages.length >= 5) alert("Maximum 5 images allowed");
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current ?? document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // convert to blob
    const blob: Blob | null = await new Promise((res) =>
      canvas.toBlob((b) => res(b), "image/jpeg", 0.85)
    );
    if (!blob) {
      alert("Failed to capture image");
      return;
    }
    const url = URL.createObjectURL(blob);
    setCapturedImages((prev) => [...prev, { url, blob }]);
    // keep camera open for more captures
  }, [capturedImages.length]);

  // fallback: upload images from file input
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const arr = Array.from(files).slice(0, 5 - capturedImages.length);
    const newOnes = await Promise.all(
      arr.map(
        (f) =>
          new Promise<{ url: string; blob: Blob }>((res) => {
            const url = URL.createObjectURL(f);
            res({ url, blob: f });
          })
      )
    );
    setCapturedImages((prev) => [...prev, ...newOnes]);
    e.currentTarget.value = "";
  };

  // remove captured
  const removeCaptured = (index: number) => {
    setCapturedImages((prev) => {
      const v = [...prev];
      URL.revokeObjectURL(v[index].url);
      v.splice(index, 1);
      return v;
    });
  };

  // open edit modal
  const openEdit = (s: Student) => {
    setSelectedStudent({ ...s });
    setCapturedImages([]);
  };

  // save / upload
  const saveStudent = async () => {
    if (!selectedStudent) return;
    setIsSaving(true);
    try {
      const token = localStorage.getItem("adminToken");
      const fd = new FormData();
      fd.append("studentName", selectedStudent.studentName || "");
      fd.append("rollNo", selectedStudent.rollNo || "");
      fd.append("roomNo", selectedStudent.roomNo || "");
      fd.append("year", selectedStudent.year || "");
      fd.append("studentPhone", selectedStudent.studentPhone || "");
      fd.append("parentPhone", selectedStudent.parentPhone || "");
      fd.append("isCompleted", "true");

      capturedImages.forEach((ci, idx) => {
        // ensure a filename
        const name = `face_${idx + 1}.jpg`;
        fd.append("faceImages", ci.blob, name);
      });

      const res = await fetch(`${API_BASE_URL}/api/students/${selectedStudent._id}`, {
        method: "PATCH",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        alert("Upload failed: " + (err?.message || res.statusText));
        return;
      }

      // update UI quickly (you may want to refetch single student from server instead)
      setStudents((prev) =>
        prev.map((p) => (p._id === selectedStudent._id ? { ...p, isCompleted: true, ...selectedStudent } : p))
      );
      alert("Saved successfully");
      setSelectedStudent(null);
      // cleanup captured blobs/urls
      capturedImages.forEach((c) => URL.revokeObjectURL(c.url));
      setCapturedImages([]);
    } catch (err) {
      console.error(err);
      alert("Something went wrong");
    } finally {
      setIsSaving(false);
    }
  };

  // cleanup on unmount
  useEffect(() => {
    return () => {
      capturedImages.forEach((c) => URL.revokeObjectURL(c.url));
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h2 style={{ margin: 0 }}>Students</h2>
        <input
          placeholder="Search by name or roll..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.search}
        />
      </div>

      <div style={styles.statsRow}>
        <div style={styles.chips}>
          <span style={styles.chip}>All</span>
          <span style={styles.chip}>{filtered.length} results</span>
        </div>
      </div>

      <div style={styles.list}>
        {filtered.map((s) => (
          <div key={s._id} style={styles.card}>
            <div style={styles.cardLeft}>
              {s.faceImages && s.faceImages.length ? (
                <img src={s.faceImages[0]} alt="avatar" style={styles.avatar} />
              ) : (
                <div style={styles.avatarPlaceholder}>
                  {(s.studentName || "ST")
                    .split(" ")
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </div>
              )}
            </div>

            <div style={styles.cardBody}>
              <div style={styles.cardHeader}>
                <strong>{s.studentName}</strong>
                <span style={{ color: s.isCompleted ? "#0a0" : "#fa0" }}>
                  {s.isCompleted ? "Completed" : "Pending"}
                </span>
              </div>

              <div style={styles.cardMeta}>
                <div>Roll: {s.rollNo}</div>
                <div>Room: {s.roomNo}</div>
                <div>Year: {s.year}</div>
              </div>
            </div>

            <div style={styles.cardActions}>
              <button onClick={() => openEdit(s)} style={styles.btnPrimary}>
                Edit
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div style={{ padding: 24 }}>No students found.</div>}
      </div>

      {/* Edit Modal */}
      {selectedStudent && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3>Update Student</h3>

            <div style={{ marginBottom: 8 }}>
              <label style={styles.label}>Captured Images ({capturedImages.length}/5)</label>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                {capturedImages.map((c, i) => (
                  <div key={i} style={{ position: "relative" }}>
                    <img src={c.url} style={{ width: 100, height: 100, objectFit: "cover", borderRadius: 8 }} />
                    <button onClick={() => removeCaptured(i)} style={styles.removeImageBtn}>
                      ×
                    </button>
                  </div>
                ))}

                {capturedImages.length < 5 && (
                  <>
                    <button onClick={openCamera} style={styles.btnOutline}>Open Camera</button>
                    <label style={styles.uploadLabel}>
                      Upload image
                      <input type="file" accept="image/*" multiple onChange={handleFileUpload} style={{ display: "none" }} />
                    </label>
                  </>
                )}
              </div>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <label style={styles.label}>Name</label>
              <input
                value={selectedStudent.studentName}
                onChange={(e) => setSelectedStudent({ ...selectedStudent, studentName: e.target.value })}
                style={styles.input}
              />
              <label style={styles.label}>Roll No</label>
              <input
                value={selectedStudent.rollNo}
                onChange={(e) => setSelectedStudent({ ...selectedStudent, rollNo: e.target.value })}
                style={styles.input}
              />
              <label style={styles.label}>Room No</label>
              <input
                value={selectedStudent.roomNo}
                onChange={(e) => setSelectedStudent({ ...selectedStudent, roomNo: e.target.value })}
                style={styles.input}
              />
              <label style={styles.label}>Year</label>
              <select
                value={selectedStudent.year}
                onChange={(e) => setSelectedStudent({ ...selectedStudent, year: e.target.value })}
                style={styles.input}
              >
                <option value="">Select</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>

              <label style={styles.label}>Student Phone</label>
              <input
                value={selectedStudent.studentPhone || ""}
                onChange={(e) => setSelectedStudent({ ...selectedStudent, studentPhone: e.target.value })}
                style={styles.input}
              />
              <label style={styles.label}>Parent Phone</label>
              <input
                value={selectedStudent.parentPhone || ""}
                onChange={(e) => setSelectedStudent({ ...selectedStudent, parentPhone: e.target.value })}
                style={styles.input}
              />
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button onClick={saveStudent} style={styles.btnPrimary} disabled={isSaving}>
                {isSaving ? "Saving..." : "Save"}
              </button>
              <button
                onClick={() => {
                  setSelectedStudent(null);
                  capturedImages.forEach((c) => URL.revokeObjectURL(c.url));
                  setCapturedImages([]);
                  closeCamera();
                }}
                style={styles.btnOutline}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Camera Modal */}
      {cameraModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.cameraModal}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <div>
                <label style={{ marginRight: 8 }}>Camera:</label>
                <select
                  value={selectedDeviceId ?? ""}
                  onChange={async (e) => {
                    const id = e.target.value;
                    setSelectedDeviceId(id);
                    // restart stream
                    if (stream) stream.getTracks().forEach((t) => t.stop());
                    try {
                      const s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: id }, audio: false });
                      setStream(s);
                      if (videoRef.current) {
                        videoRef.current.srcObject = s;
                        await videoRef.current.play();
                      }
                    } catch (err) {
                      console.error("switch cam failed", err);
                    }
                  }}
                >
                  {availableDevices.length === 0 && <option>Default</option>}
                  {availableDevices.map((d) => (
                    <option value={d.deviceId} key={d.deviceId}>
                      {d.label || d.deviceId}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <button
                  onClick={() => {
                    // capture
                    capture();
                  }}
                  style={styles.btnPrimary}
                >
                  Capture
                </button>
                <button
                  onClick={() => {
                    closeCamera();
                  }}
                  style={styles.btnOutline}
                >
                  Close
                </button>
              </div>
            </div>

            <video ref={videoRef} playsInline autoPlay style={styles.video} />
            <canvas ref={canvasRef} style={{ display: "none" }} />
            <div style={{ marginTop: 8 }}>
              <small style={{ color: "#666" }}>Captured images will show in edit modal. Up to 5 images.</small>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// simple inline styles; you can move to CSS file.
const styles: { [k: string]: React.CSSProperties } = {
  page: { padding: 18, fontFamily: "system-ui, Arial, sans-serif", minHeight: "100vh", background: "#f6fbff" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  search: { padding: "8px 10px", width: 280, borderRadius: 8, border: "1px solid #d8e9ff" },
  statsRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  chips: { display: "flex", gap: 8 },
  chip: { padding: "6px 10px", background: "#fff", borderRadius: 999, border: "1px solid #d8e9ff" },
  list: { display: "grid", gap: 10 },
  card: { display: "flex", gap: 12, alignItems: "center", background: "#fff", padding: 12, borderRadius: 12, boxShadow: "0 4px 10px rgba(10,20,40,0.04)" },
  cardLeft: {},
  avatar: { width: 72, height: 72, borderRadius: 10, objectFit: "cover" },
  avatarPlaceholder: { width: 72, height: 72, borderRadius: 10, background: "#eaf2ff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#1f4fa3" },
  cardBody: { flex: 1 },
  cardHeader: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  cardMeta: { display: "flex", gap: 12, color: "#4b6b8a", marginTop: 6 },
  cardActions: {},
  btnPrimary: { background: "#007BFF", color: "#fff", border: "none", padding: "8px 12px", borderRadius: 8, cursor: "pointer" },
  btnOutline: { background: "#fff", border: "1px solid #cfe6ff", padding: "8px 12px", borderRadius: 8, cursor: "pointer" },
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2000 },
  modal: { width: 760, maxHeight: "86vh", overflowY: "auto", background: "#fff", padding: 20, borderRadius: 12, boxShadow: "0 10px 40px rgba(2,6,23,0.25)" },
  label: { fontWeight: 700, marginBottom: 6, display: "block" },
  input: { padding: 10, borderRadius: 8, border: "1px solid #e6f0fb" },
  removeImageBtn: { position: "absolute", top: -8, right: -8, background: "#ff4d4d", color: "#fff", border: "none", borderRadius: 999, width: 22, height: 22, cursor: "pointer" },
  cameraModal: { width: "90vw", maxWidth: 900, background: "#000", padding: 12, borderRadius: 10 },
  video: { width: "100%", height: 480, background: "#111", borderRadius: 8, objectFit: "cover" },
  uploadLabel: { display: "inline-block", padding: "8px 12px", borderRadius: 8, border: "1px dashed #cfe6ff", cursor: "pointer", background: "#fff", height: 40, lineHeight: "24px" },
};
