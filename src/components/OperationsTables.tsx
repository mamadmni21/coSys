import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Search, ShieldAlert } from 'lucide-react';
import {
  InventoryItem,
  Merchant,
  Shipment,
  ShipmentStatus,
  Ticket,
  TicketPriority,
  TicketStatus,
} from '../types/operations';

interface TicketsTableProps {
  tickets: Ticket[];
  merchants: Merchant[];
  onOpenNewTicket: () => void;
  onEscalateTicket: (ticket: Ticket) => void;
  onResolveTicket: (ticket: Ticket) => void;
}

export const TicketsTable: React.FC<TicketsTableProps> = ({
  tickets,
  merchants,
  onOpenNewTicket,
  onEscalateTicket,
  onResolveTicket,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | TicketStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TicketPriority>('ALL');
  const [merchantFilter, setMerchantFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const merchantMap = useMemo(
    () => new Map(merchants.map((m) => [m.id, m])),
    [merchants],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (merchantFilter !== 'ALL' && t.merchant_id !== merchantFilter) return false;
      if (q) {
        const mName = merchantMap.get(t.merchant_id)?.name.toLowerCase() || '';
        const match =
          t.id.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.agent_name.toLowerCase().includes(q) ||
          mName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, priorityFilter, merchantFilter, searchQuery, merchantMap]);

  const priorityTextStyle = (priority: TicketPriority): string => {
    switch (priority) {
      case TicketPriority.CRITICAL:
        return 'text-red-700 font-semibold';
      case TicketPriority.HIGH:
        return 'text-amber-700 font-semibold';
      case TicketPriority.MEDIUM:
        return 'text-blue-700 font-medium';
      case TicketPriority.LOW:
        return 'text-slate-600 font-medium';
    }
  };

  const statusTextStyle = (status: TicketStatus): string => {
    switch (status) {
      case TicketStatus.OPEN:
        return 'text-red-700 font-medium';
      case TicketStatus.IN_PROGRESS:
        return 'text-amber-700 font-medium';
      case TicketStatus.RESOLVED:
        return 'text-emerald-700 font-medium';
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Support Ticket Queue</h2>
          <p className="text-xs text-slate-500">
            Showing {filtered.length} of {tickets.length} tickets · Enterprise SLA alerts &amp;
            resolution tracking
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center gap-2.5">
          <div className="relative sm:col-span-2 lg:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket, merchant, agent..."
              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TicketStatus)}
            className="min-h-[38px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="ALL">All Statuses</option>
            <option value={TicketStatus.OPEN}>OPEN</option>
            <option value={TicketStatus.IN_PROGRESS}>IN_PROGRESS</option>
            <option value={TicketStatus.RESOLVED}>RESOLVED</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | TicketPriority)}
            className="min-h-[38px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="ALL">All Priorities</option>
            <option value={TicketPriority.CRITICAL}>CRITICAL</option>
            <option value={TicketPriority.HIGH}>HIGH</option>
            <option value={TicketPriority.MEDIUM}>MEDIUM</option>
            <option value={TicketPriority.LOW}>LOW</option>
          </select>

          <select
            aria-label="Filter by merchant"
            value={merchantFilter}
            onChange={(e) => setMerchantFilter(e.target.value)}
            className="min-h-[38px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="ALL">All Merchants</option>
            {merchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenNewTicket}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Ticket
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center space-y-2 border-t border-slate-100">
          <p className="text-sm font-medium text-slate-700">No tickets match the selected filters</p>
          <p className="text-xs text-slate-500">
            Adjust your filter criteria or create a new support ticket.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-200 border-t border-slate-200">
            {filtered.map((ticket) => {
              const merchant = merchantMap.get(ticket.merchant_id);
              return (
                <div key={ticket.id} className="py-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-slate-700">{ticket.id}</span>
                    <div className="text-xs whitespace-nowrap">
                      <span className={priorityTextStyle(ticket.priority)}>{ticket.priority}</span>
                      <span className="text-slate-300 mx-1.5">·</span>
                      <span className={statusTextStyle(ticket.status)}>{ticket.status}</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      {ticket.subject}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {merchant?.name || ticket.merchant_id} · {merchant?.tier || 'STANDARD'} ·{' '}
                      {ticket.shipment_id_ref ? `Ref ${ticket.shipment_id_ref}` : 'No shipment ref'}
                    </p>
                  </div>
                  {ticket.notes && (
                    <p className="text-xs text-slate-600 leading-relaxed">{ticket.notes}</p>
                  )}
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>Owner: {ticket.agent_name}</span>
                    <span className="font-mono tabular-nums">
                      {ticket.resolution_hours !== null
                        ? `${ticket.resolution_hours.toFixed(1)}h / ${ticket.sla_target_hours}h`
                        : `SLA ${ticket.sla_target_hours}h`}
                    </span>
                  </div>
                  {ticket.status !== TicketStatus.RESOLVED && (
                    <div className="flex items-center gap-2 pt-1">
                      {ticket.priority !== TicketPriority.CRITICAL && (
                        <button
                          type="button"
                          onClick={() => onEscalateTicket(ticket)}
                          className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Escalate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onResolveTicket(ticket)}
                        className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Data Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-3 font-medium">Ticket</th>
                  <th className="py-2.5 px-3 font-medium">Merchant &amp; Shipment</th>
                  <th className="py-2.5 px-3 font-medium">Subject</th>
                  <th className="py-2.5 px-3 font-medium">Priority / Status</th>
                  <th className="py-2.5 px-3 font-medium">Agent</th>
                  <th className="py-2.5 px-3 font-medium text-right">Resolution</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((ticket) => {
                  const merchant = merchantMap.get(ticket.merchant_id);
                  return (
                    <tr key={ticket.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pr-3 font-mono text-xs text-slate-700 whitespace-nowrap align-top">
                        {ticket.id}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-medium text-slate-900 whitespace-nowrap">
                          {merchant?.name || ticket.merchant_id}
                        </div>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          {merchant?.tier || 'STANDARD'} ·{' '}
                          {ticket.shipment_id_ref ? `Ref ${ticket.shipment_id_ref}` : 'No shipment ref'}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top max-w-md">
                        <p className="font-medium text-slate-900 leading-snug">{ticket.subject}</p>
                        {ticket.notes && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">{ticket.notes}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-xs">
                        <span className={priorityTextStyle(ticket.priority)}>{ticket.priority}</span>
                        <span className="text-slate-300 mx-1.5">·</span>
                        <span className={statusTextStyle(ticket.status)}>{ticket.status}</span>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-xs text-slate-700">
                        {ticket.agent_name}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {ticket.resolution_hours !== null ? (
                          <span className="text-emerald-700 font-medium">
                            {ticket.resolution_hours.toFixed(1)}h / {ticket.sla_target_hours}h SLA
                          </span>
                        ) : (
                          <span className="text-slate-500">Target {ticket.sla_target_hours}h</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 align-top text-right whitespace-nowrap">
                        {ticket.status !== TicketStatus.RESOLVED ? (
                          <div className="inline-flex items-center gap-2">
                            {ticket.priority !== TicketPriority.CRITICAL && (
                              <button
                                type="button"
                                onClick={() => onEscalateTicket(ticket)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors"
                              >
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Escalate
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onResolveTicket(ticket)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Resolve
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};

interface FulfillmentTablesProps {
  shipments: Shipment[];
  inventory: InventoryItem[];
  merchants: Merchant[];
  onRescheduleShipment: (shipment: Shipment) => void;
}

export const FulfillmentTables: React.FC<FulfillmentTablesProps> = ({
  shipments,
  inventory,
  merchants,
  onRescheduleShipment,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | ShipmentStatus>('ALL');
  const [merchantFilter, setMerchantFilter] = useState<string>('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const merchantMap = useMemo(
    () => new Map(merchants.map((m) => [m.id, m])),
    [merchants],
  );

  const filteredShipments = useMemo(
    () =>
      shipments.filter((s) => {
        if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
        if (merchantFilter !== 'ALL' && s.merchant_id !== merchantFilter) return false;
        return true;
      }),
    [shipments, statusFilter, merchantFilter],
  );

  const filteredInventory = useMemo(
    () =>
      inventory.filter((item) =>
        lowStockOnly ? item.available_qty <= item.reorder_threshold : true,
      ),
    [inventory, lowStockOnly],
  );

  const shipmentStatusColor = (status: ShipmentStatus): string => {
    switch (status) {
      case ShipmentStatus.ON_TIME:
        return 'text-emerald-700 font-medium';
      case ShipmentStatus.DELAYED:
        return 'text-red-700 font-semibold';
      case ShipmentStatus.DELIVERED:
        return 'text-slate-600 font-medium';
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Fulfillment Shipments</h2>
            <p className="text-xs text-slate-500">
              {filteredShipments.length} shipments · Reschedule delayed ETAs and track delay causes
            </p>
          </div>
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter shipments by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ShipmentStatus)}
              className="min-h-[38px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value={ShipmentStatus.DELAYED}>DELAYED</option>
              <option value={ShipmentStatus.ON_TIME}>ON_TIME</option>
              <option value={ShipmentStatus.DELIVERED}>DELIVERED</option>
            </select>
            <select
              aria-label="Filter shipments by merchant"
              value={merchantFilter}
              onChange={(e) => setMerchantFilter(e.target.value)}
              className="min-h-[38px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="ALL">All Merchants</option>
              {merchants.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-slate-200 border-t border-slate-200">
          {filteredShipments.map((s) => {
            const merchant = merchantMap.get(s.merchant_id);
            return (
              <div key={s.id} className="py-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-slate-800">{s.id}</span>
                  <span className={`text-xs ${shipmentStatusColor(s.status)}`}>{s.status}</span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{s.item_name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {merchant?.name || s.merchant_id} · {s.sku} · Qty {s.quantity} · ETA{' '}
                    <span className="font-mono tabular-nums">{s.eta_date}</span>
                  </p>
                </div>
                <p className="text-xs text-slate-600">{s.delay_reason || 'On schedule'}</p>
                {s.status !== ShipmentStatus.DELIVERED && (
                  <button
                    type="button"
                    onClick={() => onRescheduleShipment(s)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    Reschedule ETA
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-3 font-medium">Shipment</th>
                <th className="py-2.5 px-3 font-medium">Merchant</th>
                <th className="py-2.5 px-3 font-medium">SKU &amp; Item</th>
                <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium">ETA Date</th>
                <th className="py-2.5 px-3 font-medium">Operational Note</th>
                <th className="py-2.5 pl-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredShipments.map((s) => {
                const merchant = merchantMap.get(s.merchant_id);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-3 font-mono text-xs text-slate-800 whitespace-nowrap align-top">
                      {s.id}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="font-medium text-slate-900 whitespace-nowrap">
                        {merchant?.name || s.merchant_id}
                      </div>
                      <div className="text-xs text-slate-500">{merchant?.tier || 'STANDARD'}</div>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="text-slate-900 font-medium">{s.item_name}</div>
                      <div className="font-mono text-xs text-slate-500">{s.sku}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 align-top">
                      {s.quantity}
                    </td>
                    <td
                      className={`py-3 px-3 text-xs whitespace-nowrap align-top ${shipmentStatusColor(
                        s.status,
                      )}`}
                    >
                      {s.status}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap align-top">
                      {s.eta_date}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 max-w-xs align-top">
                      {s.delay_reason || 'On schedule'}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap align-top">
                      {s.status !== ShipmentStatus.DELIVERED ? (
                        <button
                          type="button"
                          onClick={() => onRescheduleShipment(s)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Reschedule
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Delivered</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Warehouse Inventory</h2>
            <p className="text-xs text-slate-500">
              Monitor available units against reorder thresholds
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setLowStockOnly(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                !lowStockOnly
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All SKUs ({inventory.length})
            </button>
            <button
              type="button"
              onClick={() => setLowStockOnly(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                lowStockOnly
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Low Stock Only
            </button>
          </div>
        </div>

        {/* Mobile Inventory List */}
        <div className="md:hidden divide-y divide-slate-200 border-t border-slate-200">
          {filteredInventory.map((item) => {
            const isLow = item.available_qty <= item.reorder_threshold;
            return (
              <div key={item.sku} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-700">{item.sku}</span>
                  <span
                    className={`text-xs font-medium ${
                      isLow ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {isLow ? 'Low Stock' : 'Healthy'}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900">{item.item_name}</p>
                <p className="text-xs font-mono tabular-nums text-slate-600">
                  Available {item.available_qty} · Threshold {item.reorder_threshold}
                </p>
              </div>
            );
          })}
        </div>

        {/* Desktop Inventory Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-3 font-medium">SKU</th>
                <th className="py-2.5 px-3 font-medium">Item Name</th>
                <th className="py-2.5 px-3 font-medium text-right">Available Qty</th>
                <th className="py-2.5 px-3 font-medium text-right">Reorder Threshold</th>
                <th className="py-2.5 pl-3 font-medium text-right">Stock Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredInventory.map((item) => {
                const isLow = item.available_qty <= item.reorder_threshold;
                return (
                  <tr key={item.sku} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">{item.item_name}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {item.available_qty}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500">
                      {item.reorder_threshold}
                    </td>
                    <td
                      className={`py-3 pl-3 text-right text-xs font-medium whitespace-nowrap ${
                        isLow ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {isLow ? 'Low Stock — Reorder Needed' : 'Healthy Stock'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
