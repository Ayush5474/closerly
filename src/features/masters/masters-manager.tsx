"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { selectClass } from "@/components/form/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  masterKey,
  masterTables,
  useMaster,
  type MasterTable,
  type StageRow,
} from "@/features/masters/queries";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Settings > Masters: admins add, rename, reorder and switch off list values. */
export function MastersManager({ orgId, canWrite }: { orgId: string; canWrite: boolean }) {
  const [table, setTable] = useState<MasterTable>("lead_sources");
  const meta = masterTables.find((m) => m.table === table)!;

  return (
    <div className="space-y-4">
      <div className="sm:hidden">
        <select
          aria-label="List"
          className={selectClass}
          value={table}
          onChange={(e) => setTable(e.target.value as MasterTable)}
        >
          {masterTables.map((m) => (
            <option key={m.table} value={m.table}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
      <div className="hidden flex-wrap gap-2 sm:flex">
        {masterTables.map((m) => (
          <Button
            key={m.table}
            size="sm"
            variant={m.table === table ? "default" : "outline"}
            onClick={() => setTable(m.table)}
          >
            {m.label}
          </Button>
        ))}
      </div>
      <MasterList
        key={table}
        orgId={orgId}
        table={table}
        label={meta.label}
        singular={meta.singular}
        canWrite={canWrite}
      />
    </div>
  );
}

function MasterList({
  orgId,
  table,
  label,
  singular,
  canWrite,
}: {
  orgId: string;
  table: MasterTable;
  label: string;
  singular: string;
  canWrite: boolean;
}) {
  const queryClient = useQueryClient();
  const list = useMaster(orgId, table);
  const [newName, setNewName] = useState("");
  const isStages = table === "pipeline_stages";
  const refresh = () => queryClient.invalidateQueries({ queryKey: masterKey(orgId, table) });

  const update = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: Partial<StageRow> }) => {
      const { data, error } = await getSupabase()
        .from(table as "pipeline_stages")
        .update(values)
        .eq("id", id)
        .select("id");
      if (error) throw error;
      if (!data?.length)
        throw new Error("Not saved. Only admins can change masters in an active workspace.");
    },
    onSuccess: refresh,
    onError: (e) => {
      toast.error(
        errorMessage(e).includes("duplicate key") ? "That name already exists." : errorMessage(e),
      );
      refresh();
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const name = newName.trim();
      if (!name) throw new Error(`Type a ${singular} name first.`);
      const rows = list.data ?? [];
      const position = rows.reduce((max, r) => Math.max(max, r.position), 0) + 1;
      const { error } = await getSupabase()
        .from(table as "lead_sources")
        .insert({ org_id: orgId, name, position });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewName("");
      toast.success(`Added.`);
      refresh();
    },
    onError: (e) =>
      toast.error(
        errorMessage(e).includes("duplicate key") ? "That name already exists." : errorMessage(e),
      ),
  });

  const move = async (index: number, dir: -1 | 1) => {
    const rows = list.data ?? [];
    const a = rows[index];
    const b = rows[index + dir];
    if (!a || !b) return;
    // Renumber the whole list so positions are always 1..n, then swap the two.
    const order = rows.map((r) => r.id);
    order[index] = b.id;
    order[index + dir] = a.id;
    try {
      for (const [i, id] of order.entries()) {
        const row = rows.find((r) => r.id === id)!;
        if (row.position !== i + 1) {
          const { error } = await getSupabase()
            .from(table as "lead_sources")
            .update({ position: i + 1 })
            .eq("id", id);
          if (error) throw error;
        }
      }
    } catch (e) {
      toast.error(errorMessage(e));
    }
    refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{label}</CardTitle>
        <CardDescription>
          {isStages
            ? "Stages appear as columns on the Pipeline board, in this order. Win chance (%) is used for forecasts."
            : "Switched-off values stay on old records but can't be picked for new ones."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {list.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : list.error ? (
          <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
        ) : list.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No {label.toLowerCase()} yet. Add the first one below.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {list.data.map((row, i) => (
              <li
                key={row.id}
                className={cn(
                  "flex flex-wrap items-center gap-2 p-2",
                  !row.is_active && "opacity-60",
                )}
              >
                <div className="flex flex-col">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    aria-label="Move up"
                    disabled={!canWrite || i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    aria-label="Move down"
                    disabled={!canWrite || i === list.data.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown className="size-3.5" />
                  </Button>
                </div>
                <Input
                  aria-label="Name"
                  defaultValue={row.name}
                  disabled={!canWrite}
                  className="min-w-40 flex-1"
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (name && name !== row.name) update.mutate({ id: row.id, values: { name } });
                    else e.target.value = row.name;
                  }}
                />
                {isStages && (
                  <StageExtras
                    row={row as StageRow}
                    canWrite={canWrite}
                    onSave={(values) => update.mutate({ id: row.id, values })}
                  />
                )}
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={row.is_active}
                    disabled={!canWrite}
                    onChange={(e) =>
                      update.mutate({ id: row.id, values: { is_active: e.target.checked } })
                    }
                  />
                  Active
                </label>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
        >
          <Input
            placeholder={`New ${singular}`}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            disabled={!canWrite}
            maxLength={60}
          />
          <Button type="submit" disabled={!canWrite || add.isPending}>
            <Plus className="size-4" /> Add
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function StageExtras({
  row,
  canWrite,
  onSave,
}: {
  row: StageRow;
  canWrite: boolean;
  onSave: (values: Partial<Pick<StageRow, "probability" | "is_won" | "is_lost">>) => void;
}) {
  const kind = row.is_won ? "won" : row.is_lost ? "lost" : "open";
  return (
    <>
      <label className="flex items-center gap-1 text-sm">
        <Input
          aria-label="Win chance %"
          type="number"
          min={0}
          max={100}
          defaultValue={row.probability}
          disabled={!canWrite}
          className="w-20"
          onBlur={(e) => {
            const p = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
            if (p !== row.probability) onSave({ probability: p });
          }}
        />
        %
      </label>
      <select
        aria-label="Stage type"
        className={cn(selectClass, "w-28")}
        value={kind}
        disabled={!canWrite}
        onChange={(e) =>
          onSave({ is_won: e.target.value === "won", is_lost: e.target.value === "lost" })
        }
      >
        <option value="open">Open</option>
        <option value="won">Won</option>
        <option value="lost">Lost</option>
      </select>
      {kind !== "open" && (
        <Badge variant={kind === "won" ? "default" : "secondary"}>
          {kind === "won" ? "Won" : "Lost"}
        </Badge>
      )}
    </>
  );
}
