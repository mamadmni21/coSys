"""Fulfillment Service (Port 8001).

Provides shipment tracking, warehouse inventory visibility, ETA rescheduling,
and deterministic demo data reset endpoints with full Pydantic validation and
MCP-friendly route docstrings.
"""

from __future__ import annotations

import json
from datetime import date
from enum import Enum
from pathlib import Path
from typing import Annotated, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Path as ApiPath, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

SEED_FILE = Path(__file__).resolve().parent.parent / "seed_data" / "fulfillment_seed.json"


class ShipmentStatus(str, Enum):
    """Allowed lifecycle states for a fulfillment shipment."""

    ON_TIME = "ON_TIME"
    DELAYED = "DELAYED"
    DELIVERED = "DELIVERED"


class Shipment(BaseModel):
    """Represents a merchant fulfillment shipment and its current delivery status."""

    id: str = Field(..., description="Unique shipment identifier (e.g., SHP-1001).")
    merchant_id: str = Field(..., description="Merchant identifier owning this shipment.")
    sku: str = Field(..., description="Inventory SKU being shipped.")
    item_name: str = Field(..., description="Human-readable product name.")
    quantity: int = Field(..., ge=1, description="Number of units in the shipment.")
    status: ShipmentStatus = Field(..., description="Current delivery status.")
    delay_reason: Optional[str] = Field(
        default=None,
        description="Root cause explanation when status is DELAYED, or reschedule note.",
    )
    eta_date: date = Field(..., description="Estimated arrival date in ISO YYYY-MM-DD format.")


class InventoryItem(BaseModel):
    """Represents warehouse stock levels and reorder thresholds for a SKU."""

    sku: str = Field(..., description="Unique warehouse stock keeping unit.")
    item_name: str = Field(..., description="Human-readable product description.")
    available_qty: int = Field(..., ge=0, description="Current units available to allocate.")
    reorder_threshold: int = Field(
        ...,
        ge=0,
        description="Minimum stock threshold before replenishment is triggered.",
    )


class ShipmentFilterParams(BaseModel):
    """Validated query parameters for filtering the shipments collection."""

    status: Optional[ShipmentStatus] = Field(
        default=None,
        description="Optional filter by shipment status (ON_TIME, DELAYED, or DELIVERED).",
    )
    merchant_id: Optional[str] = Field(
        default=None,
        min_length=1,
        max_length=64,
        description="Optional filter by merchant ID (e.g., merch-ent-01).",
    )


class InventoryFilterParams(BaseModel):
    """Validated query parameters for filtering warehouse inventory items."""

    low_stock_only: bool = Field(
        default=False,
        description="When true, return only SKUs where available_qty <= reorder_threshold.",
    )


class RescheduleShipmentRequest(BaseModel):
    """Request payload for rescheduling a shipment's ETA and optional status note."""

    eta_date: date = Field(..., description="Updated estimated arrival date (YYYY-MM-DD).")
    status_note: Optional[str] = Field(
        default=None,
        max_length=500,
        description="Optional operational note explaining the revised schedule or mitigation.",
    )


class HealthResponse(BaseModel):
    """Service health and dataset summary response."""

    service: str
    status: str
    port: int
    shipment_count: int
    inventory_count: int


class ResetResponse(BaseModel):
    """Confirmation payload returned after resetting in-memory demo state."""

    status: str
    message: str
    shipments_restored: int
    inventory_restored: int


class FulfillmentStore:
    """In-memory JSON-backed store for shipments and warehouse inventory."""

    def __init__(self, seed_path: Path) -> None:
        self._seed_path = seed_path
        self.shipments: Dict[str, Shipment] = {}
        self.inventory: Dict[str, InventoryItem] = {}
        self.reset()

    def reset(self) -> None:
        """Reload initial shipments and inventory records from the seed JSON file."""
        raw = json.loads(self._seed_path.read_text(encoding="utf-8"))
        self.shipments = {
            item["id"]: Shipment.model_validate(item) for item in raw.get("shipments", [])
        }
        self.inventory = {
            item["sku"]: InventoryItem.model_validate(item) for item in raw.get("inventory", [])
        }


store = FulfillmentStore(SEED_FILE)

app = FastAPI(
    title="Fulfillment Service",
    description=(
        "Warehouse fulfillment and shipment tracking service (Port 8001). "
        "Exposes shipment status filters, low-stock inventory checks, and ETA rescheduling."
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
    summary="Check fulfillment service health",
    tags=["Health"],
)
def get_health() -> HealthResponse:
    """Return operational health status and current in-memory record counts for fulfillment_service."""
    return HealthResponse(
        service="fulfillment_service",
        status="ok",
        port=8001,
        shipment_count=len(store.shipments),
        inventory_count=len(store.inventory),
    )


@app.get(
    "/shipments",
    response_model=List[Shipment],
    summary="List shipments with optional filters",
    tags=["Shipments"],
)
def list_shipments(
    filters: Annotated[ShipmentFilterParams, Depends()],
) -> List[Shipment]:
    """List all fulfillment shipments, optionally filtered by delivery status and/or merchant_id."""
    results = list(store.shipments.values())
    if filters.status is not None:
        results = [s for s in results if s.status == filters.status]
    if filters.merchant_id is not None:
        results = [s for s in results if s.merchant_id == filters.merchant_id]
    return results


@app.get(
    "/shipments/{shipment_id}",
    response_model=Shipment,
    summary="Get shipment details by ID",
    tags=["Shipments"],
)
def get_shipment(
    shipment_id: Annotated[str, ApiPath(description="Unique shipment ID (e.g., SHP-1001).")],
) -> Shipment:
    """Retrieve a single shipment record by its unique shipment_id, including delay_reason and eta_date."""
    shipment = store.shipments.get(shipment_id)
    if shipment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Shipment '{shipment_id}' not found.",
        )
    return shipment


@app.get(
    "/inventory",
    response_model=List[InventoryItem],
    summary="List warehouse inventory items",
    tags=["Inventory"],
)
def list_inventory(
    filters: Annotated[InventoryFilterParams, Depends()],
) -> List[InventoryItem]:
    """Return warehouse inventory levels; set low_stock_only=true to inspect SKUs at or below reorder_threshold."""
    items = list(store.inventory.values())
    if filters.low_stock_only:
        items = [item for item in items if item.available_qty <= item.reorder_threshold]
    return items


@app.post(
    "/shipments/{shipment_id}/reschedule",
    response_model=Shipment,
    summary="Reschedule a shipment ETA",
    tags=["Shipments"],
)
def reschedule_shipment(
    shipment_id: Annotated[str, ApiPath(description="Unique shipment ID to reschedule.")],
    payload: RescheduleShipmentRequest,
) -> Shipment:
    """Update a shipment's eta_date and optionally append or overwrite its operational status note."""
    shipment = store.shipments.get(shipment_id)
    if shipment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Shipment '{shipment_id}' not found.",
        )

    updated_reason = shipment.delay_reason
    if payload.status_note:
        updated_reason = (
            f"{shipment.delay_reason} | Reschedule note: {payload.status_note}"
            if shipment.delay_reason
            else payload.status_note
        )

    updated = shipment.model_copy(
        update={
            "eta_date": payload.eta_date,
            "delay_reason": updated_reason,
        }
    )
    store.shipments[shipment_id] = updated
    return updated


@app.post(
    "/reset",
    response_model=ResetResponse,
    summary="Reset fulfillment demo data",
    tags=["Demo Utilities"],
)
def reset_fulfillment_data() -> ResetResponse:
    """Restore in-memory shipments and inventory items back to the original JSON seed snapshot."""
    store.reset()
    return ResetResponse(
        status="reset",
        message="Fulfillment service restored to pre-seeded JSON state.",
        shipments_restored=len(store.shipments),
        inventory_restored=len(store.inventory),
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
