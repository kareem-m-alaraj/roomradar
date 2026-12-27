import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import App from "./App";
import RequireAuth from "./components/RequireAuth";
import AuthProvider from "./contexts/AuthContext";
import ThemeProvider from "./contexts/ThemeContext";
import ToastProvider from "./contexts/ToastContext";
import "./index.css";
import AdminPage from "./pages/AdminPage";
import BookingPage from "./pages/BookingPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import ExamsPage from "./pages/ExamsPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import NotFoundPage from "./pages/NotFoundPage";
import ProfilePage from "./pages/ProfilePage";
import RoomPage from "./pages/RoomPage";
import SchedulePage from "./pages/SchedulePage";
import SignUpPage from "./pages/SignUpPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <App>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/rooms/:id" element={<RoomPage />} />
                <Route path="/book/:roomId" element={<RequireAuth><BookingPage /></RequireAuth>} />
                <Route path="/schedule" element={<SchedulePage />} />
                <Route path="/exams" element={<ExamsPage />} />
                <Route path="/my-bookings" element={<RequireAuth><MyBookingsPage /></RequireAuth>} />
                <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
                <Route path="/change-password" element={<RequireAuth><ChangePasswordPage /></RequireAuth>} />
                <Route path="/admin" element={<RequireAuth role="admin"><AdminPage /></RequireAuth>} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignUpPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </App>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
);
