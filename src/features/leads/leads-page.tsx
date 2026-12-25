"use client";

import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Plus,
  Search,
  Upload,
  UserSquare2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AssignSheet } from "@/features/leads/assign-sheet";
import { leadStatuses, PAGE_SIZE } from "@/features/leads/constants";
import { ImportSheet } from "@/features/leads/import-sheet";
import { LeadFormSheet } from "@/features/leads/lead-form-sheet";
import { useLeads, usePeople, type LeadFilters } from "@/features/leads/queries";
import { StatusBadge } from "@/features/leads/status-badge";
import { nameMap, useMaster } from "@/features/masters/queries";
import { useCurrentOrg } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const emptyFilters = { status: "", owner: "", source: "", city: "", from: "", to: "" };

export function LeadsPage() {
  const tab: LeadFilters["tab"] = useSearchParams().get("tab") === "leads" ? "leads" : "prospects";
  // A new tab starts fresh: page 1, no selection.
  return <LeadsList key={tab} tab={tab} />;
}

function LeadsList({ tab }: { tab: LeadFilters["tab"] }) {
  const { org, role, canWrite } = useCurrentOrg();
  const router = useRouter();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [assigning, setAssigning] = useState(false);

  // Wait until typing pauses before searching. A new search goes back to page 1.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch((prev) => {
        if (prev !== searchInput) {
          setPage(1);
          setSelected([]);
        }
        return searchInput;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const leads = useLeads(org.id, { tab, search, page, ...filters });
  const people = usePeople(org.id, role);
  const sources = useMaster(org.id, "lead_sources");
  const sourceNames = useMemo(() => nameMap(sources.data), [sources.data]);
  const canAssign = role !== "executive" && canWrite;
  const rows = leads.data?.rows ?? [];
  const total = leads.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const allOnPageSelected = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  const changeFilters = (next: typeof emptyFilters) => {
    setFilters(next);
    setPage(1);
    setSelected([]);
  };
  const setFilter = (key: keyof typeof emptyFilters, value: string) =>
    changeFilters({ ...filters, [key]: value });
  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
        <div className="flex gap-2">
          {role !== "executive" && (
            <Button
              variant="outline"
              aria-label="Import CSV"
              onClick={() => setImporting(true)}
              disabled={!canWrite}
            >
              <Upload className="size-4" /> <span className="hidden sm:inline">Import CSV</span>
            </Button>
          )}
          <Button onClick={() => setAdding(true)} disabled={!canWrite}>
            <Plus className="size-4" /> Add {tab === "prospects" ? "prospect" : "lead"}
          </Button>
        </div>
      </div>

      <nav className="flex gap-1 border-b" aria-label="Lead lists">
        {(["prospects", "leads"] as const).map((t) => (
          <Link
            key={t}
            href={`/app/leads?tab=${t}`}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium capitalize",
              tab === t
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground",
            )}
          >
            {t}
          </Link>
        ))}
      </nav>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            aria-label="Search"
            placeholder="Search name, company, phone or email"
            className="pl-8"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <Button
          variant={showFilters || activeFilterCount ? "secondary" : "outline"}
          onClick={() => setShowFilters((v) => !v)}
          aria-label={activeFilterCount ? `Filters (${activeFilterCount} on)` : "Filters"}
          aria-expanded={showFilters}
        >
          <Filter className="size-4" />
          <span className="hidden sm:inline">Filters</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </div>

      {showFilters && (
        <Card>
          <CardContent className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {tab === "leads" && (
              <Field id="f-status" label="Status">
                <select
                  id="f-status"
                  className={selectClass}
                  value={filters.status}
                  onChange={(e) => setFilter("status", e.target.value)}
                >
                  <option value="">Any</option>
                  {leadStatuses
                    .filter((s) => s.value !== "prospect")
                    .map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                </select>
              </Field>
            )}
            {role !== "executive" && (
              <Field id="f-owner" label="Owner">
                <select
                  id="f-owner"
                  className={selectClass}
                  value={filters.owner}
                  onChange={(e) => setFilter("owner", e.target.value)}
                >
                  <option value="">Anyone</option>
                  <option value="none">Unassigned</option>
                  {people.visibleOwners.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field id="f-source" label="Source">
              <select
                id="f-source"
                className={selectClass}
                value={filters.source}
                onChange={(e) => setFilter("source", e.target.value)}
              >
                <option value="">Any</option>
                {(sources.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="f-city" label="City">
              <Input
                id="f-city"
                value={filters.city}
                onChange={(e) => setFilter("city", e.target.value)}
              />
            </Field>
            <Field id="f-from" label="Created from">
              <Input
                id="f-from"
                type="date"
                value={filters.from}
                onChange={(e) => setFilter("from", e.target.value)}
              />
            </Field>
            <Field id="f-to" label="Created to">
              <Input
                id="f-to"
                type="date"
                value={filters.to}
                onChange={(e) => setFilter("to", e.target.value)}
              />
            </Field>
            {activeFilterCount > 0 && (
              <div className="sm:col-span-3 lg:col-span-6">
                <Button variant="ghost" size="sm" onClick={() => changeFilters(emptyFilters)}>
                  <X className="size-4" /> Clear filters
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {canAssign && selected.length > 0 && (
        <div className="sticky top-16 z-20 flex items-center justify-between gap-2 rounded-md border bg-accent px-3 py-2 text-sm text-accent-foreground">
          <span>
            <strong>{selected.length}</strong> selected
          </span>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setAssigning(true)}>
              Assign
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {leads.error ? (
        <p className="text-sm text-destructive">{errorMessage(leads.error)}</p>
      ) : leads.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <UserSquare2 className="size-6" />
            {search || activeFilterCount
              ? "Nothing matches your search or filters."
              : tab === "prospects"
                ? "No prospects yet. Add one, or import a CSV."
                : "No leads yet. Mark a prospect as Interested, or add a lead."}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-md border md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  {canAssign && (
                    <th className="w-10 p-3">
                      <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        className="size-4 accent-primary"
                        checked={allOnPageSelected}
                        onChange={() =>
                          setSelected(
                            allOnPageSelected
                              ? selected.filter((id) => !rows.some((r) => r.id === id))
                              : [...new Set([...selected, ...rows.map((r) => r.id)])],
                          )
                        }
                      />
                    </th>
                  )}
                  <th className="p-3">Name</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">City</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Owner</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Value</th>
                  <th className="p-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((l) => (
                  <tr
                    key={l.id}
                    className="cursor-pointer hover:bg-muted/40"
                    onClick={() => router.push(`/app/lead?id=${l.id}`)}
                  >
                    {canAssign && (
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${l.name}`}
                          className="size-4 accent-primary"
                          checked={selected.includes(l.id)}
                          onChange={() => toggle(l.id)}
                        />
                      </td>
                    )}
                    <td className="p-3">
                      <Link
                        href={`/app/lead?id=${l.id}`}
                        className="font-medium hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {l.name}
                      </Link>
                      {l.company && (
                        <div className="text-xs text-muted-foreground">{l.company}</div>
                      )}
                    </td>
                    <td className="p-3 whitespace-nowrap">{l.phone ?? l.email ?? "—"}</td>
                    <td className="p-3">{l.city ?? "—"}</td>
                    <td className="p-3">{(l.source_id && sourceNames.get(l.source_id)) || "—"}</td>
                    <td className="p-3">
                      {l.owner_id ? (
                        (people.names.get(l.owner_id) ?? "…")
                      ) : (
                        <span className="text-muted-foreground">Unassigned</span>
                      )}
                    </td>
                    <td className="p-3">
                      <StatusBadge status={l.status} />
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {l.estimated_value != null
                        ? formatMoney(l.estimated_value, org.currency)
                        : "—"}
                    </td>
                    <td className="p-3 whitespace-nowrap text-muted-foreground">
                      {formatDate(l.created_at, org.timezone)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone cards */}
          <ul className="space-y-2 md:hidden">
            {rows.map((l) => (
              <li key={l.id}>
                <Card className="py-3">
                  <CardContent className="flex gap-3 px-3">
                    {canAssign && (
                      <input
                        type="checkbox"
                        aria-label={`Select ${l.name}`}
                        className="mt-1 size-5 accent-primary"
                        checked={selected.includes(l.id)}
                        onChange={() => toggle(l.id)}
                      />
                    )}
                    <Link href={`/app/lead?id=${l.id}`} className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate font-medium">{l.name}</span>
                        <StatusBadge status={l.status} />
                      </div>
                      <p className="truncate text-sm text-muted-foreground">
                        {[l.company, l.city].filter(Boolean).join(" · ") || l.phone || l.email}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {l.owner_id ? people.names.get(l.owner_id) : "Unassigned"}
                        {l.estimated_value != null &&
                          ` · ${formatMoney(l.estimated_value, org.currency)}`}
                      </p>
                    </Link>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="self-center">
                Page {page} of {pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </>
      )}

      <LeadFormSheet
        orgId={org.id}
        role={role}
        currency={org.currency}
        open={adding}
        onOpenChange={setAdding}
        defaultStatus={tab === "prospects" ? "prospect" : "new"}
      />
      {role !== "executive" && (
        <ImportSheet orgId={org.id} role={role} open={importing} onOpenChange={setImporting} />
      )}
      <AssignSheet
        orgId={org.id}
        role={role}
        leadIds={selected}
        open={assigning}
        onOpenChange={setAssigning}
        onDone={() => setSelected([])}
      />
    </div>
  );
}
