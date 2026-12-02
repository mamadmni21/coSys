import React, { useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  ChartOptions,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  AgentPerformanceMetric,
  ResolutionTrendPoint,
  Ticket,
  TicketPriority,
  TicketStatus,
} from '../types/operations';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

interface AnalyticsChartsProps {
  tickets: Ticket[];
  trends: ResolutionTrendPoint[];
  agentMetrics: AgentPerformanceMetric[];
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({
  tickets,
  trends,
  agentMetrics,
}) => {
  const [trendMode, setTrendMode] = useState<'hours' | 'sla'>('hours');
  const [agentMetricView, setAgentMetricView] = useState<'resolution' | 'sla' | 'volume'>(
    'resolution',
  );
  const [queueDimension, setQueueDimension] = useState<'status' | 'priority'>('status');

  const trendChartData = useMemo(() => {
    const labels = trends.map((t) => t.dateLabel);
    if (trendMode === 'hours') {
      return {
        labels,
        datasets: [
          {
            label: 'Avg Resolution Time (hrs)',
            data: trends.map((t) => t.avgResolutionHours),
            borderColor: '#1d4ed8',
            backgroundColor: 'rgba(29, 78, 216, 0.08)',
            borderWidth: 2,
            pointRadius: 3,
            pointBackgroundColor: '#1d4ed8',
            tension: 0.3,
            fill: true,
          },
          {
            label: 'P90 Resolution Time (hrs)',
            data: trends.map((t) => t.p90ResolutionHours),
            borderColor: '#64748b',
            backgroundColor: 'transparent',
            borderDash: [5, 4],
            borderWidth: 1.75,
            pointRadius: 2.5,
            pointBackgroundColor: '#64748b',
            tension: 0.3,
            fill: false,
          },
        ],
      };
    }

    return {
      labels,
      datasets: [
        {
          label: 'SLA Compliance (%)',
          data: trends.map((t) => t.slaCompliancePct),
          borderColor: '#16a34a',
          backgroundColor: 'rgba(22, 163, 74, 0.09)',
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: '#16a34a',
          tension: 0.3,
          fill: true,
        },
        {
          label: 'Tickets Resolved',
          data: trends.map((t) => t.resolvedCount),
          borderColor: '#0f172a',
          backgroundColor: 'transparent',
          borderWidth: 1.75,
          pointRadius: 2.5,
          pointBackgroundColor: '#0f172a',
          tension: 0.3,
          fill: false,
        },
      ],
    };
  }, [trends, trendMode]);

  const trendOptions: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            color: '#475569',
            font: { family: 'DM Sans, sans-serif', size: 12 },
          },
        },
        tooltip: {
          backgroundColor: '#0f172a',
          titleFont: { family: 'Plus Jakarta Sans, sans-serif', size: 12 },
          bodyFont: { family: 'JetBrains Mono, monospace', size: 12 },
          padding: 10,
          cornerRadius: 8,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#64748b', font: { family: 'DM Sans, sans-serif', size: 11 } },
        },
        y: {
          beginAtZero: true,
          grid: { color: '#f1f5f9' },
          ticks: {
            color: '#64748b',
            font: { family: 'JetBrains Mono, monospace', size: 11 },
          },
        },
      },
    }),
    [],
  );

  const agentChartData = useMemo(() => {
    const labels = agentMetrics.map((a) => a.agentName);
    if (agentMetricView === 'resolution') {
      return {
        labels,
        datasets: [
          {
            label: 'Avg Resolution Time (hrs)',
            data: agentMetrics.map((a) => Number(a.avgResolutionHours.toFixed(2))),
            backgroundColor: '#1d4ed8',
            borderRadius: 6,
            barThickness: 26,
          },
        ],
      };
    }

    if (agentMetricView === 'sla') {
      return {
        labels,
        datasets: [
          {
            label: 'SLA Compliance (%)',
            data: agentMetrics.map((a) => Number(a.slaCompliancePct.toFixed(1))),
            backgroundColor: '#16a34a',
            borderRadius: 6,
            barThickness: 20,
          },
          {
            label: 'First-Contact Resolution (%)',
            data: agentMetrics.map((a) => Number(a.fcrRatePct.toFixed(1))),
            backgroundColor: '#94a3b8',
            borderRadius: 6,
            barThickness: 20,
          },
        ],
      };
    }

    return {
      labels,
      datasets: [
        {
          label: 'Resolved Tickets',
          data: agentMetrics.map((a) => a.resolvedTickets),
          backgroundColor: '#0f172a',
          borderRadius: 6,
          barThickness: 20,
        },
        {
          label: 'Active / Open Tickets',
          data: agentMetrics.map((a) => a.openTickets),
          backgroundColor: '#d97706',
          borderRadius: 6,
          barThickness: 20,
        },
      ],
    };
  }, [agentMetrics, agentMetricView]);

  const agentBarOptions: ChartOptions<'bar'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            color: '#475569',
            font: { family: 'DM Sans, sans-serif', size: 12 },
          },
        },
        tooltip: {
          backgroundColor: '#0f172a',
          bodyFont: { family: 'JetBrains Mono, monospace', size: 12 },
          padding: 10,
          cornerRadius: 8,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#475569', font: { family: 'DM Sans, sans-serif', size: 11 } },
        },
        y: {
          beginAtZero: true,
          grid: { color: '#f1f5f9' },
          ticks: {
            color: '#64748b',
            font: { family: 'JetBrains Mono, monospace', size: 11 },
          },
        },
      },
    }),
    [],
  );

  const queueChartData = useMemo(() => {
    if (queueDimension === 'status') {
      const openCount = tickets.filter((t) => t.status === TicketStatus.OPEN).length;
      const inProgCount = tickets.filter((t) => t.status === TicketStatus.IN_PROGRESS).length;
      const resolvedCount = tickets.filter((t) => t.status === TicketStatus.RESOLVED).length;
      return {
        labels: ['OPEN', 'IN_PROGRESS', 'RESOLVED'],
        datasets: [
          {
            data: [openCount, inProgCount, resolvedCount],
            backgroundColor: ['#dc2626', '#d97706', '#16a34a'],
            borderWidth: 0,
          },
        ],
      };
    }

    const critical = tickets.filter((t) => t.priority === TicketPriority.CRITICAL).length;
    const high = tickets.filter((t) => t.priority === TicketPriority.HIGH).length;
    const medium = tickets.filter((t) => t.priority === TicketPriority.MEDIUM).length;
    const low = tickets.filter((t) => t.priority === TicketPriority.LOW).length;
    return {
      labels: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      datasets: [
        {
          data: [critical, high, medium, low],
          backgroundColor: ['#dc2626', '#d97706', '#1d4ed8', '#64748b'],
          borderWidth: 0,
        },
      ],
    };
  }, [tickets, queueDimension]);

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            padding: 14,
            color: '#475569',
            font: { family: 'DM Sans, sans-serif', size: 12 },
          },
        },
        tooltip: {
          backgroundColor: '#0f172a',
          bodyFont: { family: 'JetBrains Mono, monospace', size: 12 },
          padding: 10,
          cornerRadius: 8,
        },
      },
    }),
    [],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ticket Resolution Time Velocity
              </h2>
              <p className="text-xs text-slate-500">
                10-day rolling mean and P90 resolution duration across merchant tiers
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setTrendMode('hours')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  trendMode === 'hours'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Resolution Hours
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('sla')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  trendMode === 'sla'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                SLA &amp; Throughput
              </button>
            </div>
          </div>

          <div className="h-60 sm:h-72 w-full">
            <Line data={trendChartData} options={trendOptions} />
          </div>
        </section>

        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Queue Composition</h2>
              <p className="text-xs text-slate-500">Live ticket distribution</p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setQueueDimension('status')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  queueDimension === 'status'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Status
              </button>
              <button
                type="button"
                onClick={() => setQueueDimension('priority')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  queueDimension === 'priority'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Priority
              </button>
            </div>
          </div>

          <div className="h-60 sm:h-72 w-full">
            <Doughnut data={queueChartData} options={doughnutOptions} />
          </div>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Agent Performance &amp; SLA Scorecard
            </h2>
            <p className="text-xs text-slate-500">
              Live metrics computed from assigned merchant tickets and closed resolution times
            </p>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setAgentMetricView('resolution')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                agentMetricView === 'resolution'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Avg Handle Time
            </button>
            <button
              type="button"
              onClick={() => setAgentMetricView('sla')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                agentMetricView === 'sla'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SLA &amp; FCR %
            </button>
            <button
              type="button"
              onClick={() => setAgentMetricView('volume')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                agentMetricView === 'volume'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ticket Volume
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 h-72 w-full">
            <Bar data={agentChartData} options={agentBarOptions} />
          </div>

          <div className="lg:col-span-5 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-3 font-medium">Agent</th>
                  <th className="py-2 px-2 font-medium text-right">Resolved</th>
                  <th className="py-2 px-2 font-medium text-right">Avg Hrs</th>
                  <th className="py-2 pl-2 font-medium text-right">SLA %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {agentMetrics.map((agent) => (
                  <tr key={agent.agentName} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 pr-3 font-medium text-slate-900 whitespace-nowrap">
                      {agent.agentName}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {agent.resolvedTickets}/{agent.totalTickets}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {agent.avgResolutionHours.toFixed(1)}h
                    </td>
                    <td
                      className={`py-2.5 pl-2 text-right font-mono tabular-nums font-medium ${
                        agent.slaCompliancePct >= 90 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {agent.slaCompliancePct.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
