// src/components/HostelOfficerLogin.tsx
import React, { useState, type JSX } from "react";
import { useNavigate } from "react-router-dom";
import { FaUserTie } from "react-icons/fa";
import {
  Container,
  Row,
  Col,
  Card,
  Form,
  Button,
  InputGroup,
  Spinner,
  Alert,
} from "react-bootstrap";
import { API_BASE_URL } from "../config";
import { FaEnvelope, FaLock, FaEye, FaEyeSlash } from "react-icons/fa";

interface FormState {
  email: string;
  password: string;
  remember: boolean;
}

interface Errors {
  email?: string;
  password?: string;
  [key: string]: string | undefined;
}

export default function HostelOfficerLogin(): JSX.Element {
  const [form, setForm] = useState<FormState>({
    email: "",
    password: "",
    remember: false,
  });
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const navigate = useNavigate();

  const validate = (): boolean => {
    const e: Errors = {};
    if (!form.email) e.email = "Email is required";
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email))
      e.email = "Enter a valid email";
    if (!form.password) e.password = "Password is required";
    else if (form.password.length < 6)
      e.password = "Password must be at least 6 characters";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError("");
  };

  const handleSubmit = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setServerError("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/hostelOfficerLogin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          remember: form.remember,
        }),
      });

      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (payload && Array.isArray(payload.errors)) {
          const serverFieldErrors: Errors = {};
          payload.errors.forEach((err: any) => {
            if (err.param)
              serverFieldErrors[err.param as keyof FormState] = err.msg;
          });
          setErrors(serverFieldErrors);
          throw new Error("Validation failed");
        }
        throw new Error(payload.message || "Login failed");
      }

      // backend returns { token, user } (and optionally authToken)
      const token = (payload.authToken as string) ?? (payload.token as string);
      const user = payload.user ?? null;

      if (!token) throw new Error("No token returned from server");

      // normalize stored user role to lowercase for consistent checks across app
      const storedUser = user
        ? { ...user, role: user.role ? user.role.toString().toLowerCase() : user.role }
        : null;

      const storage: Storage = form.remember ? localStorage : sessionStorage;

      // store token under canonical key plus legacy key for compatibility
      storage.setItem("authToken", token);
      storage.setItem("token", token);

      if (storedUser) {
        storage.setItem("authUser", JSON.stringify(storedUser));
        storage.setItem("user", JSON.stringify(user)); // keep original as well
      }

      // helpful debug logs (remove for prod if desired)
      // eslint-disable-next-line no-console
      console.log("Saved authToken (first 20 chars):", token.slice?.(0, 20) + "...");
      // eslint-disable-next-line no-console
      console.log("Saved authUser:", storedUser);

      navigate("/hostel/dashboard", { replace: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      // eslint-disable-next-line no-console
      console.error(err);
      if (message !== "Validation failed")
        setServerError(message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="d-flex align-items-center justify-content-center vh-100"
      style={{
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
      }}
    >
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} sm={10} md={8} lg={5} xl={4}>
            <Card
              className="shadow-lg border-0"
              style={{ borderRadius: "20px", overflow: "hidden" }}
            >
              <Card.Body className="p-4">
                <div className="text-center mb-4">
                  <div
                    className="d-flex align-items-center justify-content-center mx-auto mb-3"
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: "16px",
                      background: "linear-gradient(135deg, #667eea, #764ba2)",
                      boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                    }}
                  >
                    <FaUserTie size={36} color="white" />
                  </div>
                  <h4 className="mt-2 fw-bold text-dark">
                    Hostel Officer Login
                  </h4>
                  <p className="text-muted small">
                    Sign in to manage attendance and hostel operations
                  </p>
                </div>

                {serverError && <Alert variant="danger">{serverError}</Alert>}

                <Form noValidate onSubmit={handleSubmit}>
                  <Form.Group className="mb-3" controlId="email">
                    <Form.Label>Email address</Form.Label>
                    <InputGroup>
                      <InputGroup.Text>
                        <FaEnvelope />
                      </InputGroup.Text>
                      <Form.Control
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={onChange}
                        isInvalid={!!errors.email}
                        placeholder="officer@example.com"
                        autoComplete="username"
                        required
                      />
                      <Form.Control.Feedback type="invalid">
                        {errors.email}
                      </Form.Control.Feedback>
                    </InputGroup>
                  </Form.Group>

                  <Form.Group className="mb-3" controlId="password">
                    <Form.Label>Password</Form.Label>
                    <InputGroup>
                      <InputGroup.Text>
                        <FaLock />
                      </InputGroup.Text>
                      <Form.Control
                        type={showPassword ? "text" : "password"}
                        name="password"
                        value={form.password}
                        onChange={onChange}
                        isInvalid={!!errors.password}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        required
                      />
                      <Button
                        variant="outline-secondary"
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <FaEyeSlash /> : <FaEye />}
                      </Button>
                      <Form.Control.Feedback type="invalid">
                        {errors.password}
                      </Form.Control.Feedback>
                    </InputGroup>
                  </Form.Group>

                  <Form.Group className="mb-3 d-flex justify-content-between align-items-center">
                    <Form.Check
                      type="checkbox"
                      label="Remember me"
                      name="remember"
                      checked={form.remember}
                      onChange={onChange}
                      id="remember"
                    />
                    <a
                      href="#"
                      className="small text-primary"
                      onClick={(e) => {
                        e.preventDefault();
                        alert("Password reset flow not implemented yet");
                      }}
                    >
                      Forgot password?
                    </a>
                  </Form.Group>

                  <div className="d-grid mb-3">
                    <Button
                      type="submit"
                      disabled={loading}
                      style={{
                        background: "linear-gradient(135deg, #667eea, #764ba2)",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "500",
                        padding: "0.6rem",
                      }}
                    >
                      {loading ? (
                        <>
                          <Spinner
                            as="span"
                            animation="border"
                            size="sm"
                            role="status"
                            aria-hidden="true"
                          />{" "}
                          Signing in...
                        </>
                      ) : (
                        "Sign in"
                      )}
                    </Button>
                  </div>

                  <div className="text-center text-muted small">
                    Not an officer?{" "}
                    <a href="#" onClick={(e) => e.preventDefault()}>
                      Contact admin
                    </a>
                  </div>
                </Form>
              </Card.Body>
              <Card.Footer className="text-center small text-muted bg-light">
                © {new Date().getFullYear()} Hostel Management
              </Card.Footer>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  );
}
