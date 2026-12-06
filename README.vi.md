<div align="center">

# HomeSpace Web

**Ứng dụng web cho khách hàng: tìm, thuê và quản lý nhà.**

**Tiếng Việt** · [English](README.md)

![Next.js 16](https://img.shields.io/badge/Next.js%2016-2563eb?style=flat-square) ![React 19](https://img.shields.io/badge/React%2019-2563eb?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-2563eb?style=flat-square) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS%204-2563eb?style=flat-square) ![Last commit](https://img.shields.io/github/last-commit/homespace-platform/hs-web-app?style=flat-square&label=last%20commit) ![Commits](https://img.shields.io/github/commit-activity/t/homespace-platform/hs-web-app?style=flat-square&label=commits)

</div>

---

## Tổng quan

Giao diện công khai của HomeSpace, xây dựng bằng Next.js và triển khai trên Vercel. Người thuê tìm tin trên bản đồ, đặt lịch xem, gửi yêu cầu thuê, ký hợp đồng và thanh toán; chủ nhà đăng và quản lý tin, chi nhánh. Đăng nhập qua Keycloak, mọi dữ liệu đi qua API Gateway.

## Tính năng chính

- **Tìm kiếm** — lọc theo tỉnh/phường Việt Nam, bản đồ tiện ích xung quanh (VietMap), yêu thích và lịch sử xem.
- **Quy trình thuê** — lịch xem nhà, yêu cầu thuê, đặt cọc và báo giá thanh toán.
- **Quản lý** — tin đăng, chi nhánh, hợp đồng và hóa đơn cho chủ nhà.
- **Chat và gọi** — tin nhắn realtime, gọi thoại/video (Agora).
- **Trợ lý AI, tin tức, thông báo, hội viên, KYC.**
- **Web push** qua Firebase.

## Vai trò trong hệ thống

| | |
|---|---|
| **Cổng / điểm truy cập** | `3000 (dev)` |
| **Phụ thuộc** | API Gateway, Keycloak, Notification WebSocket, VietMap, Firebase |
| **Được dùng bởi** | End users (browser) |
| **Triển khai** | Vercel |

### Kiến trúc

```mermaid
flowchart LR
    web["Web<br/>Next.js"] & mobile["Mobile<br/>Expo"] & admin["Admin<br/>React + Vite"] --> gw["API Gateway<br/>:8080"]
    gw --> core["Core API<br/>:8081"] & ai["AI Service<br/>:8084"] & chat["Chat<br/>:8082"] & news["News<br/>:8083"] & notif["Notification<br/>:8085"]
    gw -. discovery .-> eureka["Discovery<br/>:8761"]
    kc["Keycloak"] -. JWT .-> gw
    core --> pg[("PostgreSQL")] & redis[("Redis")]
    core --> chain["Smart contracts<br/>Sepolia"]
    ai --> pgv[("pgvector")] & mongo[("MongoDB")]
    ai -. price model .- ml["Machine learning lab"]
    chat & news & notif --> mongo
    core & chat & news & kc --> kafka{{"Kafka"}} --> notif
    classDef cur fill:#2563eb,stroke:#1e3a8a,color:#fff,stroke-width:3px
    class web cur
```

## Công nghệ

| Hạng mục | Công nghệ |
|---|---|
| Language | TypeScript 5 |
| Framework | Next.js 16 (App Router), React 19 |
| Styling | Tailwind CSS 4 |
| Auth | keycloak-js |
| Realtime / media | Socket.IO, Agora RTC, VietMap GL |

## Bắt đầu

**Yêu cầu:** Node.js ≥ 22 và backend (gateway + Keycloak) đang chạy, hoặc dùng URL staging.

**Chạy local**

```bash
cp .env.example .env.development
npm install
npm run sync:data     # snapshot of provinces and wards
npm run dev
```

**Kiểm thử và build**

```bash
npm run lint
npm run build
```

## Cấu hình

Biến hiển thị ở trình duyệt có tiền tố `NEXT_PUBLIC_` (xem `.env.example`): Keycloak, URL gateway, socket thông báo, Firebase, khóa bản đồ VietMap. Chúng được đóng gói lúc build nên phải đặt trước `npm run build`. Không đặt khóa bí mật ở đây.

## Cấu trúc thư mục

| Đường dẫn | Mô tả |
|---|---|
| `app/` | Các route (App Router) |
| `components/` | Component giao diện |
| `features/` | Module theo tính năng |
| `services/` | Client gọi API gateway |
| `data/` | Snapshot tỉnh/phường |
| `tests/` | Test Node |
| `docs/` | Ghi chú luồng và test case |

## Tài liệu

- [Ghi chú bản đồ, dữ liệu địa chỉ và bảo trì](docs/DEV_NOTES.md)
- [Cài đặt thông báo trình duyệt](NOTIFICATION_BROWSER_SETUP.md)

## Repo liên quan

[`hs-gateway-server`](https://github.com/homespace-platform/hs-gateway-server) · [`hs-mobile-app`](https://github.com/homespace-platform/hs-mobile-app) · [`hs-admin-portal`](https://github.com/homespace-platform/hs-admin-portal) · [`hs-core-api`](https://github.com/homespace-platform/hs-core-api)

---

<div align="center">

Thuộc **[Nền tảng HomeSpace](https://github.com/homespace-platform)**

</div>
