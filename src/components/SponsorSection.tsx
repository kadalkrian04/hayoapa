"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Megaphone } from "lucide-react";

interface Sponsor {
  id: number;
  name: string;
  image_url: string;
  target_url: string;
  placement: "BANNER" | "PARTNER";
}

export default function SponsorSection({
  mode,
}: {
  mode: "BANNER" | "PARTNER";
}) {
  const [items, setItems] = useState<Sponsor[]>([]);

  useEffect(() => {
    fetch("/api/sponsors", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        const list: Sponsor[] = data.sponsors || [];
        setItems(list.filter((s) => s.placement === mode));
      })
      .catch(() => {});
  }, [mode]);

  if (items.length === 0) return null;

  if (mode === "BANNER") {
    return (
      <section className="mx-auto max-w-5xl px-4 pt-6">
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            <Megaphone className="h-3.5 w-3.5 text-amber-500" />
            Sponsor Resmi
          </span>
        </div>
        <div
          className={`grid gap-3 ${
            items.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
          }`}
        >
          {items.map((ad) => {
            const content = (
              <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
                <img
                  src={ad.image_url}
                  alt={ad.name}
                  className="h-32 w-full object-cover sm:h-40"
                />
                <div className="flex items-center justify-between bg-white px-3.5 py-2 text-xs">
                  <span className="truncate font-bold text-slate-800">
                    {ad.name}
                  </span>
                  {ad.target_url && (
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-700 group-hover:underline">
                      Kunjungi <ExternalLink className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </div>
            );

            return ad.target_url ? (
              <a
                key={ad.id}
                href={ad.target_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {content}
              </a>
            ) : (
              <div key={ad.id}>{content}</div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 pb-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Didukung Oleh Partner & Sponsor
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
          {items.map((p) => {
            const logo = (
              <div className="flex h-16 items-center justify-center rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-2 transition hover:border-emerald-200 hover:bg-emerald-50/40">
                <img
                  src={p.image_url}
                  alt={p.name}
                  title={p.name}
                  className="max-h-11 max-w-[120px] object-contain"
                />
              </div>
            );

            return p.target_url ? (
              <a
                key={p.id}
                href={p.target_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {logo}
              </a>
            ) : (
              <div key={p.id}>{logo}</div>
            );
          })}
        </div>
      </div>
    </section>
  );
}