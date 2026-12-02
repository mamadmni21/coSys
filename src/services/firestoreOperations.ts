import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  SEED_INVENTORY,
  SEED_MERCHANTS,
  SEED_RESOLUTION_TRENDS,
  SEED_SHIPMENTS,
  SEED_TICKETS,
} from '../data/seedOperationsData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_CONSTRAINTS,
  CreateTicketInput,
  getSlaTargetHours,
  InventoryItem,
  Merchant,
  ResolutionTrendPoint,
  sanitizeShortId,
  Shipment,
  Ticket,
  TicketPriority,
  TicketStatus,
  validateCreateTicketInput,
  validateRescheduleInput,
} from '../types/operations';

export interface WorkspaceCallbacks {
  onMerchants: (items: Merchant[]) => void;
  onInventory: (items: InventoryItem[]) => void;
  onShipments: (items: Shipment[]) => void;
  onTickets: (items: Ticket[]) => void;
  onTrends: (items: ResolutionTrendPoint[]) => void;
  onError: (err: Error) => void;
}

export async function ensureUserProfileAndWorkspace(user: User): Promise<void> {
  if (!user.emailVerified) {
    return;
  }

  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let existingUserExists = false;
  try {
    const existingUser = await getDoc(userRef);
    existingUserExists = existingUser.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  try {
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Operations Lead')
      .trim()
      .slice(0, BLUEPRINT_CONSTRAINTS.maxNameLength);
    const email = (user.email || 'operator@cosys.local').trim().slice(0, 254);

    if (!existingUserExists) {
      await setDoc(userRef, {
        uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const workspacePath = `workspaces/${uid}`;
  const workspaceRef = doc(db, 'workspaces', uid);

  let wsExists = false;
  try {
    const wsSnap = await getDoc(workspaceRef);
    wsExists = wsSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, workspacePath);
  }

  if (!wsExists) {
    try {
      await setDoc(workspaceRef, {
        id: uid,
        ownerId: uid,
        name: 'Primary Operations Control Tower',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, workspacePath);
    }
    await seedWorkspaceCollections(uid);
  } else {
    try {
      const existingMerchants = await getDocs(
        query(collection(db, `workspaces/${uid}/merchants`), where('ownerId', '==', uid)),
      );
      if (existingMerchants.empty) {
        await seedWorkspaceCollections(uid);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `workspaces/${uid}/merchants`);
    }
  }
}

export async function seedWorkspaceCollections(uid: string): Promise<void> {
  // Phase 1: Merchants, Inventory, and Resolution Trends (parent documents required by exists() rules)
  try {
    const phase1Batch = writeBatch(db);
    for (const merchant of SEED_MERCHANTS) {
      const ref = doc(db, `workspaces/${uid}/merchants`, merchant.id);
      phase1Batch.set(ref, {
        ...merchant,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const item of SEED_INVENTORY) {
      const ref = doc(db, `workspaces/${uid}/inventory`, item.sku);
      phase1Batch.set(ref, {
        ...item,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const point of SEED_RESOLUTION_TRENDS) {
      const ref = doc(db, `workspaces/${uid}/resolutionTrends`, point.id);
      phase1Batch.set(ref, {
        ...point,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await phase1Batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${uid}/merchants`);
  }

  // Phase 2: Shipments and Tickets (referencing merchants & inventory verified via exists())
  try {
    const phase2Batch = writeBatch(db);
    for (const shipment of SEED_SHIPMENTS) {
      const ref = doc(db, `workspaces/${uid}/shipments`, shipment.id);
      phase2Batch.set(ref, {
        ...shipment,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ticket of SEED_TICKETS) {
      const ref = doc(db, `workspaces/${uid}/tickets`, ticket.id);
      phase2Batch.set(ref, {
        ...ticket,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await phase2Batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${uid}/tickets`);
  }
}

export async function resetWorkspaceData(uid: string): Promise<void> {
  const subcollections = ['tickets', 'shipments', 'merchants', 'inventory', 'resolutionTrends'] as const;

  try {
    const deleteBatch = writeBatch(db);
    for (const colName of subcollections) {
      const colPath = `workspaces/${uid}/${colName}`;
      const snap = await getDocs(query(collection(db, colPath), where('ownerId', '==', uid)));
      snap.forEach((docSnap) => {
        deleteBatch.delete(docSnap.ref);
      });
    }
    await deleteBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${uid}`);
  }

  await seedWorkspaceCollections(uid);
}

export function subscribeWorkspaceData(uid: string, callbacks: WorkspaceCallbacks): Unsubscribe {
  const unsubscribers: Unsubscribe[] = [];

  const listen = <T>(
    subName: string,
    onData: (rows: T[]) => void,
    sortFn?: (a: T, b: T) => number,
  ) => {
    const path = `workspaces/${uid}/${subName}`;
    const q = query(collection(db, path), where('ownerId', '==', uid));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => d.data() as T);
        if (sortFn) {
          rows.sort(sortFn);
        }
        onData(rows);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          callbacks.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );
    unsubscribers.push(unsub);
  };

  listen<Merchant>('merchants', callbacks.onMerchants, (a, b) => a.id.localeCompare(b.id));
  listen<InventoryItem>('inventory', callbacks.onInventory, (a, b) => a.sku.localeCompare(b.sku));
  listen<Shipment>('shipments', callbacks.onShipments, (a, b) => a.id.localeCompare(b.id));
  listen<Ticket>('tickets', callbacks.onTickets, (a, b) => b.id.localeCompare(a.id));
  listen<ResolutionTrendPoint>(
    'resolutionTrends',
    callbacks.onTrends,
    (a, b) => a.sortOrder - b.sortOrder,
  );

  return () => {
    unsubscribers.forEach((u) => u());
  };
}

export async function createSupportTicket(
  uid: string,
  input: CreateTicketInput,
  merchant: Merchant,
  existingTicketCount: number,
): Promise<Ticket> {
  const validationError = validateCreateTicketInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const nextNum = 5000 + existingTicketCount + 1;
  const randomSuffix = Math.floor(10 + Math.random() * 89);
  const ticketId = sanitizeShortId(`TKT-${nextNum}-${randomSuffix}`);
  const cleanShipmentRef =
    input.shipment_id_ref && input.shipment_id_ref.trim().length > 0
      ? sanitizeShortId(input.shipment_id_ref)
      : null;

  const newTicket: Ticket = {
    id: ticketId,
    ownerId: uid,
    merchant_id: sanitizeShortId(input.merchant_id),
    shipment_id_ref: cleanShipmentRef,
    subject: input.subject.trim().slice(0, BLUEPRINT_CONSTRAINTS.maxSubjectLength),
    priority: input.priority,
    status: TicketStatus.OPEN,
    notes: input.notes.trim().slice(0, BLUEPRINT_CONSTRAINTS.maxNotesLength),
    agent_name: merchant.account_owner,
    resolution_hours: null,
    sla_target_hours: getSlaTargetHours(input.priority),
  };

  const path = `workspaces/${uid}/tickets/${ticketId}`;
  try {
    await setDoc(doc(db, path), {
      ...newTicket,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newTicket;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function escalateSupportTicket(
  uid: string,
  ticket: Ticket,
  reason: string,
): Promise<void> {
  if (ticket.status === TicketStatus.RESOLVED) {
    throw new Error('Resolved tickets are locked and cannot be escalated.');
  }
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) {
    throw new Error('Please provide a brief escalation justification.');
  }

  const entry = `[ESCALATED -> CRITICAL] ${cleanReason}`;
  const updatedNotes = `${ticket.notes ? `${ticket.notes}\n` : ''}${entry}`.slice(
    0,
    BLUEPRINT_CONSTRAINTS.maxNotesLength,
  );
  const nextStatus =
    ticket.status === TicketStatus.OPEN ? TicketStatus.IN_PROGRESS : ticket.status;

  const path = `workspaces/${uid}/tickets/${ticket.id}`;
  try {
    await updateDoc(doc(db, path), {
      priority: TicketPriority.CRITICAL,
      status: nextStatus,
      notes: updatedNotes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resolveSupportTicket(
  uid: string,
  ticket: Ticket,
  resolutionHours: number,
  resolutionNote: string,
): Promise<void> {
  if (ticket.status === TicketStatus.RESOLVED) {
    throw new Error('Ticket is already resolved.');
  }
  if (!Number.isFinite(resolutionHours) || resolutionHours < 0.1 || resolutionHours > 720) {
    throw new Error('Resolution hours must be between 0.1 and 720.');
  }

  const cleanNote = resolutionNote.trim();
  const updatedNotes = cleanNote
    ? `${ticket.notes ? `${ticket.notes}\n` : ''}[RESOLVED in ${resolutionHours.toFixed(1)}h] ${cleanNote}`.slice(
        0,
        BLUEPRINT_CONSTRAINTS.maxNotesLength,
      )
    : ticket.notes;

  const path = `workspaces/${uid}/tickets/${ticket.id}`;
  try {
    await updateDoc(doc(db, path), {
      status: TicketStatus.RESOLVED,
      resolution_hours: Number(resolutionHours.toFixed(2)),
      notes: updatedNotes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rescheduleFulfillmentShipment(
  uid: string,
  shipment: Shipment,
  etaDate: string,
  statusNote: string,
): Promise<void> {
  const err = validateRescheduleInput(etaDate, statusNote);
  if (err) {
    throw new Error(err);
  }

  const cleanNote = statusNote.trim();
  const combinedReason = cleanNote
    ? (shipment.delay_reason
        ? `${shipment.delay_reason} | Reschedule note: ${cleanNote}`
        : cleanNote
      ).slice(0, BLUEPRINT_CONSTRAINTS.maxDelayReasonLength)
    : shipment.delay_reason;

  const path = `workspaces/${uid}/shipments/${shipment.id}`;
  try {
    await updateDoc(doc(db, path), {
      eta_date: etaDate.trim(),
      delay_reason: combinedReason,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
