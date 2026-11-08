/**
 * SupplyPrescript CSV Export Utility
 * Safely generates and triggers RFC 4180-compliant CSV downloads for shipment records.
 * Features:
 * - Proper escaping for commas, quotation marks, line breaks, and null values.
 * - Dynamic inclusion of optional financial fields (cost, sales, profit) only if present.
 * - Meaningful timestamped filenames containing the export date.
 * - UTF-8 Byte Order Mark (BOM) inclusion for flawless Excel and spreadsheet rendering.
 */

/**
 * Escapes a single CSV cell value according to RFC 4180 standards.
 * Handles null, undefined, quotation marks, commas, and newlines.
 *
 * @param {any} val - Raw cell value
 * @returns {string} Safe CSV cell string
 */
export function escapeCSVValue(val) {
  if (val === null || val === undefined) {
    return '';
  }
  const str = String(val);
  // If value contains double quotes, commas, newlines, or carriage returns,
  // escape double quotes by doubling them (" -> "") and wrap in quotes.
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a formatted CSV string from an array of shipment records.
 * Respects active sort order and filtered subset.
 * Only includes cost, sales, or profit if those fields exist in the dataset.
 *
 * @param {Array<Object>} records - Array of shipment objects
 * @returns {string} RFC 4180 compliant CSV string
 */
export function buildShipmentsCSV(records) {
  if (!Array.isArray(records) || records.length === 0) {
    return '';
  }

  // 1. Detect if optional cost, sales, or profit fields exist in any of the records
  const hasCost = records.some(
    (s) => (s && s.shipping_cost != null && s.shipping_cost !== '') || (s && s.cost != null && s.cost !== '')
  );
  const hasSales = records.some(
    (s) => (s && s.sales != null && s.sales !== '') || (s && s.order_value != null && s.order_value !== '')
  );
  const hasProfit = records.some(
    (s) => s && s.profit != null && s.profit !== ''
  );

  // 2. Define baseline columns requested by specifications
  const columns = [
    { header: 'Shipment ID', getValue: (s) => s.shipment_id ?? '' },
    { header: 'Order ID', getValue: (s) => s.order_id ?? '' },
    { header: 'Product Name', getValue: (s) => s.product ?? '' },
    { header: 'Shipping Mode', getValue: (s) => s.shipping_mode ?? '' },
    { header: 'Delivery Status', getValue: (s) => s.status ?? '' },
    {
      header: 'Scheduled Shipping Days',
      getValue: (s) => s.scheduled_shipping_days ?? s.expected_delivery_days ?? ''
    },
    {
      header: 'Actual Shipping Days',
      getValue: (s) => s.actual_shipping_days ?? s.days_in_transit ?? ''
    },
    { header: 'Late Delivery Risk', getValue: (s) => s.delay_risk ?? '' },
    {
      header: 'Delay Probability (%)',
      getValue: (s) => (s.delay_probability != null && !isNaN(s.delay_probability) ? `${s.delay_probability}%` : '')
    },
    { header: 'Origin', getValue: (s) => s.origin ?? '' },
    { header: 'Destination', getValue: (s) => s.destination ?? '' },
    { header: 'Supplier', getValue: (s) => s.supplier ?? '' }
  ];

  // 3. Dynamically append financial columns only if present in the data
  if (hasCost) {
    columns.push({
      header: 'Shipping Cost ($)',
      getValue: (s) => {
        const val = s.shipping_cost ?? s.cost;
        return val != null && val !== '' ? val : '';
      }
    });
  }

  if (hasSales) {
    columns.push({
      header: 'Sales / Order Value ($)',
      getValue: (s) => {
        const val = s.sales ?? s.order_value;
        return val != null && val !== '' ? val : '';
      }
    });
  }

  if (hasProfit) {
    columns.push({
      header: 'Order Profit ($)',
      getValue: (s) => (s.profit != null && s.profit !== '' ? s.profit : '')
    });
  }

  // 4. Generate header line
  const headerLine = columns.map((col) => escapeCSVValue(col.header)).join(',');

  // 5. Generate record lines
  const dataLines = records.map((record) => {
    return columns.map((col) => escapeCSVValue(col.getValue(record))).join(',');
  });

  return [headerLine, ...dataLines].join('\r\n');
}

/**
 * Generates a meaningful filename containing the current export date.
 * Example: SupplyPrescript_Shipments_2026-11-08.csv
 *
 * @param {string} prefix - Custom prefix
 * @param {Date} [date] - Target date
 * @returns {string} Filename with date
 */
export function generateExportFilename(prefix = 'SupplyPrescript_Shipments', date = new Date()) {
  const d = date instanceof Date && !isNaN(date) ? date : new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${prefix}_${year}-${month}-${day}.csv`;
}

/**
 * Triggers a browser download of a CSV string with UTF-8 BOM encoding.
 *
 * @param {string} csvContent - The CSV string content
 * @param {string} filename - Desired filename
 * @returns {boolean} True if download was triggered
 */
export function triggerCSVDownload(csvContent, filename) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  try {
    // Prepend UTF-8 Byte Order Mark (\uFEFF) to guarantee correct character encoding in Excel
    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    link.style.display = 'none';

    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 150);

    return true;
  } catch (err) {
    console.error('Error triggering CSV download:', err);
    return false;
  }
}

