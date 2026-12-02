import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  Boxes,
  LogOut,
  Menu,
  Plus,
  RotateCcw,
  Server,
  Ticket as TicketIcon,
  X,
} from 'lucide-react';
import {
  EscalateModal,
  NewTicketModal,
  RescheduleModal,
  ResolveModal,
} from './components/ActionModals';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { ApiExplorerPanel } from './components/ApiExplorerPanel';
import { AuthGate } from './components/AuthGate';
import { HowItWorksPage } from './components/HowItWorksPage';
import { FulfillmentTables, TicketsTable } from './components/OperationsTables';
import { auth } from './firebase';
import {
  createSupportTicket,
  ensureUserProfileAndWorkspace,
  escalateSupportTicket,
  rescheduleFulfillmentShipment,
  resetWorkspaceData,
  resolveSupportTicket,
  subscribeWorkspaceData,
} from './services/firestoreOperations';
import {
  AgentPerformanceMetric,
  CreateTicketInput,
  InventoryItem,
  Merchant,
  ResolutionTrendPoint,
  Shipment,
  ShipmentStatus,
  Ticket,
  TicketStatus,
} from './types/operations';

type ActiveTab = 'overview' | 'tickets' | 'fulfillment' | 'services' | 'guide';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [trends, setTrends] = useState<ResolutionTrendPoint[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [showNewTicketModal, setShowNewTicketModal] = useState(false);
  const [ticketToEscalate, setTicketToEscalate] = useState<Ticket | null>(null);
  const [ticketToResolve, setTicketToResolve] = useState<Ticket | null>(null);
  const [shipmentToReschedule, setShipmentToReschedule] = useState<Shipment | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setWorkspaceReady(false);
      return;
    }

    let unsubWorkspace: (() => void) | undefined;
    let cancelled = false;

    const init = async () => {
      try {
        setSyncError(null);
        await ensureUserProfileAndWorkspace(user);
        if (cancelled) return;
        unsubWorkspace = subscribeWorkspaceData(user.uid, {
          onMerchants: setMerchants,
          onInventory: setInventory,
          onShipments: setShipments,
          onTickets: setTickets,
          onTrends: setTrends,
          onError: (err) => setSyncError(err.message),
        });
        setWorkspaceReady(true);
      } catch (err) {
        if (!cancelled) {
          setSyncError(err instanceof Error ? err.message : 'Failed to initialize workspace.');
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      if (unsubWorkspace) unsubWorkspace();
    };
  }, [authReady, user]);

  const handleVerifiedRefresh = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser ? ({ ...auth.currentUser } as User) : null);
  }, []);

  const kpiSummary = useMemo(() => {
    const resolvedTickets = tickets.filter(
      (t) => t.status === TicketStatus.RESOLVED && t.resolution_hours !== null,
    );
    const avgResolution =
      resolvedTickets.length > 0
        ? resolvedTickets.reduce((acc, t) => acc + (t.resolution_hours || 0), 0) /
          resolvedTickets.length
        : 0;
    const withinSla = resolvedTickets.filter(
      (t) => (t.resolution_hours || 0) <= t.sla_target_hours,
    ).length;
    const slaPct =
      resolvedTickets.length > 0 ? (withinSla / resolvedTickets.length) * 100 : 100;

    const openCount = tickets.filter((t) => t.status !== TicketStatus.RESOLVED).length;
    const delayedShipments = shipments.filter((s) => s.status === ShipmentStatus.DELAYED).length;
    const lowStockSkus = inventory.filter((i) => i.available_qty <= i.reorder_threshold).length;

    return {
      avgResolution,
      slaPct,
      openCount,
      resolvedCount: resolvedTickets.length,
      delayedShipments,
      lowStockSkus,
    };
  }, [tickets, shipments, inventory]);

  const agentMetrics = useMemo<AgentPerformanceMetric[]>(() => {
    const grouped = new Map<string, Ticket[]>();
    for (const ticket of tickets) {
      const list = grouped.get(ticket.agent_name) || [];
      list.push(ticket);
      grouped.set(ticket.agent_name, list);
    }

    const rows: AgentPerformanceMetric[] = [];
    grouped.forEach((agentTickets, agentName) => {
      const resolved = agentTickets.filter(
        (t) => t.status === TicketStatus.RESOLVED && t.resolution_hours !== null,
      );
      const open = agentTickets.length - resolved.length;
      const avgHrs =
        resolved.length > 0
          ? resolved.reduce((sum, t) => sum + (t.resolution_hours || 0), 0) / resolved.length
          : 0;
      const slaMet = resolved.filter(
        (t) => (t.resolution_hours || 0) <= t.sla_target_hours,
      ).length;
      const slaPct = resolved.length > 0 ? (slaMet / resolved.length) * 100 : 100;
      const fcrMet = resolved.filter(
        (t) => !t.notes.includes('[ESCALATED'),
      ).length;
      const fcrPct = resolved.length > 0 ? (fcrMet / resolved.length) * 100 : 100;

      rows.push({
        agentName,
        totalTickets: agentTickets.length,
        resolvedTickets: resolved.length,
        openTickets: open,
        avgResolutionHours: avgHrs,
        slaCompliancePct: slaPct,
        fcrRatePct: fcrPct,
      });
    });

    return rows.sort((a, b) => a.avgResolutionHours - b.avgResolutionHours);
  }, [tickets]);

  const enterpriseRiskRows = useMemo(() => {
    const merchantMap = new Map(merchants.map((m) => [m.id, m]));
    return tickets
      .filter((t) => t.status !== TicketStatus.RESOLVED)
      .map((t) => {
        const merchant = merchantMap.get(t.merchant_id);
        const linkedShipment = t.shipment_id_ref
          ? shipments.find((s) => s.id === t.shipment_id_ref)
          : shipments.find(
              (s) => s.merchant_id === t.merchant_id && s.status === ShipmentStatus.DELAYED,
            );
        return { ticket: t, merchant, linkedShipment };
      });
  }, [tickets, merchants, shipments]);

  const handleResetDemo = async () => {
    if (!user) return;
    setResetting(true);
    try {
      await resetWorkspaceData(user.uid);
    } finally {
      setResetting(false);
    }
  };

  const handleCreateTicket = async (input: CreateTicketInput) => {
    if (!user) return;
    const merchant = merchants.find((m) => m.id === input.merchant_id);
    if (!merchant) throw new Error('Selected merchant was not found.');
    await createSupportTicket(user.uid, input, merchant, tickets.length);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="h-5 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-64 bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return <AuthGate user={user} onVerifiedRefresh={handleVerifiedRefresh} />;
  }

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'tickets', label: 'Tickets', icon: <TicketIcon className="w-4 h-4" /> },
    { id: 'fulfillment', label: 'Fulfillment', icon: <Boxes className="w-4 h-4" /> },
    { id: 'services', label: 'FastAPI & MCP', icon: <Server className="w-4 h-4" /> },
    { id: 'guide', label: 'How It Works', icon: <BookOpen className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sm:gap-8">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 lg:flex-initial">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-md shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 truncate"
          >
            CoSys by PT Sepuh Trismatek Nusa
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 ${
                activeTab === item.id
                  ? 'text-slate-900 border-blue-700'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowNewTicketModal(true)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Ticket</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-60 shrink-0 bg-white border-r border-slate-200 flex-col justify-between p-5">
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium text-slate-400 mb-2.5 px-2">Workspace Views</p>
              <div className="space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      activeTab === item.id
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 px-2 space-y-2">
              <p className="text-xs font-medium text-slate-400">Demo Seed Controls</p>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetDemo}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {resetting ? 'Resetting...' : 'Reset Demo Data'}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="px-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName || 'Operations Operator'}
              </p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)}>
            <div
              className="w-64 h-full bg-white border-r border-slate-200 p-5 flex flex-col justify-between"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-2">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      activeTab === item.id
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  disabled={resetting}
                  onClick={handleResetDemo}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg mt-4"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {resetting ? 'Resetting...' : 'Reset Demo Data'}
                </button>
              </div>
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <p className="text-xs font-medium text-slate-900 truncate">{user.email}</p>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto w-full space-y-5 sm:space-y-6">
          {/* Mobile Quick View Switcher */}
          <div className="md:hidden flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  activeTab === item.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Workspace Context Header */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs text-slate-500">
                {merchants.length} Merchants · {shipments.length} Shipments · {tickets.length}{' '}
                Tickets
              </p>
              <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
                {activeTab === 'overview' && 'Resolution Times & Agent Performance'}
                {activeTab === 'tickets' && 'Support Ticket Operations'}
                {activeTab === 'fulfillment' && 'Fulfillment & Warehouse Inventory'}
                {activeTab === 'services' && 'FastAPI Microservices & MCP Reference'}
                {activeTab === 'guide' && 'How CoSys Works'}
              </h1>
            </div>
          </div>

          {syncError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 space-y-1">
              <p className="font-semibold">Firestore Synchronization Notice</p>
              <p className="text-xs break-words">{syncError}</p>
            </div>
          )}

          {/* KPI Strip */}
          {activeTab !== 'guide' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500">Mean Resolution Time</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {kpiSummary.avgResolution.toFixed(2)}h
                </p>
                <p className="text-xs text-slate-500">
                  Across {kpiSummary.resolvedCount} resolved tickets
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500">SLA Attainment</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
                  {kpiSummary.slaPct.toFixed(1)}%
                </p>
                <p className="text-xs text-slate-500">Closed within priority SLA target</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500">Active Support Queue</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {kpiSummary.openCount}
                </p>
                <p className="text-xs text-slate-500">Open or in-progress merchant tickets</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                <p className="text-xs text-slate-500">Fulfillment Risk Items</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-red-700">
                  {kpiSummary.delayedShipments} Delayed · {kpiSummary.lowStockSkus} Low Stock
                </p>
                <p className="text-xs text-slate-500">Requires rescheduling or reorder</p>
              </div>
            </div>
          )}

          {!workspaceReady ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
              <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
              <div className="h-56 w-full bg-slate-100 rounded animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <AnalyticsCharts
                    tickets={tickets}
                    trends={trends}
                    agentMetrics={agentMetrics}
                  />

                  <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900">
                          Active Merchant Escalations &amp; Delayed Shipments
                        </h2>
                        <p className="text-xs text-slate-500">
                          Cross-service correlation between open support tickets and fulfillment
                          delays
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('tickets')}
                        className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
                      >
                        Manage All Tickets
                      </button>
                    </div>

                    {enterpriseRiskRows.length === 0 ? (
                      <p className="text-sm text-slate-500 py-4">
                        All active merchant tickets have been resolved.
                      </p>
                    ) : (
                      <>
                        {/* Mobile Risk Cards */}
                        <div className="md:hidden divide-y divide-slate-200 border-t border-slate-200">
                          {enterpriseRiskRows.map(({ ticket, merchant, linkedShipment }) => (
                            <div key={ticket.id} className="py-3.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs text-slate-800">{ticket.id}</span>
                                <span className="text-xs whitespace-nowrap">
                                  <span
                                    className={
                                      ticket.priority === 'CRITICAL'
                                        ? 'text-red-700 font-semibold'
                                        : 'text-amber-700 font-semibold'
                                    }
                                  >
                                    {ticket.priority}
                                  </span>
                                  <span className="text-slate-300 mx-1.5">·</span>
                                  <span className="text-slate-700">{ticket.status}</span>
                                </span>
                              </div>
                              <div>
                                <p className="text-sm font-medium text-slate-900">
                                  {merchant?.name || ticket.merchant_id}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {merchant?.tier} · Owner {ticket.agent_name}
                                </p>
                              </div>
                              <p className="text-xs text-slate-600">
                                {linkedShipment
                                  ? `${linkedShipment.id} (${linkedShipment.status} · ETA ${linkedShipment.eta_date})`
                                  : 'No linked shipment'}
                              </p>
                              <button
                                type="button"
                                onClick={() => setTicketToResolve(ticket)}
                                className="w-full min-h-[40px] px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                              >
                                Resolve Ticket
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 text-xs text-slate-500">
                                <th className="py-2 pr-3 font-medium">Ticket</th>
                                <th className="py-2 px-3 font-medium">Merchant</th>
                                <th className="py-2 px-3 font-medium">Priority / Status</th>
                                <th className="py-2 px-3 font-medium">Correlated Shipment</th>
                                <th className="py-2 pl-3 font-medium text-right">Quick Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                              {enterpriseRiskRows.map(({ ticket, merchant, linkedShipment }) => (
                                <tr key={ticket.id} className="hover:bg-slate-50/70">
                                  <td className="py-3 pr-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                                    {ticket.id}
                                  </td>
                                  <td className="py-3 px-3">
                                    <div className="font-medium text-slate-900">
                                      {merchant?.name || ticket.merchant_id}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                      {merchant?.tier} · Owner {ticket.agent_name}
                                    </div>
                                  </td>
                                  <td className="py-3 px-3 text-xs whitespace-nowrap">
                                    <span
                                      className={
                                        ticket.priority === 'CRITICAL'
                                          ? 'text-red-700 font-semibold'
                                          : 'text-amber-700 font-semibold'
                                      }
                                    >
                                      {ticket.priority}
                                    </span>
                                    <span className="text-slate-300 mx-1.5">·</span>
                                    <span className="text-slate-700">{ticket.status}</span>
                                  </td>
                                  <td className="py-3 px-3 text-xs text-slate-600">
                                    {linkedShipment ? (
                                      <span>
                                        <span className="font-mono text-slate-800">
                                          {linkedShipment.id}
                                        </span>{' '}
                                        ({linkedShipment.status} · ETA {linkedShipment.eta_date})
                                      </span>
                                    ) : (
                                      'No linked shipment'
                                    )}
                                  </td>
                                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => setTicketToResolve(ticket)}
                                      className="px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                                    >
                                      Resolve
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </section>
                </div>
              )}

              {activeTab === 'tickets' && (
                <TicketsTable
                  tickets={tickets}
                  merchants={merchants}
                  onOpenNewTicket={() => setShowNewTicketModal(true)}
                  onEscalateTicket={(t) => setTicketToEscalate(t)}
                  onResolveTicket={(t) => setTicketToResolve(t)}
                />
              )}

              {activeTab === 'fulfillment' && (
                <FulfillmentTables
                  shipments={shipments}
                  inventory={inventory}
                  merchants={merchants}
                  onRescheduleShipment={(s) => setShipmentToReschedule(s)}
                />
              )}

              {activeTab === 'services' && (
                <ApiExplorerPanel
                  onResetFirestore={handleResetDemo}
                  resetting={resetting}
                />
              )}

              {activeTab === 'guide' && (
                <HowItWorksPage onNavigate={(tab) => setActiveTab(tab)} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Action Modals */}
      {showNewTicketModal && (
        <NewTicketModal
          merchants={merchants}
          shipments={shipments}
          onClose={() => setShowNewTicketModal(false)}
          onSubmit={handleCreateTicket}
        />
      )}

      {ticketToEscalate && (
        <EscalateModal
          ticket={ticketToEscalate}
          onClose={() => setTicketToEscalate(null)}
          onConfirm={async (reason) => {
            await escalateSupportTicket(user.uid, ticketToEscalate, reason);
          }}
        />
      )}

      {ticketToResolve && (
        <ResolveModal
          ticket={ticketToResolve}
          onClose={() => setTicketToResolve(null)}
          onConfirm={async (hours, note) => {
            await resolveSupportTicket(user.uid, ticketToResolve, hours, note);
          }}
        />
      )}

      {shipmentToReschedule && (
        <RescheduleModal
          shipment={shipmentToReschedule}
          onClose={() => setShipmentToReschedule(null)}
          onConfirm={async (etaDate, note) => {
            await rescheduleFulfillmentShipment(user.uid, shipmentToReschedule, etaDate, note);
          }}
        />
      )}
    </div>
  );
}
