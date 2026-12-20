export type RecordLogDefinition = {
  slug: string;
  title: string;
  description: string;
  owner: string;
  compliance: number;
  completed: number;
  missed: number;
  color: string;
};

export const recordLogDefinitions: RecordLogDefinition[] = [
  {
    slug: "department-checks",
    title: "Department daily checks",
    description: "Crash carts, defibrillators, suction, emergency lights, and oxygen outlets.",
    owner: "Departments",
    compliance: 96,
    completed: 84,
    missed: 3,
    color: "bg-sky-500",
  },
  {
    slug: "pm-history",
    title: "PM execution history",
    description: "Preventive maintenance checklists, findings, parts, and time spent.",
    owner: "Biomedical",
    compliance: 94,
    completed: 62,
    missed: 4,
    color: "bg-emerald-500",
  },
  {
    slug: "calibration",
    title: "Calibration records",
    description: "Tolerance, reference equipment, certificates, due dates, and outcomes.",
    owner: "Biomedical",
    compliance: 91,
    completed: 38,
    missed: 2,
    color: "bg-violet-500",
  },
  {
    slug: "electrical-safety",
    title: "Electrical safety tests",
    description: "Measured values, test types, attachments, and tester history.",
    owner: "Biomedical",
    compliance: 98,
    completed: 47,
    missed: 1,
    color: "bg-amber-500",
  },
  {
    slug: "post-repair",
    title: "Post-repair verification",
    description: "Return-to-service verification linked to work orders.",
    owner: "Technicians",
    compliance: 93,
    completed: 29,
    missed: 2,
    color: "bg-rose-500",
  },
  {
    slug: "cylinder-ledger",
    title: "Cylinder movement ledger",
    description: "Issue, return, refill, send, receive, and stock snapshots.",
    owner: "Stores",
    compliance: 97,
    completed: 112,
    missed: 0,
    color: "bg-cyan-500",
  },
  {
    slug: "ambulance-consumables",
    title: "Ambulance consumables & expiry",
    description: "Expected quantities, expiry dates, and fleet alerts.",
    owner: "Ambulance",
    compliance: 90,
    completed: 22,
    missed: 3,
    color: "bg-orange-500",
  },
  {
    slug: "stock-ledger",
    title: "Stock transactions & counts",
    description: "Receive, issue, return, adjust, dispose, and variance sessions.",
    owner: "Stores",
    compliance: 95,
    completed: 75,
    missed: 1,
    color: "bg-lime-500",
  },
  {
    slug: "asset-movements",
    title: "Asset movement log",
    description: "Hospital-wide transfers with reason and approver.",
    owner: "Biomedical",
    compliance: 99,
    completed: 31,
    missed: 0,
    color: "bg-indigo-500",
  },
  {
    slug: "vendor-visits",
    title: "Contract vendor visits",
    description: "Vendor engineers, serviced assets, reports, and outcomes.",
    owner: "Contracts",
    compliance: 88,
    completed: 16,
    missed: 2,
    color: "bg-fuchsia-500",
  },
  {
    slug: "equipment-loans",
    title: "Equipment loan log",
    description: "Borrower, dates, hand-over and return conditions.",
    owner: "Biomedical",
    compliance: 92,
    completed: 18,
    missed: 1,
    color: "bg-teal-500",
  },
];

export function getRecordLog(slug: string) {
  return recordLogDefinitions.find((definition) => definition.slug === slug);
}

export function getRecordRows(slug: string) {
  const definition = getRecordLog(slug);
  if (!definition) return [];
  return Array.from({ length: Math.min(8, Math.max(4, definition.completed % 9)) }, (_, index) => ({
    id: `${slug}-${index}`,
    date: `2026-10-${String(15 - index).padStart(2, "0")}`,
    subject: index % 2 ? "Biomedical Engineering" : definition.owner,
    performer: ["Ahmed Hassan", "Abdulrahman Saad", "Nour Adel"][index % 3],
    result: index === 3 ? "Ready with notes" : index === 6 ? "Failed" : "Passed",
    status: index === 6 ? "Late" : "Completed",
    detail:
      index === 3 ? "Follow-up documented in linked work order." : "Permanent record retained.",
  }));
}
