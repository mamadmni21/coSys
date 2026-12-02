import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_CONSTRAINTS,
  CreateTicketInput,
  Merchant,
  Shipment,
  Ticket,
  TicketPriority,
} from '../types/operations';

interface NewTicketModalProps {
  merchants: Merchant[];
  shipments: Shipment[];
  onClose: () => void;
  onSubmit: (input: CreateTicketInput) => Promise<void>;
}

export const NewTicketModal: React.FC<NewTicketModalProps> = ({
  merchants,
  shipments,
  onClose,
  onSubmit,
}) => {
  const [merchantId, setMerchantId] = useState(merchants[0]?.id || '');
  const [shipmentIdRef, setShipmentIdRef] = useState('');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<TicketPriority>(TicketPriority.HIGH);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const merchantShipments = shipments.filter((s) => s.merchant_id === merchantId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        merchant_id: merchantId,
        shipment_id_ref: shipmentIdRef || null,
        subject,
        priority,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Create Support Ticket</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Merchant</label>
              <select
                value={merchantId}
                onChange={(e) => {
                  setMerchantId(e.target.value);
                  setShipmentIdRef('');
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.tier})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value={TicketPriority.LOW}>LOW (24h SLA)</option>
                <option value={TicketPriority.MEDIUM}>MEDIUM (12h SLA)</option>
                <option value={TicketPriority.HIGH}>HIGH (8h SLA)</option>
                <option value={TicketPriority.CRITICAL}>CRITICAL (4h SLA)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Linked Shipment (Optional)
            </label>
            <select
              value={shipmentIdRef}
              onChange={(e) => setShipmentIdRef(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">None (General Inquiry)</option>
              {merchantShipments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} — {s.item_name} ({s.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              required
              minLength={BLUEPRINT_CONSTRAINTS.minSubjectLength}
              maxLength={BLUEPRINT_CONSTRAINTS.maxSubjectLength}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Summarize merchant issue..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={3}
              maxLength={BLUEPRINT_CONSTRAINTS.maxNotesLength}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Operational context, carrier details, or SLA requests..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface EscalateModalProps {
  ticket: Ticket;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export const EscalateModal: React.FC<EscalateModalProps> = ({ ticket, onClose, onConfirm }) => {
  const [reason, setReason] = useState(
    'Enterprise SLA risk detected; elevating priority to CRITICAL for immediate mitigation.',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(reason);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to escalate ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Escalate {ticket.id}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-600">{ticket.subject}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Escalation Reason
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-amber-700 rounded-lg hover:bg-amber-800 disabled:opacity-50"
            >
              {submitting ? 'Escalating...' : 'Escalate to Critical'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ResolveModalProps {
  ticket: Ticket;
  onClose: () => void;
  onConfirm: (hours: number, note: string) => Promise<void>;
}

export const ResolveModal: React.FC<ResolveModalProps> = ({ ticket, onClose, onConfirm }) => {
  const [hours, setHours] = useState('3.5');
  const [note, setNote] = useState('Root cause mitigated and merchant confirmed resolution.');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(Number(hours), note);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Resolve {ticket.id}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-600">{ticket.subject}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Resolution Duration (Hours · SLA Target {ticket.sla_target_hours}h)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              max="720"
              required
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Closing Summary
            </label>
            <textarea
              rows={3}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50"
            >
              {submitting ? 'Resolving...' : 'Mark Resolved'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface RescheduleModalProps {
  shipment: Shipment;
  onClose: () => void;
  onConfirm: (etaDate: string, note: string) => Promise<void>;
}

export const RescheduleModal: React.FC<RescheduleModalProps> = ({
  shipment,
  onClose,
  onConfirm,
}) => {
  const [etaDate, setEtaDate] = useState(shipment.eta_date);
  const [note, setNote] = useState('Expedited carrier allocation confirmed.');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(etaDate, note);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reschedule shipment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Reschedule {shipment.id}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-600">
          {shipment.item_name} · Qty {shipment.quantity}
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">New ETA Date</label>
            <input
              type="date"
              required
              value={etaDate}
              onChange={(e) => setEtaDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Operational Status Note
            </label>
            <textarea
              rows={3}
              maxLength={BLUEPRINT_CONSTRAINTS.maxDelayReasonLength}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Update ETA'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
