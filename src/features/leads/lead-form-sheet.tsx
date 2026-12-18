"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Field, selectClass } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { leadEventsKey, leadKey, leadsKey, usePeople, type Lead } from "@/features/leads/queries";
import { useMaster } from "@/features/masters/queries";
import type { Role } from "@/features/workspace/workspace-provider";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase/client";

const schema = z
  .object({
    status: z.enum(["prospect", "new"]),
    name: z.string().trim().min(1, "Enter a name.").max(120),
    company: z.string().trim().max(120),
    phone: z
      .string()
      .trim()
      .max(20)
      .refine((v) => v === "" || v.replace(/\D/g, "").length >= 8, "Enter a valid phone number."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(120)
      .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email."),
    city: z.string().trim().max(60),
    state: z.string().trim().max(60),
    source_id: z.string(),
    industry_id: z.string(),
    product_ids: z.array(z.string()),
    tags: z.string().max(200),
    estimated_value: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0),
        "Enter an amount, e.g. 150000.",
      ),
    notes: z.string().max(2000),
    owner_id: z.string(),
  })
  .refine((v) => v.phone !== "" || v.email !== "", {
    message: "Enter a phone or an email.",
    path: ["phone"],
  });

type FormIn = z.input<typeof schema>;
type FormOut = z.output<typeof schema>;

type Props = {
  orgId: string;
  role: Role;
  currency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this lead; leave empty to add a new one. */
  lead?: Lead | null;
  defaultStatus?: "prospect" | "new";
};

export function LeadFormSheet(props: Props) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {props.open && <LeadForm {...props} />}
      </SheetContent>
    </Sheet>
  );
}

function LeadForm({ orgId, role, currency, onOpenChange, lead, defaultStatus = "new" }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const sources = useMaster(orgId, "lead_sources");
  const industries = useMaster(orgId, "industries");
  const products = useMaster(orgId, "products");
  const { assignable } = usePeople(orgId, role);
  const [dupId, setDupId] = useState<string | null>(null);
  const isEdit = !!lead;

  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: (lead?.status === "prospect" ? "prospect" : lead ? "new" : defaultStatus) as
        "prospect" | "new",
      name: lead?.name ?? "",
      company: lead?.company ?? "",
      phone: lead?.phone ?? "",
      email: lead?.email ?? "",
      city: lead?.city ?? "",
      state: lead?.state ?? "",
      source_id: lead?.source_id ?? "",
      industry_id: lead?.industry_id ?? "",
      product_ids: lead?.product_ids ?? [],
      tags: (lead?.tags ?? []).join(", "),
      estimated_value: lead?.estimated_value != null ? String(lead.estimated_value) : "",
      notes: lead?.notes ?? "",
      owner_id: "",
    },
  });

  const save = useMutation({
    mutationFn: async (v: FormOut) => {
      setDupId(null);
      const fields = {
        name: v.name,
        company: v.company || null,
        phone: v.phone || null,
        email: v.email || null,
        city: v.city || null,
        state: v.state || null,
        source_id: v.source_id || null,
        industry_id: v.industry_id || null,
        product_ids: v.product_ids,
        tags: v.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        estimated_value: v.estimated_value === "" ? null : Number(v.estimated_value),
        notes: v.notes.trim() || null,
      };
      if (isEdit) {
        const { data, error } = await getSupabase()
          .from("leads")
          .update(fields)
          .eq("id", lead!.id)
          .select("id");
        if (error) {
          if (error.code === "23505")
            throw new Error("Another lead already has this phone or email.");
          throw error;
        }
        if (!data?.length)
          throw new Error("Not saved. You can't edit this lead, or the workspace is read-only.");
        return lead!.id;
      }
      const { data, error } = await getSupabase().rpc("create_lead", {
        p_org: orgId,
        p_lead: { ...fields, status: v.status, owner_id: v.owner_id || null },
      });
      if (error) {
        if (error.code === "23505" && error.details) setDupId(error.details);
        throw error;
      }
      return data as string;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: leadsKey(orgId) });
      queryClient.invalidateQueries({ queryKey: leadKey(id) });
      queryClient.invalidateQueries({ queryKey: leadEventsKey(id) });
      toast.success(isEdit ? "Lead updated." : "Lead added.");
      onOpenChange(false);
      if (!isEdit) router.push(`/app/lead?id=${id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const { errors, isSubmitting } = form.formState;
  const activeOnly = <T extends { id: string; is_active: boolean }>(
    rows: T[] | undefined,
    keep?: string | null,
  ) => (rows ?? []).filter((r) => r.is_active || r.id === keep);

  return (
    <form
      onSubmit={form.handleSubmit((v) => save.mutate(v))}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{isEdit ? "Edit lead" : "Add lead"}</SheetTitle>
        <SheetDescription>
          {isEdit ? lead!.name : "Name and a phone or email are required."}
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 px-4">
        {!isEdit && (
          <Field id="status" label="Add as">
            <select id="status" className={selectClass} {...form.register("status")}>
              <option value="prospect">Prospect (not yet qualified)</option>
              <option value="new">Lead (interested)</option>
            </select>
          </Field>
        )}
        <Field id="name" label="Contact name *" error={errors.name?.message}>
          <Input id="name" autoComplete="off" {...form.register("name")} />
        </Field>
        <Field id="company" label="Company">
          <Input id="company" {...form.register("company")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="phone" label="Phone" error={errors.phone?.message}>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              placeholder="+91 98xxxxxxxx"
              {...form.register("phone")}
            />
          </Field>
          <Field id="email" label="Email" error={errors.email?.message}>
            <Input id="email" type="email" {...form.register("email")} />
          </Field>
          <Field id="city" label="City">
            <Input id="city" {...form.register("city")} />
          </Field>
          <Field id="state" label="State">
            <Input id="state" {...form.register("state")} />
          </Field>
          <Field id="source_id" label="Source">
            <select id="source_id" className={selectClass} {...form.register("source_id")}>
              <option value="">Not set</option>
              {activeOnly(sources.data, lead?.source_id).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="industry_id" label="Industry">
            <select id="industry_id" className={selectClass} {...form.register("industry_id")}>
              <option value="">Not set</option>
              {activeOnly(industries.data, lead?.industry_id).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="estimated_value"
            label={`Estimated value (${currency})`}
            error={errors.estimated_value?.message}
          >
            <Input id="estimated_value" inputMode="numeric" {...form.register("estimated_value")} />
          </Field>
          <Field id="tags" label="Tags" hint="Separate with commas, e.g. hot, repeat customer">
            <Input id="tags" {...form.register("tags")} />
          </Field>
        </div>
        {activeOnly(products.data).length > 0 && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Products of interest</legend>
            <div className="grid grid-cols-2 gap-2">
              {activeOnly(products.data, null)
                .concat(
                  (products.data ?? []).filter(
                    (p) => !p.is_active && lead?.product_ids.includes(p.id),
                  ),
                )
                .map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      value={p.id}
                      className="size-4 accent-primary"
                      {...form.register("product_ids")}
                    />
                    {p.name}
                  </label>
                ))}
            </div>
          </fieldset>
        )}
        {!isEdit && role !== "executive" && (
          <Field
            id="owner_id"
            label="Owner"
            hint="Automatic shares new leads in turn among people with round-robin on."
          >
            <select id="owner_id" className={selectClass} {...form.register("owner_id")}>
              <option value="">Automatic (round-robin)</option>
              {assignable.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field id="notes" label="Notes">
          <textarea
            id="notes"
            rows={3}
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            {...form.register("notes")}
          />
        </Field>
        {dupId && (
          <p className="text-sm">
            <Link
              href={`/app/lead?id=${dupId}`}
              className="font-medium text-primary underline underline-offset-4"
              onClick={() => onOpenChange(false)}
            >
              Open the existing lead
            </Link>
          </p>
        )}
      </div>
      <SheetFooter>
        <Button type="submit" disabled={isSubmitting || save.isPending}>
          {save.isPending ? "Saving…" : isEdit ? "Save changes" : "Add lead"}
        </Button>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
      </SheetFooter>
    </form>
  );
}
