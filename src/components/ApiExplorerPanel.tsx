import React, { useState } from 'react';
import { Activity, Copy, Check, RotateCcw } from 'lucide-react';

interface ApiExplorerPanelProps {
  onResetFirestore: () => Promise<void>;
  resetting: boolean;
}

export const ApiExplorerPanel: React.FC<ApiExplorerPanelProps> = ({
  onResetFirestore,
  resetting,
}) => {
  const [pingResult, setPingResult] = useState<{
    fulfillment: string;
    support: string;
  } | null>(null);
  const [pinging, setPinging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fulfillmentBaseUrl =
    (import.meta.env.VITE_FULFILLMENT_API_URL as string | undefined)?.replace(/\/$/, '') ||
    'http://localhost:8001';
  const supportBaseUrl =
    (import.meta.env.VITE_SUPPORT_API_URL as string | undefined)?.replace(/\/$/, '') ||
    'http://localhost:8002';

  const checkLocalServices = async () => {
    setPinging(true);
    const probe = async (url: string): Promise<string> => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
        if (!res.ok) return `HTTP ${res.status}`;
        const json = (await res.json()) as { service?: string; status?: string };
        return `Reachable (${json.service || 'ok'})`;
      } catch {
        return 'Not reachable (start local services or configure VITE_*_API_URL)';
      }
    };

    const [fulfillment, support] = await Promise.all([
      probe(`${fulfillmentBaseUrl}/health`),
      probe(`${supportBaseUrl}/health`),
    ]);
    setPingResult({ fulfillment, support });
    setPinging(false);
  };

  const copyCommand = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const startCmd = './backend/scripts/start_services.sh';
  const resetCmd = './backend/scripts/reset_demo.sh';
  const escalateSnippet = `@app.post("/tickets/{ticket_id}/escalate", response_model=Ticket)
def escalate_ticket(ticket_id: str, payload: EscalateTicketRequest) -> Ticket:
    """Escalate an existing ticket to CRITICAL and append an escalation audit note."""`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Local Python FastAPI Microservices
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                fulfillment_service (:8001) &amp; support_service (:8002) with Pydantic models
              </p>
            </div>
            <button
              type="button"
              disabled={pinging}
              onClick={checkLocalServices}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Activity className="w-3.5 h-3.5" />
              {pinging ? 'Checking...' : 'Check Local Ports'}
            </button>
          </div>

          {pingResult && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs font-mono">
              <p className="text-slate-800">
                :8001 fulfillment_service — {pingResult.fulfillment}
              </p>
              <p className="text-slate-800">
                :8002 support_service — {pingResult.support}
              </p>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-900 text-slate-100 rounded-lg font-mono flex items-center justify-between gap-3">
              <span className="truncate">{startCmd}</span>
              <button
                type="button"
                onClick={() => copyCommand('start', startCmd)}
                className="text-slate-300 hover:text-white shrink-0"
                aria-label="Copy start command"
              >
                {copiedKey === 'start' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <div className="p-3 bg-slate-900 text-slate-100 rounded-lg font-mono flex items-center justify-between gap-3">
              <span className="truncate">{resetCmd}</span>
              <button
                type="button"
                onClick={() => copyCommand('reset', resetCmd)}
                className="text-slate-300 hover:text-white shrink-0"
                aria-label="Copy reset command"
              >
                {copiedKey === 'reset' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              Restore Firestore workspace seed snapshot for clean demo re-runs
            </span>
            <button
              type="button"
              disabled={resetting}
              onClick={onResetFirestore}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {resetting ? 'Resetting...' : 'Reset Firestore Demo'}
            </button>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Hackathon Live Discovery (`synapse build --discover`)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              See README.md §4 for the full step-by-step escalate endpoint code
            </p>
          </div>

          <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-lg font-mono text-xs overflow-x-auto leading-relaxed">
            {escalateSnippet}
          </pre>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
            <div className="space-y-1">
              <p className="font-semibold text-slate-900">fulfillment_service (:8001)</p>
              <ul className="space-y-1 font-mono text-slate-600">
                <li>GET /health</li>
                <li>GET /shipments?status=&amp;merchant_id=</li>
                <li>GET /shipments/&#123;shipment_id&#125;</li>
                <li>GET /inventory?low_stock_only=true</li>
                <li>POST /shipments/&#123;shipment_id&#125;/reschedule</li>
                <li>POST /reset</li>
              </ul>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-slate-900">support_service (:8002)</p>
              <ul className="space-y-1 font-mono text-slate-600">
                <li>GET /health</li>
                <li>GET /merchants</li>
                <li>GET /merchants/&#123;merchant_id&#125;</li>
                <li>GET /tickets?status=&amp;priority=&amp;merchant_id=</li>
                <li>GET /tickets/&#123;ticket_id&#125;</li>
                <li>POST /tickets &amp; POST /reset</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
