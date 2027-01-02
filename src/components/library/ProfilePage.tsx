"use client";
import Link from "next/link";
import { Download, RotateCcw, Upload } from "lucide-react";
import { useRef } from "react";
import { actions, toast, useHydrated, useStore } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { downloadText } from "@/lib/export/download";
import { ComponentDefinition } from "@/lib/schema";
import { Avatar } from "../shell/TopNav";
import { ComponentCard } from "./ComponentCard";
import { Button, Field, Input } from "../ui";

export function ProfilePage() {
  const profile = useStore((s) => s.profile);
  const saved = useStore((s) => s.saved);
  const bag = useStore((s) => s.bag);
  const userComponents = useStore((s) => s.userComponents);
  const hydrated = useHydrated();
  const all = useComponents();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!hydrated) return <div className="min-h-[60vh]" />;
  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-12 px-4 py-10 md:px-6">
      <section className="flex flex-wrap items-center gap-5">
        <Avatar size={72} />
        <div>
          <h1 className="display text-5xl md:text-7xl">{profile.name || "Guest"}</h1>
          <p className="mt-2 text-[15px] text-muted">@{profile.handle}, stored in this browser</p>
        </div>
        <div className="grid w-full auto-cols-fr grid-flow-col gap-3 md:ml-auto md:w-auto">
          {[
            { label: "In your bag", value: bag.length, href: "/bag" },
            { label: "Saved", value: saved.length, href: "/bag#saved" },
            ...(userComponents.length ? [{ label: "Your components", value: userComponents.length, href: "#mine" }] : []),
          ].map((s) => (
            <Link key={s.label} href={s.href} className="rounded-[20px] bg-lime px-6 py-4 text-ink transition-colors hover:bg-sky">
              <p className="text-3xl font-bold">{s.value}</p>
              <p className="text-[14px]">{s.label}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Your details" className="rounded-3xl border border-line bg-panel p-6">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Display name">
            <Input value={profile.name} maxLength={40} onChange={(e) => actions.updateProfile({ name: e.target.value })} onBlur={(e) => !e.target.value.trim() && actions.updateProfile({ name: "Guest" })} />
          </Field>
          <Field label="Handle">
            <Input value={profile.handle} maxLength={24} onChange={(e) => actions.updateProfile({ handle: e.target.value.replace(/[^\w-]/g, "").toLowerCase() })} />
          </Field>
          <Field label={`Avatar colour, ${profile.hue}°`}>
            <input type="range" className="shop-range mt-3 w-full" min={0} max={360} value={profile.hue} style={{ ["--fill" as string]: `${(profile.hue / 360) * 100}%` }} onChange={(e) => actions.updateProfile({ hue: Number(e.target.value) })} aria-label="Avatar colour" />
          </Field>
        </div>
        <p className="mt-6 border-t border-line pt-6 text-[15px] text-muted">Your bag, saved components and settings are stored only in this browser. Export a copy to back them up or move them to another browser.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            onClick={() => {
              downloadText(JSON.stringify({ kind: "theuishop-workspace", version: 1, userComponents, saved, bag }, null, 2), "theuishop-workspace.json", "application/json");
              toast("Workspace exported", { tone: "success" });
            }}
          >
            <Download size={14} /> Export workspace
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const data = JSON.parse(await f.text());
                if (!["theuishop-workspace", "figmassets-workspace"].includes(data.kind)) throw new Error("This is not a workspace file from The UI Shop");
                let n = 0;
                for (const c of data.userComponents ?? []) {
                  const r = ComponentDefinition.safeParse(c);
                  if (r.success) {
                    actions.upsertUserComponent(r.data);
                    n++;
                  }
                }
                toast("Workspace imported", { tone: "success", description: `${n} components restored` });
              } catch (err) {
                toast("Import failed", { tone: "error", description: (err as Error).message });
              }
              e.target.value = "";
            }}
          />
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Import workspace
          </Button>
          <Button
            variant="danger"
            className="sm:ml-auto"
            onClick={() => {
              if (!confirm("Reset all local data? Saved items, configs and your components will be removed.")) return;
              actions.resetAll();
              toast("Local data reset");
            }}
          >
            <RotateCcw size={14} /> Reset local data
          </Button>
        </div>
      </section>

      {userComponents.length > 0 && (
        <section id="mine" className="scroll-mt-24">
          <h2 className="mb-4 text-xl font-bold tracking-[-0.04em]">Your components</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {userComponents.map((d, i) => (
              <ComponentCard key={d.id} def={all.find((x) => x.id === d.id) ?? d} index={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
