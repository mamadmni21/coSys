# CoSys by PT Sepuh Trismatek Nusa — Dual-Service Demo (`fulfillment_service` + `support_service`)

This project includes:
1. **Two standalone Python FastAPI microservices** designed for simultaneous local execution and clean MCP tool discovery (`synapse build --discover`):
   - `fulfillment_service` on **port 8001** (`/backend/fulfillment_service/main.py`)
   - `support_service` on **port 8002** (`/backend/support_service/main.py`)
2. **A responsive React + Chart.js Operations Dashboard** backed by **Firebase Authentication** (Google & Email/Password) and **Cloud Firestore** (`dinesys-dbp`) for real-time ticket resolution times, agent performance metrics, SLA tracking, and interactive fulfillment rescheduling.

---

## 1. Starting Both FastAPI Backend Services

### Prerequisites
- Python 3.10+

### Install Python Dependencies
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Option A: Start Both Servers Together
```bash
chmod +x backend/scripts/start_services.sh backend/scripts/reset_demo.sh
./backend/scripts/start_services.sh
```

### Option B: Start in Two Separate Terminals
Terminal 1 (`fulfillment_service` on port **8001**):
```bash
uvicorn main:app --app-dir backend/fulfillment_service --host 0.0.0.0 --port 8001 --reload
```

Terminal 2 (`support_service` on port **8002**):
```bash
uvicorn main:app --app-dir backend/support_service --host 0.0.0.0 --port 8002 --reload
```

Interactive OpenAPI docs are available at:
- `http://localhost:8001/docs` (`fulfillment_service`)
- `http://localhost:8002/docs` (`support_service`)

---

## 2. Pre-Seeded Demo Scenario & Clean Reset

Both services load deterministic initial state from `backend/seed_data/`:
- **Enterprise Merchant 1 (`merch-ent-01`, Apex Global Logistics)**: Has delayed shipment `SHP-1001` (`SKU-IND-402`, `available_qty: 8 <= reorder_threshold: 25`) AND open `CRITICAL` ticket `TKT-5001` referencing `shipment_id_ref: "SHP-1001"`.
- **Enterprise Merchant 2 (`merch-ent-02`, Northstar Cold Chain)**: Has delayed shipment `SHP-1002` AND open `HIGH` ticket `TKT-5002` with `shipment_id_ref: null` (requiring cross-service lookup by merchant ID).

### Resetting Demo Data Between Runs
Run the helper script or call `/reset` on both services:
```bash
./backend/scripts/reset_demo.sh
```
Or individually:
```bash
curl -X POST http://localhost:8001/reset
curl -X POST http://localhost:8002/reset
```

---

## 3. Sample `curl` Commands

### `fulfillment_service` (Port 8001)
```bash
# Health check
curl -s http://localhost:8001/health | python3 -m json.tool

# List all delayed shipments
curl -s "http://localhost:8001/shipments?status=DELAYED" | python3 -m json.tool

# Filter shipments by merchant
curl -s "http://localhost:8001/shipments?merchant_id=merch-ent-01" | python3 -m json.tool

# Get single shipment
curl -s http://localhost:8001/shipments/SHP-1001 | python3 -m json.tool

# Check low-stock inventory items (available_qty <= reorder_threshold)
curl -s "http://localhost:8001/inventory?low_stock_only=true" | python3 -m json.tool

# Reschedule a delayed shipment's ETA with an operational note
curl -s -X POST http://localhost:8001/shipments/SHP-1001/reschedule \
  -H "Content-Type: application/json" \
  -d '{"eta_date": "2026-12-09", "status_note": "Expedited air freight allocated from Dallas hub"}' \
  | python3 -m json.tool
```

### `support_service` (Port 8002)
```bash
# Health check
curl -s http://localhost:8002/health | python3 -m json.tool

# List all merchants
curl -s http://localhost:8002/merchants | python3 -m json.tool

# Get single merchant
curl -s http://localhost:8002/merchants/merch-ent-02 | python3 -m json.tool

# List OPEN HIGH/CRITICAL tickets
curl -s "http://localhost:8002/tickets?status=OPEN&priority=CRITICAL" | python3 -m json.tool
curl -s "http://localhost:8002/tickets?merchant_id=merch-ent-02" | python3 -m json.tool

# Get single ticket
curl -s http://localhost:8002/tickets/TKT-5001 | python3 -m json.tool

# Create a new support ticket
curl -s -X POST http://localhost:8002/tickets \
  -H "Content-Type: application/json" \
  -d '{
    "merchant_id": "merch-ent-02",
    "shipment_id_ref": "SHP-1002",
    "subject": "Customs broker authorization confirmed for Rotterdam hold",
    "priority": "HIGH",
    "notes": "Requested priority release verification with carrier."
  }' | python3 -m json.tool
```

---

## 4. Live Hackathon Demo: Adding `POST /tickets/{ticket_id}/escalate` for `synapse build --discover`

> **LIVE DEMO GUIDE**: Follow these steps during the hackathon demo to expose a new escalation MCP tool and re-discover it live with `synapse build --discover`.

### Step 1: Add the Pydantic Request Model to `backend/support_service/main.py`
Paste this model right below `CreateTicketRequest`:

```python
class EscalateTicketRequest(BaseModel):
    """Request payload for escalating an existing support ticket."""

    escalation_reason: str = Field(
        ...,
        min_length=5,
        max_length=500,
        description="Justification for escalating ticket priority and notifying duty leadership.",
    )
    escalate_to_priority: TicketPriority = Field(
        default=TicketPriority.CRITICAL,
        description="Target priority level after escalation (defaults to CRITICAL).",
    )
    assigned_lead: Optional[str] = Field(
        default="On-Call VP Operations",
        max_length=120,
        description="Executive or engineering escalation owner.",
    )
```

### Step 2: Add the Route Handler to `backend/support_service/main.py`
Paste this endpoint right below `create_ticket`:

```python
@app.post(
    "/tickets/{ticket_id}/escalate",
    response_model=Ticket,
    summary="Escalate a support ticket to critical priority",
    tags=["Tickets"],
)
def escalate_ticket(
    ticket_id: Annotated[str, ApiPath(description="Unique ticket ID to escalate (e.g., TKT-5002).")],
    payload: EscalateTicketRequest,
) -> Ticket:
    """Escalate an existing support ticket to a higher priority, move it to IN_PROGRESS if OPEN, and append an audit escalation note."""
    ticket = store.tickets.get(ticket_id)
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Ticket '{ticket_id}' not found.",
        )

    escalation_entry = (
        f"[ESCALATED to {payload.escalate_to_priority.value} -> {payload.assigned_lead}] "
        f"{payload.escalation_reason}"
    )
    updated_notes = f"{ticket.notes}\n{escalation_entry}".strip()
    next_status = (
        TicketStatus.IN_PROGRESS
        if ticket.status == TicketStatus.OPEN
        else ticket.status
    )

    updated = ticket.model_copy(
        update={
            "priority": payload.escalate_to_priority,
            "status": next_status,
            "notes": updated_notes,
        }
    )
    store.tickets[ticket_id] = updated
    return updated
```

### Step 3: Verify & Re-Discover with Synapse
Because `--reload` is active on Uvicorn, saving `main.py` updates the OpenAPI schema immediately. Run:
```bash
synapse build --discover
```
Then test the new endpoint:
```bash
curl -s -X POST http://localhost:8002/tickets/TKT-5002/escalate \
  -H "Content-Type: application/json" \
  -d '{
    "escalation_reason": "Enterprise cold-chain SLA breach imminent on SHP-1002",
    "escalate_to_priority": "CRITICAL",
    "assigned_lead": "Marcus Vance (VP Escalations)"
  }' | python3 -m json.tool
```

---

## 5. Firebase Auth & Firestore Setup (`dinesys-dbp`)

The React analytics dashboard uses Firebase Project **`dinesys-dbp`**:
- **Google Sign-In** works immediately out of the box.
- **Email/Password Sign-In**: If not yet enabled on `dinesys-dbp`, open the Firebase Console -> **Authentication -> Sign-in method -> Email/Password** and toggle it **Enabled**.

---

## 6. Deploying to Vercel

This project is preconfigured for static SPA hosting on **Vercel** (`vercel.json`, `.vercelignore`, and `vite.config.ts`).

### Project Settings
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Node.js Version**: `20.x` or newer (`>=20.0.0` in `package.json`)

### Required Post-Deploy Step: Firebase Authorized Domains
After Vercel assigns your deployment URL (for example `https://your-app.vercel.app` or a custom domain):
1. Open the **Firebase Console** for project **`dinesys-dbp`**.
2. Go to **Authentication -> Settings -> Authorized domains**.
3. Click **Add domain** and add your Vercel domain (`your-app.vercel.app`, and any custom domain).

Without this step, Google Sign-In popups will be blocked by Firebase Auth on the deployed URL.

### Optional Environment Variables (Vercel Dashboard)
The React dashboard persists and syncs operational workspaces directly with Firebase Auth & Cloud Firestore out of the box. If you also deploy the Python FastAPI backends (`fulfillment_service` and `support_service`) to a public HTTPS host and want the **API Explorer** tab to target them instead of `http://localhost:8001` / `8002`, add these environment variables in Vercel (**Project Settings -> Environment Variables**):
- `VITE_FULFILLMENT_API_URL` (e.g., `https://fulfillment.example.com`)
- `VITE_SUPPORT_API_URL` (e.g., `https://support.example.com`)

---

## 7. Publishing to a Public GitHub Repository

This repository is configured for safe public GitHub hosting:
- **No private secrets committed**: `.gitignore` excludes `.env*` (keeping only `.env.example`), `node_modules/`, `dist/`, `.vercel/`, Python `.venv/` / `__pycache__/`, and Firebase debug logs.
- **Public Firebase client config (`firebase-applet-config.json`)**: Firebase web `apiKey` / `projectId` values are public app identifiers—access control is enforced by `firestore.rules` (authenticated + email-verified ownership). As an extra hardening step for public repositories, you can restrict the browser API key by **HTTP referrer** (`localhost:*` and `https://*.vercel.app/*`) in **Google Cloud Console -> APIs & Services -> Credentials**.
- **CI included**: `.github/workflows/ci.yml` automatically validates TypeScript types, Firestore security rules (`eslint`), Vite production builds, and FastAPI syntax/seed JSON on push and pull requests.

### Quick Push Commands
```bash
git init
git add .
git commit -m "Initial commit: CoSys by PT Sepuh Trismatek Nusa"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```


