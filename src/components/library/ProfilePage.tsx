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
import { Button, EmptyState, Field, Input } from "../ui";

export function ProfilePage() {
  const profile = useStore((s) => s.profile);
  const saved = useStore((s) => s.saved);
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
          <p className="mt-2 text-[15px] text-muted">@{profile.handle}, shopping from this browser</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-3 md:ml-auto md:w-auto">
          {[
            { label: "In your bag", value: saved.length, href: "/saved" },
            { label: "Made by you", value: userComponents.length, href: "#mine" },
          ].map((s) => (
            <Link key={s.label} href={s.href} className="rounded-[20px] bg-lime px-6 py-4 text-ink transition-transform hover:-rotate-2">
              <p className="text-3xl font-bold">{s.value}</p>
              <p className="text-[14px]">{s.label}</p>
            </Link>
          ))}
        </div>
      </section>

      <section id="mine" className="scroll-mt-24">
        <h2 className="mb-4 text-xl font-bold tracking-[-0.035em]">Your components</h2>
        {userComponents.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {userComponents.map((d, i) => (
              <ComponentCard key={d.id} def={all.find((x) => x.id === d.id) ?? d} index={i} />
            ))}
          </div>
        ) : (
          <EmptyState title="You haven't created any components" description="Creating your own components is coming soon. Until then, browse the library and fill your bag with favourites." action={<Link href="/components"><Button variant="primary">Browse components</Button></Link>} />
        )}
      </section>

      <section id="settings" className="scroll-mt-24 rounded-2xl border border-line bg-panel p-6">
        <h2 className="mb-1 text-xl font-bold tracking-[-0.035em]">Settings</h2>
        <p className="mb-6 text-sm text-muted">Everything is stored locally in this browser. Back it up or move it with a workspace export.</p>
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
        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-6">
          <Button
            onClick={() => {
              downloadText(JSON.stringify({ kind: "theuishop-workspace", version: 1, userComponents, saved }, null, 2), "theuishop-workspace.json", "application/json");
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
    </div>
  );
}
