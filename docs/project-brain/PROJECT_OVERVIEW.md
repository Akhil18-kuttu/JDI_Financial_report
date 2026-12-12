# Project Overview: JDI Financial Manager

## 1. Project Purpose
The **JDI Financial Manager** is a comprehensive wealth management, client onboarding, and financial planning advisory platform built for **JDI Wealth** (https://www.jdiwealth.com/).

The platform serves two primary user personas:
1. **Clients (Public/Self-Service)**: Complete an 11-step structured financial intake wizard capturing personal details, family members, income, expenses, assets, liabilities, existing investments, financial goals, and retirement expectations.
2. **Wealth Advisors & Administrators**: Review incoming submissions, verify client financial data, fine-tune financial assumptions, execute mathematical projections across 38 core financial equations, and generate pixel-perfect 2-page printable advisory reports.

---

## 2. Technology Stack Summary

| Layer | Technology | Version | Location |
|---|---|---|---|
| **Frontend Framework** | Next.js (App Router) | 16.4.5 | `frontend/` |
| **Frontend Runtime** | React | 19.3.0 | `frontend/` |
| **Styling** | Tailwind CSS (PostCSS/Turbopack) | 4.3.5 | `frontend/` |
| **Forms & Validation** | React Hook Form & Zod | 7.91.0 / 4.6.7 | `frontend/` |
| **Backend Framework** | NestJS | 10.4.15 | `server/` |
| **Backend Runtime** | Node.js / Express | 5.0.0 | `server/` |
| **Language** | TypeScript | 5.7.3 | `server/` |
| **Database** | MongoDB Atlas via Mongoose | 8.9.5 | Cloud Atlas |
| **Auth & Security** | JWT (`jsonwebtoken`) & `bcryptjs` | 9.0.3 / 3.0.3 | `server/src/auth/` |

---

## 3. High-Level System Workflow
```
[Client] ──▶ Multi-step Wizard (/form) ──▶ Next.js (/form) ──▶ NestJS API (/api/submissions) ──▶ MongoDB Atlas
                                                                                                    │
[Advisor/Admin] ──▶ Login (/adminlogin) ──▶ Portal (/admin) ◀── NestJS API (JWT Authenticated) ◀─────┘
                         │
                         ├──▶ Client Editor (/admin/edit?id=...)
                         └──▶ Printable 2-Page Report (/admin/report?id=...)
```

---

## 4. Current Repository State & Organization
- `frontend/`: Standalone Next.js 16 application running on `http://localhost:3000`.
- `server/`: Standalone NestJS 10 application running on `http://localhost:5000/api`.
- Database: Cloud-hosted MongoDB Atlas cluster configured via `MONGODB_URI` in `server/.env`.
- Note: The project previously lived as a single Next.js prototype with client-side localStorage and has been bifurcated into a `frontend/` and `server/` monorepo structure.
