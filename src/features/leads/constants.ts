export const leadStatuses = [
  { value: "prospect", label: "Prospect", className: "bg-slate-100 text-slate-800" },
  { value: "new", label: "New", className: "bg-blue-100 text-blue-800" },
  { value: "contacted", label: "Contacted", className: "bg-amber-100 text-amber-800" },
  { value: "qualified", label: "Qualified", className: "bg-emerald-100 text-emerald-800" },
  { value: "not_interested", label: "Not interested", className: "bg-red-100 text-red-800" },
  { value: "converted", label: "Converted", className: "bg-violet-100 text-violet-800" },
] as const;

export type LeadStatus = (typeof leadStatuses)[number]["value"];

export const statusInfo = (s: string) => leadStatuses.find((x) => x.value === s) ?? leadStatuses[1];

export const PAGE_SIZE = 25;
