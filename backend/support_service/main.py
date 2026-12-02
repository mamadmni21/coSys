"""Support Service (Port 8002).

Provides merchant account lookup, support ticket management, filtering,
creation, and deterministic demo data reset endpoints with full Pydantic
validation and MCP-friendly route docstrings.
"""

from __future__ import annotations

import json
from enum import Enum
from pathlib import Path
from typing import Annotated, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Path as ApiPath, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

SEED_FILE = Path(__file__).resolve().parent.parent / "seed_data" / "support_seed.json"


class MerchantTier(str, Enum):
    """Commercial support tier assigned to a merchant account."""

    STANDARD = "STANDARD"
    ENTERPRISE = "ENTERPRISE"


class TicketPriority(str, Enum):
    """Urgency classification for support tickets."""

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class TicketStatus(str, Enum):
    """Workflow status of a support ticket."""

    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"


class Merchant(BaseModel):
    """Represents a B2B merchant account and its assigned account owner."""

    id: str = Field(..., description="Unique merchant identifier (e.g., merch-ent-01).")
    name: str = Field(..., description="Legal or commercial merchant display name.")
    tier: MerchantTier = Field(..., description="Service tier (STANDARD or ENTERPRISE).")
    account_owner: str = Field(..., description="Primary customer success or support owner.")


class Ticket(BaseModel):
    """Represents a merchant support ticket optionally linked to a shipment."""

    id: str = Field(..., description="Unique ticket identifier (e.g., TKT-5001).")
    merchant_id: str = Field(..., description="Identifier of the merchant reporting the issue.")
    shipment_id_ref: Optional[str] = Field(
        default=None,
        description="Optional reference to a fulfillment shipment ID (e.g., SHP-1001).",
    )
    subject: str = Field(..., min_length=3, max_length=200, description="Short ticket summary.")
    priority: TicketPriority = Field(..., description="Ticket urgency level.")
    status: TicketStatus = Field(..., description="Current ticket workflow status.")
    notes: str = Field(default="", description="Detailed investigation notes or context.")


class TicketFilterParams(BaseModel):
    """Validated query parameters for filtering support tickets."""

    status: Optional[TicketStatus] = Field(
        default=None,
        description="Filter tickets by workflow status (OPEN, IN_PROGRESS, RESOLVED).",
    )
    priority: Optional[TicketPriority] = Field(
        default=None,
        description="Filter tickets by priority (LOW, MEDIUM, HIGH, CRITICAL).",
    )
    merchant_id: Optional[str] = Field(
        default=None,
        min_length=1,
        max_length=64,
        description="Filter tickets belonging to a specific merchant ID.",
    )


class CreateTicketRequest(BaseModel):
    """Request payload for creating a new merchant support ticket."""

    merchant_id: str = Field(
        ...,
        min_length=1,
        max_length=64,
        description="Existing merchant ID associated with the ticket.",
    )
    shipment_id_ref: Optional[str] = Field(
        default=None,
        max_length=64,
        description="Optional related shipment ID (e.g., SHP-1002).",
    )
    subject: str = Field(
        ...,
        min_length=3,
        max_length=200,
        description="Concise description of the merchant issue.",
    )
    priority: TicketPriority = Field(
        default=TicketPriority.MEDIUM,
        description="Requested ticket priority (LOW, MEDIUM, HIGH, CRITICAL).",
    )
    notes: str = Field(
        default="",
        max_length=2000,
        description="Supporting context, SLA details, or merchant instructions.",
    )


class HealthResponse(BaseModel):
    """Service health and dataset summary response."""

    service: str
    status: str
    port: int
    merchant_count: int
    ticket_count: int


class ResetResponse(BaseModel):
    """Confirmation payload returned after resetting in-memory demo state."""

    status: str
    message: str
    merchants_restored: int
    tickets_restored: int


class SupportStore:
    """In-memory JSON-backed store for merchants and support tickets."""

    def __init__(self, seed_path: Path) -> None:
        self._seed_path = seed_path
        self.merchants: Dict[str, Merchant] = {}
        self.tickets: Dict[str, Ticket] = {}
        self._next_ticket_num = 5007
        self.reset()

    def reset(self) -> None:
        """Reload initial merchants and tickets from the seed JSON file."""
        raw = json.loads(self._seed_path.read_text(encoding="utf-8"))
        self.merchants = {
            item["id"]: Merchant.model_validate(item) for item in raw.get("merchants", [])
        }
        self.tickets = {
            item["id"]: Ticket.model_validate(item) for item in raw.get("tickets", [])
        }
        self._next_ticket_num = 5000 + len(self.tickets) + 1

    def generate_ticket_id(self) -> str:
        """Generate the next sequential human-readable ticket identifier."""
        ticket_id = f"TKT-{self._next_ticket_num}"
        self._next_ticket_num += 1
        return ticket_id


store = SupportStore(SEED_FILE)

app = FastAPI(
    title="Support Service",
    description=(
        "Merchant support operations and ticket management service (Port 8002). "
        "Exposes merchant directory, multi-filter ticket search, and ticket creation."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get(
    "/health",
    response_model=HealthResponse,
    summary="Check support service health",
    tags=["Health"],
)
def get_health() -> HealthResponse:
    """Return operational health status and current in-memory record counts for support_service."""
    return HealthResponse(
        service="support_service",
        status="ok",
        port=8002,
        merchant_count=len(store.merchants),
        ticket_count=len(store.tickets),
    )


@app.get(
    "/merchants",
    response_model=List[Merchant],
    summary="List all merchants",
    tags=["Merchants"],
)
def list_merchants() -> List[Merchant]:
    """Return all registered merchant accounts including tier (STANDARD/ENTERPRISE) and account_owner."""
    return list(store.merchants.values())


@app.get(
    "/merchants/{merchant_id}",
    response_model=Merchant,
    summary="Get merchant details by ID",
    tags=["Merchants"],
)
def get_merchant(
    merchant_id: Annotated[str, ApiPath(description="Unique merchant ID (e.g., merch-ent-01).")],
) -> Merchant:
    """Retrieve a single merchant account profile by merchant_id."""
    merchant = store.merchants.get(merchant_id)
    if merchant is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Merchant '{merchant_id}' not found.",
        )
    return merchant


@app.get(
    "/tickets",
    response_model=List[Ticket],
    summary="List support tickets with optional filters",
    tags=["Tickets"],
)
def list_tickets(
    filters: Annotated[TicketFilterParams, Depends()],
) -> List[Ticket]:
    """List support tickets, optionally filtered by status, priority, and/or merchant_id."""
    results = list(store.tickets.values())
    if filters.status is not None:
        results = [t for t in results if t.status == filters.status]
    if filters.priority is not None:
        results = [t for t in results if t.priority == filters.priority]
    if filters.merchant_id is not None:
        results = [t for t in results if t.merchant_id == filters.merchant_id]
    return results


@app.get(
    "/tickets/{ticket_id}",
    response_model=Ticket,
    summary="Get support ticket details by ID",
    tags=["Tickets"],
)
def get_ticket(
    ticket_id: Annotated[str, ApiPath(description="Unique ticket ID (e.g., TKT-5001).")],
) -> Ticket:
    """Retrieve full details for a single support ticket by ticket_id."""
    ticket = store.tickets.get(ticket_id)
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Ticket '{ticket_id}' not found.",
        )
    return ticket


@app.post(
    "/tickets",
    response_model=Ticket,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new support ticket",
    tags=["Tickets"],
)
def create_ticket(payload: CreateTicketRequest) -> Ticket:
    """Create and persist a new OPEN support ticket for an existing merchant account."""
    if payload.merchant_id not in store.merchants:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cannot create ticket: merchant '{payload.merchant_id}' does not exist.",
        )

    ticket = Ticket(
        id=store.generate_ticket_id(),
        merchant_id=payload.merchant_id,
        shipment_id_ref=payload.shipment_id_ref,
        subject=payload.subject,
        priority=payload.priority,
        status=TicketStatus.OPEN,
        notes=payload.notes,
    )
    store.tickets[ticket.id] = ticket
    return ticket


@app.post(
    "/reset",
    response_model=ResetResponse,
    summary="Reset support demo data",
    tags=["Demo Utilities"],
)
def reset_support_data() -> ResetResponse:
    """Restore in-memory merchants and tickets back to the original JSON seed snapshot."""
    store.reset()
    return ResetResponse(
        status="reset",
        message="Support service restored to pre-seeded JSON state.",
        merchants_restored=len(store.merchants),
        tickets_restored=len(store.tickets),
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
