# Deployment: Production Architecture & Environment Configuration

## 1. Production Topology

```
Public Traffic (Internet)
       │
       ▼ HTTPS (Port 443)
Cloudflare (DDoS Mitigation, SSL Termination, DNS)
       │
       ▼ Strict TLS
Nginx Reverse Proxy (Virtual Host: advisory.jdiwealth.com)
       ├── /api/*   ──▶ Reverse Proxy to http://127.0.0.1:5000 (NestJS)
       └── /*       ──▶ Reverse Proxy to http://127.0.0.1:3000 (Next.js)
                             │
                             ▼ Secure TLS Connection (Port 27017)
                     MongoDB Atlas (IP Whitelisted to Server Only)
```

---

## 2. Environment Variables Specification

### Server (`server/.env`)
| Variable | Example Value | Description |
|---|---|---|
| `PORT` | `5000` | Port for NestJS backend |
| `NODE_ENV` | `production` | Node environment |
| `MONGODB_URI` | `mongodb+srv://<user>:<password>@cluster0...` | MongoDB Atlas TLS connection URI |
| `JWT_SECRET` | *(64-char high-entropy string)* | Secret for signing JWTs |
| `CORS_ORIGIN` | `https://advisory.jdiwealth.com` | Allowed frontend origin |

### Frontend (`frontend/.env.production`)
| Variable | Example Value | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://advisory.jdiwealth.com/api` | Public backend endpoint |

---

## 3. Production Deployment Rules
1. **Never Commit Secrets**: Never commit `.env` or production credentials to Git. Use environment secret vaults or CI/CD secrets injection.
2. **IP Whitelisting**: MongoDB Atlas Network Access must restrict access exclusively to the production server's static egress IP address.
3. **Process Supervision**: Run both frontend and backend using PM2 with automatic crash restarts and cluster mode where appropriate:
   ```bash
   pm2 start ecosystem.config.js
   pm2 save
   ```
4. **HTTPS / HSTS**: External traffic must strictly use HTTPS with HTTP to HTTPS 301 redirects and HSTS headers.
