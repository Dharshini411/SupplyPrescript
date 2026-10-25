// SupplyPrescript API Client
// Connects to FastAPI backend (http://localhost:8000) with automatic offline fallback to local mock store.

import { initialShipments, initialDecisions, initialOutcomes } from './mockData';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Local storage keys for persistent mock state
const STORAGE_KEY_SHIPMENTS = 'supplyprescript_shipments';
const STORAGE_KEY_DECISIONS = 'supplyprescript_decisions';
const STORAGE_KEY_OUTCOMES = 'supplyprescript_outcomes';

function getLocalData(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function setLocalData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error('LocalStorage write error:', e);
  }
}

export const apiService = {
  // Check backend health
  async checkBackendHealth() {
    try {
      const res = await fetch(`${API_BASE_URL}/health`, { method: 'GET', signal: AbortSignal.timeout(2000) });
      if (res.ok) {
        const data = await res.json();
        return { isOnline: true, data };
      }
      return { isOnline: false, error: `HTTP ${res.status}` };
    } catch (err) {
      return { isOnline: false, error: err.message };
    }
  },

  // Fetch all shipments
  async getShipments() {
    try {
      const res = await fetch(`${API_BASE_URL}/shipments`, { method: 'GET', signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const data = await res.json();
        // Enrich backend shipments if they have minimal attributes
        const mockList = getLocalData(STORAGE_KEY_SHIPMENTS, initialShipments);
        const merged = (data.shipments || []).map((backendItem) => {
          const match = mockList.find((m) => m.shipment_id === backendItem.shipment_id);
          return match ? { ...match, ...backendItem } : {
            ...backendItem,
            delay_risk: backendItem.days_in_transit >= backendItem.expected_delivery_days ? "High" : "Low",
            status: "In Transit",
            order_id: `ORD-${backendItem.shipment_id * 73}`,
            origin: "Global Hub",
            destination: "Regional Center",
            prescriptive_options: mockList[0].prescriptive_options
          };
        });
        return { source: 'backend', data: merged.length ? merged : mockList };
      }
    } catch {
      // Fallback
    }
    const local = getLocalData(STORAGE_KEY_SHIPMENTS, initialShipments);
    return { source: 'local', data: local };
  },

  // Predict delay risk
  async predictDelay(expectedDeliveryDays, daysInTransit) {
    try {
      const res = await fetch(`${API_BASE_URL}/predict-delay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expected_delivery_days: Number(expectedDeliveryDays),
          days_in_transit: Number(daysInTransit)
        }),
        signal: AbortSignal.timeout(2500)
      });
      if (res.ok) {
        const data = await res.json();
        return { source: 'backend', ...data };
      }
    } catch {
      // Fallback
    }

    const expected = Number(expectedDeliveryDays);
    const elapsed = Number(daysInTransit);
    let risk = 'Low';
    let message = 'Shipment is currently within its expected delivery time';
    let probability = Math.min(95, Math.max(10, Math.round((elapsed / expected) * 70)));

    if (elapsed >= expected) {
      risk = 'High';
      message = 'Shipment may be delayed / Deadline exceeded';
      probability = Math.min(98, 85 + (elapsed - expected) * 5);
    } else if (elapsed >= expected * 0.75) {
      risk = 'Medium';
      message = 'Shipment is approaching its delivery deadline';
      probability = Math.round(50 + ((elapsed - expected * 0.75) / (expected * 0.25)) * 25);
    }

    return {
      source: 'local',
      expected_delivery_days: expected,
      days_in_transit: elapsed,
      delay_risk: risk,
      delay_probability: probability,
      message
    };
  },

  // Save manager decision
  async saveDecision(shipmentId, selectedOption, estimatedCost, notes = '') {
    const payload = {
      shipment_id: Number(shipmentId),
      selected_option: selectedOption,
      estimated_cost: Number(estimatedCost)
    };

    try {
      const res = await fetch(`${API_BASE_URL}/decisions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2500)
      });
      if (res.ok) {
        const data = await res.json();
        return { success: true, source: 'backend', decision: data.decision };
      }
    } catch {
      // Fallback
    }

    // Local persistence fallback
    const currentDecisions = getLocalData(STORAGE_KEY_DECISIONS, initialDecisions);
    const newDecision = {
      decision_id: Date.now(),
      shipment_id: Number(shipmentId),
      selected_option: selectedOption,
      estimated_cost: Number(estimatedCost),
      notes: notes || 'Prescription confirmed by supply chain operations.',
      recorded_at: new Date().toISOString(),
      status: 'Active'
    };
    const updated = [newDecision, ...currentDecisions];
    setLocalData(STORAGE_KEY_DECISIONS, updated);

    return { success: true, source: 'local', decision: newDecision };
  },

  // Get decisions history
  async getDecisions() {
    try {
      const res = await fetch(`${API_BASE_URL}/decisions`, { method: 'GET', signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const data = await res.json();
        return { source: 'backend', data: data.decisions || [] };
      }
    } catch {
      // Fallback
    }
    const local = getLocalData(STORAGE_KEY_DECISIONS, initialDecisions);
    return { source: 'local', data: local };
  },

  // Record outcome
  async recordOutcome(decisionId, actualCost, actualDeliveryDays, notes = '') {
    const payload = {
      decision_id: Number(decisionId),
      actual_cost: Number(actualCost),
      actual_delivery_days: Number(actualDeliveryDays),
      notes
    };

    try {
      const res = await fetch(`${API_BASE_URL}/outcomes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2500)
      });
      if (res.ok) {
        const data = await res.json();
        return { success: true, source: 'backend', outcome: data.outcome };
      }
    } catch {
      // Fallback
    }

    const currentOutcomes = getLocalData(STORAGE_KEY_OUTCOMES, initialOutcomes);
    const newOutcome = {
      outcome_id: Date.now(),
      ...payload
    };
    const updated = [newOutcome, ...currentOutcomes];
    setLocalData(STORAGE_KEY_OUTCOMES, updated);
    return { success: true, source: 'local', outcome: newOutcome };
  },

  // Get outcomes
  async getOutcomes() {
    try {
      const res = await fetch(`${API_BASE_URL}/outcomes`, { method: 'GET', signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const data = await res.json();
        return { source: 'backend', data: data.outcomes || [] };
      }
    } catch {
      // Fallback
    }
    const local = getLocalData(STORAGE_KEY_OUTCOMES, initialOutcomes);
    return { source: 'local', data: local };
  }
};
