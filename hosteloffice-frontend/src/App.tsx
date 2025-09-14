import { BrowserRouter, Routes, Route } from "react-router-dom";
import HostelMainDashboard from "./components/HostelMainDashboard";
import HostelOfficeDashboard from "./components/HostelOfficeBillingDashboard";
import AttendanceReport from "./components/AttendanceReport";
import DuesUpload from "./components/DuesUpload";
import StudentDetailsUpload from "./components/StudentDetailsUpload";
import HostelOfficeLogin from "./components/HostelOfficeLogin";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HostelOfficeLogin />} />
        <Route path="/hostel/dashboard" element={<HostelMainDashboard />} />
        <Route path="/hostel/uploads" element={<StudentDetailsUpload/>} />
        <Route path="/hostel/attendance" element={<AttendanceReport/> } />
        <Route path="/hostel/billing" element={<HostelOfficeDashboard />} />
        <Route path="/hostel/dues" element={<DuesUpload />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App; // 👈 put it here
