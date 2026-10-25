// SupplyPrescript Mock Dataset
// Structured to mirror DataCo Supply Chain Dataset fields and FastAPI backend schema

export const initialShipments = [
  {
    shipment_id: 101,
    order_id: "ORD-77202",
    product: "Microchips (Automotive Grade)",
    category: "Semiconductors",
    supplier: "Pacific Micro Devices",
    origin: "Singapore (SIN)",
    destination: "Detroit, USA (DTW)",
    shipping_mode: "Standard Class",
    expected_delivery_days: 14,
    days_in_transit: 15,
    shipping_cost: 5000,
    order_value: 64200,
    customer_segment: "Corporate OEM",
    delay_risk: "High",
    delay_probability: 92,
    status: "Late Delivery Risk",
    prescriptive_options: [
      {
        id: "air_freight",
        name: "Expedited Air Freight",
        provider: "Apex Priority Air Cargo",
        description: "Reroute batch to express air corridor to bypass seaport bottlenecks.",
        estimated_cost: 3200,
        transit_reduction_days: 5,
        new_delivery_days: 10,
        risk_reduction: "Reduces delay risk from 92% to 8%",
        recommendation_tag: "Fastest Recovery",
        recommended: false
      },
      {
        id: "secondary_supplier",
        name: "Secondary Regional Supplier",
        provider: "Midwest Component Hub",
        description: "Source 500 units from Illinois contingency stock while standard shipment continues.",
        estimated_cost: 1750,
        transit_reduction_days: 3,
        new_delivery_days: 12,
        risk_reduction: "Reduces delay risk from 92% to 18%",
        recommendation_tag: "Optimal Balance",
        recommended: true
      },
      {
        id: "delay_launch",
        name: "Adjust Milestone / Client SLA",
        provider: "Customer Operations Team",
        description: "Formally extend client delivery window by 3 business days with no transit surcharge.",
        estimated_cost: 450,
        transit_reduction_days: 0,
        new_delivery_days: 16,
        risk_reduction: "Eliminates SLA breach penalty, extends client delivery milestone",
        recommendation_tag: "Lowest Cost",
        recommended: false
      }
    ]
  },
  {
    shipment_id: 102,
    order_id: "ORD-75939",
    product: "Laptop Display Assemblies",
    category: "Electronics",
    supplier: "Shenzhen Precision Optics",
    origin: "Shenzhen, CN (SZX)",
    destination: "Austin, USA (AUS)",
    shipping_mode: "Second Class",
    expected_delivery_days: 7,
    days_in_transit: 6,
    shipping_cost: 2000,
    order_value: 28500,
    customer_segment: "Consumer Tech",
    delay_risk: "Medium",
    delay_probability: 68,
    status: "Approaching Deadline",
    prescriptive_options: [
      {
        id: "air_freight",
        name: "Expedited Air Freight",
        provider: "Cathay Air Priority",
        description: "Upgrade remaining leg from intermodal rail to direct air freight.",
        estimated_cost: 1400,
        transit_reduction_days: 2,
        new_delivery_days: 5,
        risk_reduction: "Reduces delay risk to 5%",
        recommendation_tag: "Fastest Recovery",
        recommended: false
      },
      {
        id: "secondary_supplier",
        name: "Secondary Regional Supplier",
        provider: "Lone Star Electronics Depot",
        description: "Draw reserve inventory from Texas distribution center.",
        estimated_cost: 850,
        transit_reduction_days: 1,
        new_delivery_days: 6,
        risk_reduction: "Reduces delay risk to 20%",
        recommendation_tag: "Optimal Balance",
        recommended: true
      },
      {
        id: "delay_launch",
        name: "Adjust Assembly Schedule",
        provider: "Internal Production Control",
        description: "Buffer final laptop assembly schedule by 48 hours.",
        estimated_cost: 200,
        transit_reduction_days: 0,
        new_delivery_days: 8,
        risk_reduction: "Absorbs internal production shift",
        recommendation_tag: "Lowest Cost",
        recommended: false
      }
    ]
  },
  {
    shipment_id: 103,
    order_id: "ORD-81044",
    product: "Lithium-Ion Battery Packs",
    category: "Energy & Storage",
    supplier: "Seoul Energy Solutions",
    origin: "Busan, KR (PUS)",
    destination: "Rotterdam, NL (RTM)",
    shipping_mode: "Standard Class",
    expected_delivery_days: 21,
    days_in_transit: 8,
    shipping_cost: 9200,
    order_value: 145000,
    customer_segment: "Renewable Systems",
    delay_risk: "Low",
    delay_probability: 14,
    status: "On Schedule",
    prescriptive_options: [
      {
        id: "air_freight",
        name: "Expedited Air Freight",
        provider: "Lufthansa Cargo Charter",
        description: "Dangerous goods compliant air charter flight.",
        estimated_cost: 6500,
        transit_reduction_days: 8,
        new_delivery_days: 13,
        risk_reduction: "Reduces delay risk to 2%",
        recommendation_tag: "High Surcharge",
        recommended: false
      },
      {
        id: "secondary_supplier",
        name: "Secondary Regional Supplier",
        provider: "EuroCell Distribution",
        description: "Secondary dispatch from Frankfurt warehouse.",
        estimated_cost: 3800,
        transit_reduction_days: 4,
        new_delivery_days: 17,
        risk_reduction: "Reduces delay risk to 5%",
        recommendation_tag: "Optimal Balance",
        recommended: false
      },
      {
        id: "delay_launch",
        name: "Maintain Current Route",
        provider: "Ocean Carrier Evergreen",
        description: "Continue maritime transit; no action necessary at this risk level.",
        estimated_cost: 0,
        transit_reduction_days: 0,
        new_delivery_days: 21,
        risk_reduction: "Maintains standard budget",
        recommendation_tag: "Recommended Default",
        recommended: true
      }
    ]
  },
  {
    shipment_id: 104,
    order_id: "ORD-83219",
    product: "Precision Hydraulic Valves",
    category: "Industrial Equipment",
    supplier: "Bavaria Mechatronics",
    origin: "Munich, DE (MUC)",
    destination: "Chicago, USA (ORD)",
    shipping_mode: "First Class",
    expected_delivery_days: 6,
    days_in_transit: 6,
    shipping_cost: 3800,
    order_value: 52000,
    customer_segment: "Heavy Machinery",
    delay_risk: "High",
    delay_probability: 88,
    status: "Late Delivery Risk",
    prescriptive_options: [
      {
        id: "air_freight",
        name: "Expedited Air Freight",
        provider: "DHL Express Jet Cargo",
        description: "Next-flight-out transatlantic courier service.",
        estimated_cost: 2100,
        transit_reduction_days: 2,
        new_delivery_days: 5,
        risk_reduction: "Reduces delay risk to 6%",
        recommendation_tag: "Fastest Recovery",
        recommended: true
      },
      {
        id: "secondary_supplier",
        name: "Secondary Regional Supplier",
        provider: "Great Lakes Fluid Power",
        description: "Source compatible valves from Cleveland distributor.",
        estimated_cost: 1900,
        transit_reduction_days: 1,
        new_delivery_days: 6,
        risk_reduction: "Reduces delay risk to 25%",
        recommendation_tag: "Alternative Source",
        recommended: false
      },
      {
        id: "delay_launch",
        name: "Reschedule Machine Commissioning",
        provider: "Field Service Engineering",
        description: "Notify site team to reallocate technicians for 48 hours.",
        estimated_cost: 350,
        transit_reduction_days: 0,
        new_delivery_days: 8,
        risk_reduction: "Avoids rush logistics fees",
        recommendation_tag: "Lowest Cost",
        recommended: false
      }
    ]
  },
  {
    shipment_id: 105,
    order_id: "ORD-89410",
    product: "Medical Diagnostic Biosensors",
    category: "Healthcare",
    supplier: "Kyoto Bio-Instruments",
    origin: "Osaka, JP (KIX)",
    destination: "Boston, USA (BOS)",
    shipping_mode: "First Class",
    expected_delivery_days: 8,
    days_in_transit: 5,
    shipping_cost: 4100,
    order_value: 89000,
    customer_segment: "Clinical Laboratories",
    delay_risk: "Medium",
    delay_probability: 58,
    status: "Approaching Deadline",
    prescriptive_options: [
      {
        id: "air_freight",
        name: "Expedited Air Freight",
        provider: "FedEx Priority Cold-Chain",
        description: "Priority cold-chain flight bypass at customs transfer terminal.",
        estimated_cost: 1650,
        transit_reduction_days: 2,
        new_delivery_days: 6,
        risk_reduction: "Reduces delay risk to 8%",
        recommendation_tag: "Preserves Cold Chain",
        recommended: true
      },
      {
        id: "secondary_supplier",
        name: "Secondary Regional Supplier",
        provider: "New England BioHub",
        description: "Borrow inventory from Cambridge affiliate institution.",
        estimated_cost: 1200,
        transit_reduction_days: 1,
        new_delivery_days: 7,
        risk_reduction: "Reduces delay risk to 22%",
        recommendation_tag: "Local Buffer",
        recommended: false
      },
      {
        id: "delay_launch",
        name: "Adjust Testing Batch Date",
        provider: "Lab Protocol Operations",
        description: "Re-sequence test cohort schedule to next Monday.",
        estimated_cost: 150,
        transit_reduction_days: 0,
        new_delivery_days: 9,
        risk_reduction: "Prevents rush freight spending",
        recommendation_tag: "Lowest Cost",
        recommended: false
      }
    ]
  }
];

export const initialDecisions = [
  {
    decision_id: 1,
    shipment_id: 101,
    product: "Microchips (Automotive Grade)",
    selected_option: "secondary_supplier",
    option_title: "Secondary Regional Supplier",
    estimated_cost: 1750,
    recorded_at: "2026-10-25T14:30:00Z",
    status: "In Progress",
    notes: "Approved by Supply Chain Lead to protect Detroit assembly line SLA."
  },
  {
    decision_id: 2,
    shipment_id: 104,
    product: "Precision Hydraulic Valves",
    selected_option: "air_freight",
    option_title: "Expedited Air Freight",
    estimated_cost: 2100,
    recorded_at: "2026-10-25T16:15:00Z",
    status: "Dispatched",
    notes: "Urgent ticket resolved; air cargo waybill issued."
  }
];

export const initialOutcomes = [
  {
    outcome_id: 1,
    decision_id: 1,
    actual_cost: 1680,
    actual_delivery_days: 11,
    notes: "Parts arrived in 11 days. Saved $70 vs estimated cost. Factory downtime prevented."
  }
];
