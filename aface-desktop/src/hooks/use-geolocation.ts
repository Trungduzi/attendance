import { useCallback, useState } from "react";

export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy: number | null;
  isMock?: boolean;
}

export function useGeolocation() {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getPosition = useCallback(() => {
    if (window.aface) {
      setLoading(true);
      setPosition(null);
      setError(null);
      window.aface.locate().then(setPosition).catch(() => {
        setError("Không lấy được vị trí. Bật Dịch vụ vị trí và quyền truy cập cho ứng dụng máy tính trong Cài đặt Windows, rồi thử lại.");
      }).finally(() => setLoading(false));
      return;
    }
    if (!navigator.geolocation) {
      setError("Trình duyệt không hỗ trợ GPS");
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // mock detection: accuracy suspiciously low + WebView flag; browser cannot truly detect mock,
        // but we flag if accuracy is 0 or suspicious
        const acc = pos.coords.accuracy;
        const mock = acc === 0 || (acc != null && acc < 5 && /wv|WebView/i.test(navigator.userAgent));
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: acc, isMock: mock });
        setLoading(false);
      },
      (err) => {
        setPosition(null);
        let msg = err.message;
        if (err.code === 1) msg = "Bạn đã từ chối chia sẻ vị trí. Vui lòng bật GPS và cho phép truy cập.";
        if (err.code === 2) msg = "Không xác định được vị trí. Kiểm tra GPS/kết nối.";
        if (err.code === 3) msg = "Hết thời gian lấy vị trí. Thử lại.";
        setError(msg);
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  return { position, error, loading, getPosition };
}

