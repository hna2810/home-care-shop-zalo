import { Component, ReactNode } from "react";
import { STORE_KEY } from "@/hooks";

// Lỗi bất ngờ: không để trắng màn hình. Xóa dữ liệu lưu tạm rồi cho khách tải lại.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };

  static getDerivedStateFromError() {
    return { err: true };
  }

  reset = () => {
    try {
      localStorage.removeItem(STORE_KEY);
    } catch {}
    window.location.reload();
  };

  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 32, textAlign: "center", background: "#F7F4EF" }}>
        <div>
          <p style={{ fontWeight: 800, fontSize: 18, color: "#17252F" }}>Có lỗi nhỏ khi hiển thị</p>
          <p style={{ fontSize: 13, color: "#56616B", marginTop: 6 }}>Mẹ bấm tải lại giúp Home Care nhé</p>
          <button onClick={this.reset} style={{ marginTop: 20, height: 48, padding: "0 28px", borderRadius: 16, background: "#0E7A8C", color: "#fff", fontWeight: 800, fontSize: 15 }}>
            Tải lại
          </button>
        </div>
      </div>
    );
  }
}
