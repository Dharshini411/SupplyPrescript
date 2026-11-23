// SupplyPrescript API Integration Layer
// Connects to FastAPI backend (default: http://127.0.0.1:8000)
// Configurable via VITE_API_URL or VITE_BACKEND_URL environment variables
// Features safe field mapping and automatic fallback to verified DataCo sample dataset.

import { initialShipments } from './mockData.js';

export const API_BASE_URL =
  (typeof import.meta !== 'undefined' &&
    (import.meta.env?.VITE_API_URL || import.meta.env?.VITE_BACKEND_URL)) ||
  'http://127.0.0.1:8000';

// Local storage keys for persistent offline store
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

/**
 * Safely normalizes and enriches a shipment record from either:
 * - Live FastAPI backend (which may return minimal or differently-keyed fields)
 * - Local storage or fallback sample dataset
 *
 * Ensures all UI components receive guaranteed non-null, properly-typed properties.
 */
export function normalizeShipment(raw, index = 0, sampleFallbacks = initialShipments) {
  if (!raw || typeof raw !== 'object') {
    const fallback = sampleFallbacks[index % sampleFallbacks.length] || initialShipments[0];
    return { ...fallback };
  }

  // 1. Resolve primary identifier safely
  const rawId = raw.shipment_id ?? raw.id ?? raw.order_id ?? raw.DeliveryId;
  const shipment_id = typeof rawId === 'number' ? rawId : parseInt(rawId, 10) || (101 + index);

  // 2. Locate baseline sample record for descriptive enrichment if backend returns only telemetry
  const sampleMatch =
    sampleFallbacks.find((s) => s.shipment_id === shipment_id) ||
    sampleFallbacks[index % sampleFallbacks.length] ||
    null;

  const parseNum = (val, fallback = 0) => {
    if (val == null || val === '') return fallback;
    const parsed = Number(val);
    return isNaN(parsed) ? fallback : parsed;
  };

  // 3. Resolve numerical transit telemetry with safe type coercion
  const days_in_transit = Math.max(
    0,
    parseNum(
      raw.days_in_transit ??
      raw.days_transit ??
      raw.daysInTransit ??
      raw['Days for shipping (real)'],
      sampleMatch?.days_in_transit ?? 0
    )
  );

  const expected_delivery_days = Math.max(
    1,
    parseNum(
      raw.expected_delivery_days ??
      raw.expected_days ??
      raw.expectedDeliveryDays ??
      raw['Days for shipment (scheduled)'],
      sampleMatch?.expected_delivery_days ?? 14
    )
  );

  const shipping_cost = Math.max(
    0,
    parseNum(
      raw.shipping_cost ??
      raw.cost ??
      raw.shipping_fee ??
      raw.shippingCost,
      sampleMatch?.shipping_cost ?? 3000
    )
  );

  const order_value = Math.max(
    0,
    parseNum(
      raw.order_value ??
      raw.sales ??
      raw.order_amount ??
      raw.Sales ??
      raw.orderValue,
      sampleMatch?.order_value ?? (shipping_cost ? shipping_cost * 12 : 25000)
    )
  );

  // 4. Resolve delay risk level ("High", "Medium", "Low")
  let delay_risk = 'Low';
  const rawRisk = raw.delay_risk ?? raw.risk ?? raw.risk_level ?? raw.delayRisk;
  if (rawRisk != null) {
    const r = String(rawRisk).trim().toLowerCase();
    if (r.includes('high') || r === '1' || r.includes('late') || r.includes('critical')) delay_risk = 'High';
    else if (r.includes('med') || r.includes('warn') || r.includes('mod')) delay_risk = 'Medium';
    else delay_risk = 'Low';
  } else {
    // Dynamic rule-based classification based on elapsed transit vs deadline
    if (days_in_transit >= expected_delivery_days) delay_risk = 'High';
    else if (days_in_transit >= expected_delivery_days * 0.75) delay_risk = 'Medium';
    else delay_risk = 'Low';
  }

  // 5. Resolve delay probability percentage (0 - 100)
  let delay_probability;
  const rawProb = raw.delay_probability ?? raw.probability ?? raw.delay_prob ?? raw.delayProbability ?? raw.risk_score;
  if (rawProb != null && rawProb !== '' && !isNaN(Number(rawProb))) {
    const numProb = Number(rawProb);
    // Backend may return probability normalized to 0.0 - 1.0 or standard 0 - 100
    delay_probability = numProb <= 1 && numProb > 0 ? Math.round(numProb * 100) : Math.round(numProb);
  } else if (sampleMatch?.delay_probability != null) {
    delay_probability = sampleMatch.delay_probability;
  } else {
    if (delay_risk === 'High') {
      const overdue = Math.max(0, days_in_transit - expected_delivery_days);
      delay_probability = Math.min(98, 85 + overdue * 4);
    } else if (delay_risk === 'Medium') {
      delay_probability = Math.min(84, Math.max(50, Math.round((days_in_transit / expected_delivery_days) * 85)));
    } else {
      delay_probability = Math.min(45, Math.max(5, Math.round((days_in_transit / expected_delivery_days) * 45)));
    }
  }

  // 6. Resolve status badge
  let status = raw.status || raw.delivery_status || raw.status_text;
  if (!status) {
    if (delay_risk === 'High') status = 'Late Delivery Risk';
    else if (delay_risk === 'Medium') status = 'Approaching Deadline';
    else status = 'On Schedule';
  }

  // 7. Resolve descriptive logistics fields safely with alias support
  const product =
    raw.product ||
    raw.product_name ||
    raw['Product Name'] ||
    raw.productName ||
    sampleMatch?.product ||
    `Shipment #${shipment_id} Cargo`;

  const order_id =
    raw.order_id ||
    raw['Order Id'] ||
    raw.orderId ||
    sampleMatch?.order_id ||
    `ORD-${shipment_id * 73}`;

  const category =
    raw.category ||
    raw.product_category ||
    raw['Category Name'] ||
    raw.category_name ||
    sampleMatch?.category ||
    'Standard Logistics';

  const supplier =
    raw.supplier ||
    raw.supplier_name ||
    raw['Supplier Name'] ||
    raw.supplierName ||
    sampleMatch?.supplier ||
    'Global Logistics Partner';

  const origin =
    raw.origin ||
    raw.origin_port ||
    raw.origin_city ||
    sampleMatch?.origin ||
    'Global Port Hub';

  const destination =
    raw.destination ||
    raw.destination_port ||
    raw.destination_city ||
    sampleMatch?.destination ||
    'Regional Distribution Hub';

  const shipping_mode =
    raw.shipping_mode ||
    raw['Shipping Mode'] ||
    raw.shippingMode ||
    sampleMatch?.shipping_mode ||
    'Standard Class';

  const customer_segment =
    raw.customer_segment ||
    raw['Customer Segment'] ||
    raw.customerSegment ||
    sampleMatch?.customer_segment ||
    'Enterprise OEM';

  // 8. Resolve prescriptive trade-off options safely
  let prescriptive_options = [];
  if (Array.isArray(raw.prescriptive_options) && raw.prescriptive_options.length > 0) {
    prescriptive_options = raw.prescriptive_options.map((opt, optIdx) => ({
      id: opt.id || `option_${optIdx + 1}`,
      name: opt.name || 'Mitigation Option',
      provider: opt.provider || 'Operations Provider',
      description: opt.description || 'Logistics intervention to protect delivery timeline.',
      estimated_cost: Number(opt.estimated_cost ?? Math.round(shipping_cost * 0.4)),
      transit_reduction_days: Number(opt.transit_reduction_days ?? 2),
      new_delivery_days: Number(opt.new_delivery_days ?? Math.max(1, expected_delivery_days - 2)),
      risk_reduction: opt.risk_reduction || 'Reduces delay risk',
      recommendation_tag: opt.recommendation_tag || (opt.recommended ? 'AI Recommended' : 'Alternative Option'),
      recommended: Boolean(opt.recommended)
    }));
  } else if (sampleMatch?.prescriptive_options && sampleMatch.prescriptive_options.length > 0) {
    prescriptive_options = sampleMatch.prescriptive_options;
  } else {
    // Generate the 3 canonical prescriptive trade-off options scaled to this shipment
    prescriptive_options = [
      {
        id: 'air_freight',
        name: 'Expedited Air Freight',
        provider: 'Apex Priority Air Cargo',
        description: 'Reroute batch to express air corridor to bypass seaport bottlenecks.',
        estimated_cost: Math.round(shipping_cost * 0.65),
        transit_reduction_days: Math.max(2, Math.round(expected_delivery_days * 0.35)),
        new_delivery_days: Math.max(1, expected_delivery_days - Math.round(expected_delivery_days * 0.35)),
        risk_reduction: `Reduces delay risk from ${delay_probability}% to 8%`,
        recommendation_tag: 'Fastest Recovery',
        recommended: false
      },
      {
        id: 'secondary_supplier',
        name: 'Secondary Regional Supplier',
        provider: 'Midwest Component Hub',
        description: 'Source contingency inventory from regional buffer while standard shipment continues.',
        estimated_cost: Math.round(shipping_cost * 0.35),
        transit_reduction_days: Math.max(1, Math.round(expected_delivery_days * 0.2)),
        new_delivery_days: Math.max(1, expected_delivery_days - Math.round(expected_delivery_days * 0.2)),
        risk_reduction: `Reduces delay risk from ${delay_probability}% to 18%`,
        recommendation_tag: 'Optimal Balance',
        recommended: true
      },
      {
        id: 'delay_launch',
        name: 'Adjust Milestone / Client SLA',
        provider: 'Customer Operations Team',
        description: 'Formally extend client delivery window by agreed buffer with no freight surcharge.',
        estimated_cost: 350,
        transit_reduction_days: 0,
        new_delivery_days: expected_delivery_days + 2,
        risk_reduction: 'Eliminates SLA breach penalty, extends milestone',
        recommendation_tag: 'Lowest Cost',
        recommended: false
      }
    ];
  }

  // 9. Resolve optional financial and schedule fields (sales, profit, scheduled/actual days)
  const sales =
    raw.sales ??
    raw.Sales ??
    raw.order_value ??
    raw.orderValue ??
    sampleMatch?.sales ??
    sampleMatch?.order_value ??
    order_value;

  const profit =
    raw.profit ??
    raw.benefit_per_order ??
    raw.order_profit_per_order ??
    raw['Benefit per order'] ??
    raw['Order Profit Per Order'] ??
    sampleMatch?.profit ??
    null;

  const scheduled_shipping_days =
    raw.scheduled_shipping_days ??
    raw.expected_delivery_days ??
    raw['Days for shipment (scheduled)'] ??
    sampleMatch?.expected_delivery_days ??
    expected_delivery_days;

  const actual_shipping_days =
    raw.actual_shipping_days ??
    raw.days_in_transit ??
    raw['Days for shipping (real)'] ??
    sampleMatch?.days_in_transit ??
    days_in_transit;

  return {
    ...raw,
    shipment_id,
    order_id,
    product,
    category,
    supplier,
    origin,
    destination,
    shipping_mode,
    expected_delivery_days,
    days_in_transit,
    shipping_cost,
    order_value,
    customer_segment,
    delay_risk,
    delay_probability,
    status,
    prescriptive_options,
    sales,
    profit,
    scheduled_shipping_days,
    actual_shipping_days
  };
}

function shouldUseProxy() {
  if (typeof window === 'undefined') return false;
  const host = window.location?.hostname;
  const isLocalOrigin = host === 'localhost' || host === '127.0.0.1';
  let targetIsLocal = false;
  try {
    const parsed = new URL(API_BASE_URL);
    targetIsLocal = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  } catch {
    targetIsLocal = false;
  }
  return isLocalOrigin && targetIsLocal;
}

/**
 * Unified fetch wrapper for FastAPI endpoints.
 * Uses the same-origin `/api` Vite proxy on localhost to avoid cross-origin (CORS) blocks
 * when the backend does not expose CORS headers, with direct URL fallback outside Vite proxy.
 */
async function apiFetch(endpoint, { timeoutMs = 4500, ...fetchOptions } = {}) {
  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const directUrl = `${API_BASE_URL.replace(/\/+$/, '')}${normalizedPath}`;
  const useProxy = shouldUseProxy();
  const targetUrl = useProxy ? `/api${normalizedPath}` : directUrl;

  let res;
  try {
    res = await fetch(targetUrl, {
      ...fetchOptions,
      signal: fetchOptions.signal || AbortSignal.timeout(timeoutMs)
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new Error(`Request timed out contacting ${API_BASE_URL}${normalizedPath}`);
    }
    throw new Error(
      `${err.message || 'Network error'} — unable to reach ${API_BASE_URL}${normalizedPath}`
    );
  }

  // If Vite proxy path is not mounted (e.g. static file host returning HTML or non-JSON 404), retry direct backend URL
  const contentType = res.headers.get('content-type') || '';
  if (
    useProxy &&
    !contentType.includes('application/json') &&
    (res.status === 404 || contentType.includes('text/html'))
  ) {
    try {
      res = await fetch(directUrl, {
        ...fetchOptions,
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (directErr) {
      if (directErr.name === 'TimeoutError' || directErr.name === 'AbortError') {
        throw new Error(`Request timed out contacting ${directUrl}`);
      }
      throw new Error(
        `${directErr.message || 'Failed to fetch'} (backend at ${directUrl} unreachable or blocked by CORS)`
      );
    }
  }

  // Detect Vite proxy connection refusal (500/502/504 with non-JSON error text)
  const finalContentType = res.headers.get('content-type') || '';
  if (useProxy && res.status >= 500 && !finalContentType.includes('application/json')) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Backend server unreachable at ${API_BASE_URL} (HTTP ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ''})`
    );
  }

  return res;
}

export const apiService = {
  // Check backend health via GET /health
  async checkBackendHealth() {
    try {
      const res = await apiFetch('/health', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 3500
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        return { isOnline: true, data, error: null };
      }
      const errJson = contentType.includes('application/json')
        ? await res.json().catch(() => ({}))
        : {};
      const detail = errJson.detail || errJson.error || `HTTP ${res.status} (${res.statusText || 'Error'})`;
      return { isOnline: false, error: detail };
    } catch (err) {
      return { isOnline: false, error: err.message || 'Backend health check failed' };
    }
  },

  // Fetch all shipments from backend GET /shipments with graceful fallback
  async getShipments() {
    let fetchError = null;
    let statusCode = null;

    try {
      const res = await apiFetch('/shipments', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 5000
      });

      statusCode = res.status;
      const contentType = res.headers.get('content-type') || '';

      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        // Support array directly, { shipments: [...] }, { data: [...] }, { data: { shipments: [...] } }, { items: [...] }, or { result: [...] }
        const rawList = Array.isArray(json)
          ? json
          : (json.shipments || json.data?.shipments || json.data || json.items || json.result || []);

        if (Array.isArray(rawList)) {
          const normalized = rawList.map((item, idx) =>
            normalizeShipment(item, idx, initialShipments)
          );

          // Proactively synchronize live delay predictions via POST /predict-delay
          await Promise.allSettled(
            normalized.map(async (shipment) => {
              try {
                const predPayload = {
                  expected_delivery_days: Number(shipment.expected_delivery_days || 14),
                  days_in_transit: Number(shipment.days_in_transit || 0)
                };
                if (shipment.shipping_mode) predPayload.shipping_mode = shipment.shipping_mode;
                if (shipment.sales != null && !isNaN(Number(shipment.sales))) predPayload.sales = Number(shipment.sales);
                if (shipment.customer_segment) predPayload.customer_segment = shipment.customer_segment;

                const predRes = await apiFetch('/predict-delay', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json'
                  },
                  body: JSON.stringify(predPayload),
                  timeoutMs: 3000
                });
                if (predRes.ok) {
                  const predData = await predRes.json();
                  if (predData.delay_risk) {
                    shipment.delay_risk = predData.delay_risk;
                    shipment.prediction_source = 'backend';
                    if (predData.message) {
                      shipment.prediction_message = predData.message;
                    }
                    if (predData.model_name) {
                      shipment.model_name = predData.model_name;
                    }
                    const rawProb = predData.delay_probability ?? predData.ml_probability;
                    if (rawProb != null && !isNaN(Number(rawProb))) {
                      shipment.delay_probability = Math.round(Number(rawProb));
                    } else if (predData.delay_risk === 'High') {
                      shipment.delay_probability = Math.max(88, shipment.delay_probability || 92);
                    } else if (predData.delay_risk === 'Medium') {
                      shipment.delay_probability = Math.max(60, shipment.delay_probability || 68);
                    } else {
                      shipment.delay_probability = Math.min(25, shipment.delay_probability || 15);
                    }

                    if (predData.delay_risk === 'High') {
                      shipment.status = 'Late Delivery Risk';
                    } else if (predData.delay_risk === 'Medium') {
                      shipment.status = 'Approaching Deadline';
                    } else {
                      shipment.status = 'On Schedule';
                    }
                  }
                }
              } catch {
                // If individual delay prediction call fails, keep baseline calculation
              }
            })
          );

          return {
            success: true,
            source: 'backend',
            data: normalized,
            error: null,
            statusCode
          };
        }

        fetchError = 'Received unexpected data format from GET /shipments';
      } else {
        const errJson = contentType.includes('application/json')
          ? await res.json().catch(() => ({}))
          : {};
        fetchError = errJson.detail || errJson.error || `GET /shipments returned HTTP ${res.status}`;
      }
    } catch (err) {
      fetchError = err.message || `Unable to reach backend at ${API_BASE_URL}/shipments`;
    }

    // Fallback sample data only when the backend is unavailable
    const normalizedFallback = initialShipments.map((item, idx) =>
      normalizeShipment(item, idx, initialShipments)
    );

    return {
      success: false,
      source: 'fallback',
      data: normalizedFallback,
      error: fetchError,
      statusCode
    };
  },

  // Predict delay risk via POST /predict-delay
  async predictDelay(expectedDeliveryDays, daysInTransit, context = {}) {
    const expected = Number(expectedDeliveryDays);
    const elapsed = Number(daysInTransit);

    if (!Number.isFinite(expected) || !Number.isFinite(elapsed) || expected <= 0 || elapsed < 0) {
      return {
        source: 'validation',
        success: false,
        error: 'Please enter valid positive expected delivery days and non-negative transit days.'
      };
    }

    let apiError = null;

    try {
      const payload = {
        expected_delivery_days: Math.round(expected),
        days_in_transit: Math.round(elapsed)
      };
      if (context && typeof context === 'object') {
        if (context.shipping_mode) payload.shipping_mode = context.shipping_mode;
        if (context.sales != null && !isNaN(Number(context.sales))) payload.sales = Number(context.sales);
        if (context.customer_segment) payload.customer_segment = context.customer_segment;
        if (context.market) payload.market = context.market;
        if (context.order_region) payload.order_region = context.order_region;
        if (context.department_name) payload.department_name = context.department_name;
      }

      const res = await apiFetch('/predict-delay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload),
        timeoutMs: 3500
      });

      const contentType = res.headers.get('content-type') || '';

      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.error) {
          return {
            source: 'backend',
            success: false,
            error: data.error
          };
        }
        const risk = data.delay_risk || (elapsed >= expected ? 'High' : elapsed >= expected * 0.75 ? 'Medium' : 'Low');
        const rawProb = data.delay_probability ?? data.ml_probability;
        const prob = (rawProb != null && !isNaN(Number(rawProb)))
          ? Math.round(Number(rawProb))
          : (risk === 'High'
              ? Math.min(98, 85 + Math.max(0, elapsed - expected) * 4)
              : risk === 'Medium'
              ? Math.min(84, Math.max(50, Math.round((elapsed / (expected || 1)) * 85)))
              : Math.min(45, Math.max(5, Math.round((elapsed / (expected || 1)) * 45))));

        return {
          source: 'backend',
          success: true,
          error: null,
          expected_delivery_days: data.expected_delivery_days ?? expected,
          days_in_transit: data.days_in_transit ?? elapsed,
          delay_risk: risk,
          delay_probability: prob,
          ml_probability: data.ml_probability != null ? Number(data.ml_probability) : prob,
          model_name: data.model_name || null,
          message: data.message || 'Evaluated by backend delay prediction service'
        };
      } else {
        const errJson = contentType.includes('application/json')
          ? await res.json().catch(() => ({}))
          : {};
        const detail = errJson.detail || errJson.error || errJson.message;
        if (res.status === 400 || res.status === 422) {
          return {
            source: 'backend',
            success: false,
            error: detail || 'Invalid delivery day parameters provided.'
          };
        }
        apiError = detail || `Prediction service returned status ${res.status}`;
      }
    } catch (err) {
      apiError = err.message || 'Prediction backend unavailable — displaying offline risk estimate.';
    }

    // Offline fallback calculation when backend is unreachable
    let risk = 'Low';
    let message = 'Shipment is currently within its expected delivery time';
    let probability = Math.min(95, Math.max(10, Math.round((elapsed / (expected || 1)) * 70)));

    if (elapsed >= expected) {
      risk = 'High';
      message = 'Shipment may be delayed';
      probability = Math.min(98, 85 + (elapsed - expected) * 5);
    } else if (elapsed >= expected * 0.75) {
      risk = 'Medium';
      message = 'Shipment is approaching its delivery deadline';
      probability = Math.round(50 + ((elapsed - expected * 0.75) / (expected * 0.25 || 1)) * 25);
    }

    return {
      source: 'fallback',
      success: false,
      error: apiError,
      expected_delivery_days: expected,
      days_in_transit: elapsed,
      delay_risk: risk,
      delay_probability: probability,
      message,
      is_fallback: true
    };
  },

  // Fetch alternative recommendations via POST /recommendations
  async getRecommendations(shipment) {
    if (!shipment) {
      return { success: false, source: 'fallback', data: [], error: 'No shipment selected' };
    }

    const shipmentId = Number(shipment.shipment_id || 101);
    const expectedDays = Math.max(1, Number(
      shipment.expected_delivery_days ??
      shipment.scheduled_shipping_days ??
      shipment['Days for shipping (scheduled)'] ??
      14
    ));
    const daysInTransit = Math.max(0, Number(
      shipment.days_in_transit ??
      shipment.actual_shipping_days ??
      shipment['Days for shipping (real)'] ??
      0
    ));
    const shippingCost = Math.max(0, Number(
      shipment.shipping_cost ??
      (shipment.sales ? Math.round(Number(shipment.sales) * 0.15) : 3000)
    ));
    const delayRisk = String(shipment.delay_risk || 'Medium');

    const payload = {
      shipment_id: shipmentId,
      expected_delivery_days: expectedDays,
      days_in_transit: daysInTransit,
      shipping_cost: shippingCost,
      delay_risk: delayRisk
    };

    try {
      const res = await apiFetch('/recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload),
        timeoutMs: 3500
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        const rawOptions = Array.isArray(json)
          ? json
          : (json.recommendations || json.options || json.prescriptive_options || json.data || []);

        if (Array.isArray(rawOptions)) {
          const parsed = rawOptions.map((opt, idx) => ({
            id: opt.id || opt.option_id || `option_${idx + 1}`,
            name: opt.name || opt.recommended_action || opt.action || 'Prescriptive Option',
            provider: opt.provider || 'Operations Logistics Provider',
            description: opt.description || 'Logistics intervention to mitigate shipment delivery delay.',
            estimated_cost: Number(opt.estimated_cost ?? opt.cost ?? Math.round(shippingCost * 0.4)),
            transit_reduction_days: Number(opt.transit_reduction_days ?? opt.days_saved ?? 2),
            new_delivery_days: Number(
              opt.new_delivery_days ??
              opt.revised_delivery_days ??
              Math.max(1, expectedDays - Number(opt.transit_reduction_days ?? 2))
            ),
            risk_reduction: opt.risk_reduction || opt.impact || 'Reduces delay risk',
            projected_delay_days: opt.projected_delay_days != null ? Number(opt.projected_delay_days) : null,
            projected_delay_risk: opt.projected_delay_risk || null,
            recommendation_tag:
              opt.recommendation_tag ||
              (opt.recommended ? 'AI Recommended' : 'Alternative Option'),
            recommended: Boolean(opt.recommended)
          }));

          return {
            success: true,
            source: 'backend',
            data: parsed,
            total: parsed.length,
            error: null
          };
        }
      } else if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          success: false,
          source: 'backend_error',
          data: [],
          error: errJson.detail || `Server returned error (${res.status})`
        };
      }
    } catch {
      // Backend offline or endpoint unreachable - fallback cleanly
    }

    // Graceful fallback to verified sample prescriptive options
    const fallbackOptions =
      Array.isArray(shipment.prescriptive_options) && shipment.prescriptive_options.length > 0
        ? shipment.prescriptive_options
        : [
            {
              id: 'air_freight',
              name: 'Expedited Air Freight',
              provider: 'Apex Priority Air Cargo',
              description: 'Reroute batch to express air corridor to bypass seaport bottlenecks.',
              estimated_cost: Math.round(shippingCost * 0.65),
              transit_reduction_days: Math.max(2, Math.round(expectedDays * 0.35)),
              new_delivery_days: Math.max(1, expectedDays - Math.round(expectedDays * 0.35)),
              projected_delay_days: 0,
              projected_delay_risk: 'Low',
              risk_reduction: `Reduces delay risk from ${shipment.delay_probability || 85}% to 8%`,
              recommendation_tag: 'Fastest Recovery',
              recommended: delayRisk === 'High'
            },
            {
              id: 'secondary_supplier',
              name: 'Secondary Regional Supplier',
              provider: 'Midwest Component Hub',
              description: 'Source contingency inventory from regional buffer while standard shipment continues.',
              estimated_cost: Math.round(shippingCost * 0.35),
              transit_reduction_days: Math.max(1, Math.round(expectedDays * 0.2)),
              new_delivery_days: Math.max(1, expectedDays - Math.round(expectedDays * 0.2)),
              projected_delay_days: 0,
              projected_delay_risk: 'Low',
              risk_reduction: `Reduces delay risk from ${shipment.delay_probability || 85}% to 18%`,
              recommendation_tag: 'Optimal Balance',
              recommended: delayRisk !== 'High'
            },
            {
              id: 'delay_launch',
              name: 'Adjust Milestone / Client SLA',
              provider: 'Customer Operations Team',
              description: 'Formally extend client delivery window by agreed buffer with no freight surcharge.',
              estimated_cost: 350,
              transit_reduction_days: 0,
              new_delivery_days: expectedDays + 2,
              projected_delay_days: 2,
              projected_delay_risk: 'Medium',
              risk_reduction: 'Eliminates SLA breach penalty, extends milestone',
              recommendation_tag: 'Lowest Cost',
              recommended: false
            }
          ];

    return {
      success: false,
      source: 'fallback',
      data: fallbackOptions,
      error: 'Operating with local prescriptive dataset (FastAPI offline)'
    };
  },

  // Save manager decision via POST /decisions
  async saveDecision(shipmentId, selectedOption, estimatedCost, notes = '') {
    const payload = {
      shipment_id: Number(shipmentId),
      selected_option: selectedOption,
      estimated_cost: Number(estimatedCost)
    };

    try {
      const res = await apiFetch('/decisions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload),
        timeoutMs: 3500
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        const enriched = {
          ...data.decision,
          notes: notes || ''
        };
        // Update local cache
        const currentDecisions = getLocalData(STORAGE_KEY_DECISIONS, []);
        const updated = [enriched, ...currentDecisions.filter(d => d.decision_id !== enriched.decision_id)];
        setLocalData(STORAGE_KEY_DECISIONS, updated);

        return {
          success: true,
          source: 'backend',
          decision: enriched,
          message: data.message || 'Manager decision saved successfully'
        };
      } else if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          success: false,
          source: 'backend',
          error: errJson.detail || `Server returned error (${res.status})`
        };
      }
    } catch {
      // Backend offline or unreachable
      return {
        success: false,
        source: 'offline',
        error: 'Unable to reach the decisions API. Please verify FastAPI backend is running.'
      };
    }

    return {
      success: false,
      source: 'unknown',
      error: 'Unexpected response from decisions API.'
    };
  },

  // Get decisions history via GET /decisions
  async getDecisions() {
    try {
      const res = await apiFetch('/decisions', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 3500
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        const list = Array.isArray(data.decisions) ? data.decisions : [];
        setLocalData(STORAGE_KEY_DECISIONS, list);
        return {
          success: true,
          source: 'backend',
          data: list,
          total: data.total ?? list.length,
          error: null
        };
      } else if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          success: false,
          source: 'backend_error',
          data: [],
          total: 0,
          error: errJson.detail || `Failed to fetch decisions (${res.status})`
        };
      }
    } catch {
      // Fallback to local cache if offline
    }
    const local = getLocalData(STORAGE_KEY_DECISIONS, []);
    return {
      success: false,
      source: 'local',
      data: local,
      total: local.length,
      error: 'Backend is offline. Showing locally cached decisions.'
    };
  },

  // Record outcome via POST /outcomes
  async recordOutcome(decisionId, actualCost, actualDeliveryDays, notes = '') {
    const decId = Number(decisionId);
    const cost = Number(actualCost);
    const days = Number(actualDeliveryDays);

    if (!Number.isInteger(decId) || decId <= 0) {
      return { success: false, error: 'A valid Decision ID is required.' };
    }
    if (isNaN(cost) || !isFinite(cost) || cost < 0) {
      return { success: false, error: 'Actual cost must be a non-negative number.' };
    }
    if (isNaN(days) || !Number.isInteger(days) || days < 0) {
      return { success: false, error: 'Actual delivery days must be a non-negative integer.' };
    }

    const payload = {
      decision_id: decId,
      actual_cost: cost,
      actual_delivery_days: days,
      notes: typeof notes === 'string' ? notes : ''
    };

    try {
      const res = await apiFetch('/outcomes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload),
        timeoutMs: 4000
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        const serverOutcome = data.outcome || data;
        const currentOutcomes = getLocalData(STORAGE_KEY_OUTCOMES, []);
        const filtered = currentOutcomes.filter(
          (o) => o.outcome_id !== serverOutcome.outcome_id && o.decision_id !== decId
        );
        setLocalData(STORAGE_KEY_OUTCOMES, [serverOutcome, ...filtered]);

        return {
          success: true,
          source: 'backend',
          outcome: serverOutcome,
          message: data.message || 'Shipment outcome recorded successfully'
        };
      } else if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        let errorMsg = errJson.detail || `Server returned error (${res.status})`;
        if (typeof errorMsg !== 'string') {
          errorMsg = JSON.stringify(errorMsg);
        }
        return {
          success: false,
          source: 'backend',
          error: errorMsg
        };
      }
    } catch {
      // Backend offline or unreachable
      return {
        success: false,
        source: 'offline',
        error: 'Unable to reach the outcomes API. Please verify FastAPI backend is running.'
      };
    }

    return {
      success: false,
      source: 'unknown',
      error: 'Unexpected response from outcomes API.'
    };
  },

  // Get outcomes via GET /outcomes
  async getOutcomes() {
    try {
      const res = await apiFetch('/outcomes', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 3500
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        const list = Array.isArray(data.outcomes) ? data.outcomes : [];
        setLocalData(STORAGE_KEY_OUTCOMES, list);
        return {
          success: true,
          source: 'backend',
          data: list,
          total: data.total ?? list.length,
          error: null
        };
      } else if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          success: false,
          source: 'backend_error',
          data: [],
          total: 0,
          error: errJson.detail || `Failed to fetch outcomes (${res.status})`
        };
      }
    } catch {
      // Fallback to local cache if offline
    }
    const local = getLocalData(STORAGE_KEY_OUTCOMES, []);
    return {
      success: false,
      source: 'local',
      data: local,
      total: local.length,
      error: 'Backend is offline. Showing locally cached outcomes.'
    };
  },

  // Get aggregated outcome evaluation metrics via GET /outcomes/evaluation
  async getEvaluationSummary() {
    try {
      const res = await apiFetch('/outcomes/evaluation', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        return {
          success: true,
          source: 'backend',
          data,
          error: null
        };
      } else if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          success: false,
          source: 'backend_error',
          data: null,
          error: errJson.detail || `Failed to fetch evaluation summary (${res.status})`
        };
      }
    } catch (err) {
      // Backend offline or unreachable
      return {
        success: false,
        source: 'offline',
        data: null,
        error: err.message || 'Unable to reach the outcome evaluation API.'
      };
    }

    return {
      success: false,
      source: 'unknown',
      data: null,
      error: 'Unexpected response from outcome evaluation API.'
    };
  },

  // Day 2: Get Decision ROI Analytics via GET /analytics/decision-roi
  async getDecisionROIAnalytics() {
    try {
      const res = await apiFetch('/analytics/decision-roi', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4500
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        return {
          success: true,
          source: 'backend',
          data,
          error: null
        };
      } else if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          success: false,
          source: 'backend_error',
          data: null,
          error: errJson.detail || `Failed to fetch Decision ROI analytics (${res.status})`
        };
      }
    } catch (err) {
      return {
        success: false,
        source: 'offline',
        data: null,
        error: err.message || 'Unable to reach the Decision ROI analytics API.'
      };
    }

    return {
      success: false,
      source: 'unknown',
      data: null,
      error: 'Unexpected response from Decision ROI analytics API.'
    };
  },

  // Day 2: Get Cost Comparison Analytics via GET /analytics/cost-comparison
  async getCostComparisonAnalytics() {
    try {
      const res = await apiFetch('/analytics/cost-comparison', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch cost comparison analytics.' };
  },

  // Day 2: Get Delivery Performance Analytics via GET /analytics/delivery-performance
  async getDeliveryPerformanceAnalytics() {
    try {
      const res = await apiFetch('/analytics/delivery-performance', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch delivery performance analytics.' };
  },

  // Day 2: Get Decision Performance Analytics via GET /analytics/decision-performance
  async getDecisionPerformanceAnalytics() {
    try {
      const res = await apiFetch('/analytics/decision-performance', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch decision performance analytics.' };
  },

  // Day 3: Get Advanced Dashboard Analytics via GET /analytics/advanced-dashboard
  async getAdvancedDashboardAnalytics() {
    try {
      const res = await apiFetch('/analytics/advanced-dashboard', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4500
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch advanced dashboard analytics.' };
  },

  // Day 3: Get Shipment Performance Analytics via GET /analytics/shipment-performance
  async getShipmentPerformanceAnalytics() {
    try {
      const res = await apiFetch('/analytics/shipment-performance', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch shipment performance analytics.' };
  },

  // Day 3: Get Supplier Performance Analytics via GET /analytics/supplier-performance
  async getSupplierPerformanceAnalytics() {
    try {
      const res = await apiFetch('/analytics/supplier-performance', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch supplier performance analytics.' };
  },

  // Day 3: Get Shipping Cost Trends Analytics via GET /analytics/shipping-cost-trends
  async getShippingCostTrendsAnalytics() {
    try {
      const res = await apiFetch('/analytics/shipping-cost-trends', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch shipping cost trends.' };
  },

  // Day 3: Get Shipping Method Comparison Analytics via GET /analytics/shipping-method-comparison
  async getShippingMethodComparisonAnalytics() {
    try {
      const res = await apiFetch('/analytics/shipping-method-comparison', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 4000
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return { success: true, source: 'backend', data, error: null };
      }
    } catch (err) {
      return { success: false, source: 'offline', data: null, error: err.message };
    }
    return { success: false, source: 'unknown', data: null, error: 'Failed to fetch shipping method comparison.' };
  }
};
