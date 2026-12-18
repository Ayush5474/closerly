"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Download, FileUp } from "lucide-react";
import Papa from "papaparse";
import { useState } from "react";
import { toast } from "sonner";

import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { leadsKey, usePeople } from "@/features/leads/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

/** Our fields, and header names we recognise automatically. */
const FIELDS = [
  {
    key: "name",
    label: "Contact name",
    required: true,
    guess: ["name", "contact name", "contact", "full name", "lead name"],
  },
  {
    key: "company",
    label: "Company",
    guess: ["company", "company name", "organisation", "organization", "firm", "business"],
  },
  {
    key: "phone",
    label: "Phone",
    guess: ["phone", "mobile", "mobile number", "phone number", "contact number", "whatsapp"],
  },
  { key: "email", label: "Email", guess: ["email", "email id", "email address", "e-mail", "mail"] },
  { key: "city", label: "City", guess: ["city", "town", "location"] },
  { key: "state", label: "State", guess: ["state", "region"] },
  { key: "source", label: "Source", guess: ["source", "lead source", "channel"] },
  { key: "industry", label: "Industry", guess: ["industry", "sector", "segment"] },
  { key: "tags", label: "Tags", guess: ["tags", "tag", "labels"] },
  {
    key: "estimated_value",
    label: "Estimated value",
    guess: ["estimated value", "value", "amount", "deal value", "budget"],
  },
  { key: "notes", label: "Notes", guess: ["notes", "note", "remarks", "comments", "requirement"] },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];
type Mapping = Record<FieldKey, string>;
type Issue = { row: number; reason: string };
type Result = { inserted: number; skipped: Issue[]; warnings: Issue[] };

const MAX_ROWS = 2000;
const CHUNK = 500;
const SAMPLE =
  "Name,Company,Phone,Email,City,State,Source,Industry,Tags,Estimated value,Notes\n" +
  "Rahul Sharma,Sharma Steels,+91 98200 00001,rahul@example.com,Pune,Maharashtra,Website,Manufacturing,hot,150000,Wants a quote\n";

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function guessMapping(headers: string[]): Mapping {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[_\-.]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const m = {} as Mapping;
  for (const f of FIELDS) {
    m[f.key] = headers.find((h) => (f.guess as readonly string[]).includes(norm(h))) ?? "";
  }
  return m;
}

export function ImportSheet({
  orgId,
  role,
  open,
  onOpenChange,
}: {
  orgId: string;
  role: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        {open && <ImportFlow orgId={orgId} role={role} onClose={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function ImportFlow({ orgId, role, onClose }: { orgId: string; role: Role; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { assignable } = usePeople(orgId, role);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [data, setData] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [status, setStatus] = useState<"prospect" | "new">("prospect");
  const [owner, setOwner] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const onFile = (file: File) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim(),
      complete: (res) => {
        const hs = (res.meta.fields ?? []).filter(Boolean);
        if (hs.length === 0 || res.data.length === 0) {
          toast.error("This file has no rows. The first row must be the column names.");
          return;
        }
        if (res.data.length > MAX_ROWS) {
          toast.error(
            `This file has ${res.data.length} rows. Please split it into files of ${MAX_ROWS} rows or fewer.`,
          );
          return;
        }
        setFileName(file.name);
        setHeaders(hs);
        setData(res.data);
        setMapping(guessMapping(hs));
        setResult(null);
      },
      error: (err) => toast.error(`Couldn't read the file: ${err.message}`),
    });
  };

  const mapped = (row: Record<string, string>) =>
    Object.fromEntries(
      FIELDS.map((f) => [f.key, mapping?.[f.key] ? (row[mapping[f.key]] ?? "").trim() : ""]),
    );

  const runImport = async () => {
    if (!mapping?.name) return toast.error("Choose which column has the contact name.");
    if (!mapping.phone && !mapping.email) return toast.error("Choose a phone or an email column.");
    setBusy(true);
    const total: Result = { inserted: 0, skipped: [], warnings: [] };
    try {
      for (let start = 0; start < data.length; start += CHUNK) {
        const rows = data.slice(start, start + CHUNK).map(mapped);
        const { data: r, error } = await getSupabase().rpc("import_leads", {
          p_org: orgId,
          p_rows: rows,
          p_status: status,
          p_owner: (owner || null) as string,
        });
        if (error) throw error;
        const res = r as unknown as Result;
        // Row numbers as in the spreadsheet: +1 for the header line, + rows in earlier chunks.
        const shift = (i: Issue) => ({ row: i.row + start + 1, reason: i.reason });
        total.inserted += res.inserted;
        total.skipped.push(...res.skipped.map(shift));
        total.warnings.push(...res.warnings.map(shift));
      }
      setResult(total);
      queryClient.invalidateQueries({ queryKey: leadsKey(orgId) });
      toast.success(`${total.inserted} imported.`);
    } catch (e) {
      toast.error(errorMessage(e));
      if (total.inserted > 0) setResult(total);
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = () => {
    if (!result) return;
    const lines = [
      ...result.skipped.map((i) => ({ type: "Skipped", ...i })),
      ...result.warnings.map((i) => ({ type: "Warning", ...i })),
    ]
      .sort((a, b) => a.row - b.row)
      .map((i) => {
        const src = data[i.row - 2] ? mapped(data[i.row - 2]) : {};
        return {
          Row: i.row,
          Result: i.type,
          Reason: i.reason,
          Name: src.name ?? "",
          Phone: src.phone ?? "",
          Email: src.email ?? "",
        };
      });
    download("closerly-import-report.csv", Papa.unparse(lines));
  };

  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader>
        <SheetTitle>Import leads from CSV</SheetTitle>
        <SheetDescription>
          Excel: File → Save As → CSV. Up to {MAX_ROWS.toLocaleString()} rows. Rows with a phone or
          email that already exists are skipped.
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-5 px-4">
        {result ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md border p-3">
                <div className="text-2xl font-semibold text-emerald-700">{result.inserted}</div>
                <div className="text-xs text-muted-foreground">Imported</div>
              </div>
              <div className="rounded-md border p-3">
                <div className="text-2xl font-semibold text-red-700">{result.skipped.length}</div>
                <div className="text-xs text-muted-foreground">Skipped</div>
              </div>
              <div className="rounded-md border p-3">
                <div className="text-2xl font-semibold text-amber-700">
                  {result.warnings.length}
                </div>
                <div className="text-xs text-muted-foreground">Warnings</div>
              </div>
            </div>
            {result.skipped.length + result.warnings.length > 0 && (
              <>
                <ul className="max-h-60 space-y-1 overflow-y-auto rounded-md border p-2 text-sm">
                  {[...result.skipped, ...result.warnings]
                    .sort((a, b) => a.row - b.row)
                    .slice(0, 100)
                    .map((i, n) => (
                      <li key={n}>
                        <span className="text-muted-foreground">Row {i.row}:</span> {i.reason}
                      </li>
                    ))}
                </ul>
                <Button variant="outline" onClick={downloadReport}>
                  <Download className="size-4" /> Download error report
                </Button>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-md border-2 border-dashed p-6 text-center text-sm hover:bg-muted/40">
                <FileUp className="size-6 text-muted-foreground" />
                <span className="font-medium">{fileName || "Choose a CSV file"}</span>
                <span className="text-muted-foreground">
                  {fileName ? `${data.length} rows found` : "First row = column names"}
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
                />
              </label>
              <button
                type="button"
                className="text-sm text-primary underline underline-offset-4"
                onClick={() => download("closerly-sample.csv", SAMPLE)}
              >
                Download a sample file
              </button>
            </div>

            {mapping && (
              <>
                <div className="space-y-2">
                  <h3 className="text-sm font-medium">1. Match your columns</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {FIELDS.map((f) => (
                      <Field
                        key={f.key}
                        id={`map-${f.key}`}
                        label={`${f.label}${"required" in f ? " *" : ""}`}
                      >
                        <select
                          id={`map-${f.key}`}
                          className={selectClass}
                          value={mapping[f.key]}
                          onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                        >
                          <option value="">— Don&apos;t import —</option>
                          {headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </Field>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-medium">2. Options</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field id="imp-status" label="Import as">
                      <select
                        id="imp-status"
                        className={selectClass}
                        value={status}
                        onChange={(e) => setStatus(e.target.value as "prospect" | "new")}
                      >
                        <option value="prospect">Prospects</option>
                        <option value="new">Leads (new)</option>
                      </select>
                    </Field>
                    <Field id="imp-owner" label="Assign to">
                      <select
                        id="imp-owner"
                        className={selectClass}
                        value={owner}
                        onChange={(e) => setOwner(e.target.value)}
                      >
                        <option value="">Automatic (round-robin)</option>
                        {assignable.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.full_name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-medium">
                    3. Preview (first 5 of {data.length} rows)
                  </h3>
                  <div className="overflow-x-auto rounded-md border">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50 text-left">
                        <tr>
                          {FIELDS.filter((f) => mapping[f.key]).map((f) => (
                            <th key={f.key} className="p-2 whitespace-nowrap">
                              {f.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {data.slice(0, 5).map((row, i) => {
                          const m = mapped(row);
                          return (
                            <tr key={i}>
                              {FIELDS.filter((f) => mapping[f.key]).map((f) => (
                                <td key={f.key} className="max-w-40 truncate p-2">
                                  {m[f.key] || <span className="text-muted-foreground">—</span>}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>

      <SheetFooter>
        {result ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <Button onClick={runImport} disabled={!mapping || busy}>
            {busy ? "Importing…" : `Import ${data.length || ""} rows`}
          </Button>
        )}
      </SheetFooter>
    </div>
  );
}
