import React from 'react';
import { ArrowLeft, ArrowRight, BarChart3, Boxes, Server, Ticket as TicketIcon } from 'lucide-react';

interface HowItWorksPageProps {
  onNavigate?: (tab: 'overview' | 'tickets' | 'fulfillment' | 'services') => void;
  onBackToSignIn?: () => void;
}

export const HowItWorksPage: React.FC<HowItWorksPageProps> = ({
  onNavigate,
  onBackToSignIn,
}) => {
  const slaRows = [
    { priority: 'CRITICAL', target: '4.0h', useCase: 'Enterprise dock stoppages or immediate SLA breaches' },
    { priority: 'HIGH', target: '8.0h', useCase: 'Delayed cold-chain / customs holds impacting fulfillment' },
    { priority: 'MEDIUM', target: '12.0h', useCase: 'Backorder allocations, ASN checks, or RMA replacements' },
    { priority: 'LOW', target: '24.0h', useCase: 'Documentation requests, calibration PDFs, schedule updates' },
  ];

  const steps = [
    {
      num: '01.',
      title: 'Two Separate Services Working Together',
      summary:
        'CoSys coordinates fulfillment logistics and merchant support so teams can trace delayed deliveries directly to root inventory shortages or carrier holds.',
      details: [
        'Fulfillment Service (Port 8001) manages warehouse inventory SKUs, reorder thresholds, shipment ETAs, and delay reasons.',
        'Support Service (Port 8002) manages B2B merchant accounts (STANDARD & ENTERPRISE), account owners, and prioritized support tickets.',
      ],
    },
    {
      num: '02.',
      title: 'Cross-Service Root-Cause Correlation',
      summary:
        'When an enterprise merchant opens an urgent support ticket—even without referencing a shipment ID—CoSys links the merchant account to active delayed shipments.',
      details: [
        'Apex Global Logistics (TKT-5001) links directly to delayed shipment SHP-1001, caused by low stock on SKU-IND-402 (8 available vs. 25 reorder threshold).',
        'Northstar Cold Chain (TKT-5002) has no shipment ID attached, yet CoSys correlates it to delayed customs-held shipment SHP-1002.',
      ],
    },
    {
      num: '03.',
      title: 'Real-Time Analytics & Agent Scorecards',
      summary:
        'Every ticket created, escalated, or resolved immediately updates the Chart.js analytics dashboard.',
      details: [
        'Ticket Resolution Time Velocity compares 10-day rolling mean and P90 resolution hours alongside SLA attainment percentages.',
        'Agent Performance Scorecard tracks resolved counts, average handle time, SLA compliance %, and first-contact resolution across all account owners.',
      ],
    },
    {
      num: '04.',
      title: 'Safe Demo Sandbox & Clean Resets',
      summary:
        'Each signed-in operator gets an isolated workspace pre-seeded with realistic enterprise scenarios so you can test workflows freely.',
      details: [
        'Create new tickets, escalate open issues to CRITICAL, resolve tickets with custom resolution hours, or reschedule delayed shipment ETAs.',
        'Click Reset Demo Data in the sidebar (or call POST /reset on the FastAPI servers) anytime to restore the original baseline dataset.',
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {onBackToSignIn && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-blue-700">CoSys by PT Sepuh Trismatek Nusa</p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mt-1">
              How CoSys Works
            </h1>
          </div>
          <button
            type="button"
            onClick={onBackToSignIn}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </button>
        </div>
      )}

      {/* Hero Intro Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8 space-y-4">
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-medium text-blue-700">Platform Guide</p>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight text-balance">
            Connecting warehouse fulfillment health directly to merchant support SLAs
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            CoSys brings shipment tracking, low-stock alerts, and customer support resolution metrics
            into a single operational workspace. Sign in with Google or Email/Password to explore
            live interactive charts and test end-to-end mitigation workflows.
          </p>
        </div>

        {onNavigate && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="min-h-[44px] flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-700" />
                Open Analytics
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tickets')}
              className="min-h-[44px] flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <TicketIcon className="w-4 h-4 text-blue-700" />
                Explore Tickets
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('fulfillment')}
              className="min-h-[44px] flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Boxes className="w-4 h-4 text-blue-700" />
                Inspect Shipments
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('services')}
              className="min-h-[44px] flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Server className="w-4 h-4 text-blue-700" />
                FastAPI &amp; MCP
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        )}
      </section>

      {/* Core Workflow Explanations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {steps.map((step) => (
          <section
            key={step.num}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3"
          >
            <h3 className="text-base font-semibold text-slate-900">
              {step.num} {step.title}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">{step.summary}</p>
            <ul className="space-y-2 pt-2 border-t border-slate-100 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {step.details.map((detail, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-blue-700 font-semibold mt-0.5">·</span>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* SLA Targets & Architecture Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Priority SLA Targets &amp; Scoring Rules
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              How ticket priorities map to SLA attainment in the dashboard charts
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-3 font-medium">Priority</th>
                  <th className="py-2 px-3 font-medium text-right">SLA Target</th>
                  <th className="py-2 pl-3 font-medium">Operational Criteria</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {slaRows.map((row) => (
                  <tr key={row.priority}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900 whitespace-nowrap">
                      {row.priority}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.target}
                    </td>
                    <td className="py-2.5 pl-3 text-slate-600">{row.useCase}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Recommended Demo Walkthrough
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Try this 4-step sequence to see every part of CoSys in action
            </p>
          </div>
          <ol className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <li>
              <span className="font-semibold text-slate-900">1. Spot the bottleneck:</span> Open{' '}
              <span className="font-medium text-slate-900">Fulfillment</span> and toggle{' '}
              <span className="font-mono text-xs text-slate-800">Low Stock Only</span> to see
              SKU-IND-402 below threshold, delaying SHP-1001.
            </li>
            <li>
              <span className="font-semibold text-slate-900">2. Reschedule ETA:</span> Click{' '}
              <span className="font-medium text-slate-900">Reschedule</span> on SHP-1001 or SHP-1002
              and save a revised arrival date with a carrier note.
            </li>
            <li>
              <span className="font-semibold text-slate-900">3. Escalate or Resolve:</span> Open{' '}
              <span className="font-medium text-slate-900">Tickets</span>, escalate TKT-5002 to
              CRITICAL, or mark TKT-5001 resolved with actual handle hours.
            </li>
            <li>
              <span className="font-semibold text-slate-900">4. Watch Charts Update:</span> Return
              to <span className="font-medium text-slate-900">Analytics</span> to see KPI averages,
              queue composition, and agent SLA scores update live.
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
};
