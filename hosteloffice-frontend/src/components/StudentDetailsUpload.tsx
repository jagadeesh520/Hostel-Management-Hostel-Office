import React, { useState, useRef } from "react";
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
} from "react-bootstrap";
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
          <a href="/hostel/dashboard" className="btn btn-light btn-sm">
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

// Define the student data interface
interface Student {
  "College Name": string;
  "Student Name": string;
  Gender: string;
  "Roll No": string;
  Year: string;
  "Room No": string;
  "Block Name": string;
  Address?: string;
  "Student Phone"?: string;
  "Parent Phone"?: string;
}

const StudentUploadScreen: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    try {
      setError(null);
      const file = event.target.files?.[0];
      if (!file) return;

      // Validate file type
      const validTypes = [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "text/csv",
      ];

      if (!validTypes.includes(file.type)) {
        setError("Please select a valid Excel or CSV file");
        return;
      }

      setIsLoading(true);
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const sheetName = workbook.SheetNames[0];
          const sheet = workbook.Sheets[sheetName];
          const parsedData = XLSX.utils.sheet_to_json(sheet) as Student[];

          setStudents(parsedData);
          setSuccess(false);
        } catch (error) {
          console.error("Error parsing file:", error);
          setError(
            "Failed to parse file. Please check the format and try again."
          );
        } finally {
          setIsLoading(false);
        }
      };

      reader.onerror = () => {
        setError("Error reading file");
        setIsLoading(false);
      };

      reader.readAsArrayBuffer(file);
    } catch (error) {
      console.error("Error reading file:", error);
      setError("Failed to read file. Please try again.");
      setIsLoading(false);
    }
  };

  const handleUploadToServer = async () => {
    try {
      const token = localStorage.getItem("adminToken");

      if (!token) {
        setError("Not authenticated. Please log in.");
        return;
      }

      setIsLoading(true);
      setError(null);

      const response = await fetch(`${API_BASE_URL}/api/students/upload`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ students }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(true);
        setStudents([]);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        setTimeout(() => setSuccess(false), 5000);
      } else {
        setError(data.message || "Upload failed. Please try again.");
      }
    } catch (err) {
      console.error("Upload Error:", err);
      setError("Upload failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadTemplate = () => {
    // Create sample data for template
    const sampleData: Student[] = [
      {
        "College Name": "ABC College",
        "Student Name": "John Doe",
        Gender: "Male",
        "Roll No": "12345",
        Year: "2",
        "Room No": "101",
        "Block Name": "A Block",
        Address: "123 Main St, City",
        "Student Phone": "9876543210",
        "Parent Phone": "9123456789",
      },
      {
        "College Name": "XYZ College",
        "Student Name": "Jane Smith",
        Gender: "Female",
        "Roll No": "12346",
        Year: "3",
        "Room No": "205",
        "Block Name": "B Block",
        Address: "456 Oak Ave, Town",
        "Student Phone": "9765432108",
        "Parent Phone": "9234567890",
      },
    ];

    // Create workbook and worksheet
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");

    // Generate Excel file and trigger download
    XLSX.writeFile(wb, "student_upload_template.xlsx");
  };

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

  return (
    <div className="d-flex flex-column min-vh-100">
      <Header />
      <Container className="py-4">
        <Row className="justify-content-center">
          <Col lg={10}>
            <Card className="shadow">
              <Card.Header className="bg-primary text-white">
                <h2 className="mb-0">Student Data Upload</h2>
              </Card.Header>
              <Card.Body>
                {error && <Alert variant="danger">{error}</Alert>}
                {success && (
                  <Alert variant="success">✅ Upload successful!</Alert>
                )}

                <div className="mb-4">
                  <h4>📄 Excel File Format Required:</h4>
                  <p className="text-muted">
                    Your Excel file should include the following columns:
                  </p>

                  <div className="table-responsive">
                    <Table striped bordered className="mb-3">
                      <thead>
                        <tr>
                          {requiredFields.map((field) => (
                            <th key={field}>{field}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          {requiredFields.map((field) => (
                            <td key={field}>Example data</td>
                          ))}
                        </tr>
                        <tr>
                          {requiredFields.map((field) => (
                            <td key={field}>Example data</td>
                          ))}
                        </tr>
                      </tbody>
                    </Table>
                  </div>

                  <div className="d-flex flex-wrap gap-2 mb-3">
                    <Button
                      variant="primary"
                      onClick={handleDownloadTemplate}
                      className="mb-2"
                    >
                      ⬇ Download Sample Template
                    </Button>

                    <Form.Group className="mb-2">
                      <Form.Label
                        htmlFor="file-upload"
                        className="btn btn-success mb-0"
                      >
                        {isLoading ? (
                          <>
                            <Spinner
                              animation="border"
                              size="sm"
                              className="me-2"
                            />
                            Processing...
                          </>
                        ) : (
                          "📁 Select Excel File"
                        )}
                      </Form.Label>
                      <Form.Control
                        id="file-upload"
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        accept=".xlsx,.xls,.csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
                        style={{ display: "none" }}
                        disabled={isLoading}
                      />
                    </Form.Group>
                  </div>
                </div>

                {students.length > 0 && (
                  <>
                    <hr />
                    <div className="mb-3">
                      <h4>👀 Preview Data ({students.length} records):</h4>
                      <Alert variant="info" className="small">
                        Showing first 10 records. All records will be uploaded.
                      </Alert>
                    </div>

                    <div className="table-responsive">
                      <Table striped bordered size="sm">
                        <thead>
                          <tr>
                            {requiredFields.map((field) => (
                              <th key={field}>{field}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {students.slice(0, 10).map((student, index) => (
                            <tr key={index}>
                              {requiredFields.map((field) => (
                                <td key={field}>
                                  {student[field as keyof Student] || "-"}
                                </td>
                              ))}
                            </tr>
                          ))}
                          {students.length > 10 && (
                            <tr>
                              <td
                                colSpan={requiredFields.length}
                                className="text-center"
                              >
                                ... and {students.length - 10} more records
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </Table>
                    </div>

                    <div className="d-grid">
                      <Button
                        variant="warning"
                        size="lg"
                        onClick={handleUploadToServer}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <>
                            <Spinner
                              animation="border"
                              size="sm"
                              className="me-2"
                            />
                            Uploading...
                          </>
                        ) : (
                          "🚀 Upload to Server"
                        )}
                      </Button>
                    </div>
                  </>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
      <Footer />
    </div>
  );
};

export default StudentUploadScreen;
