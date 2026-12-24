import React from 'react';
import { COLUMNISTS } from '../data/columnists';

export function ColumnistsSection() {
  return (
    <section
      id="portal-columnists"
      className="bg-gold-500 text-neutral-950 w-full py-7 px-4 md:px-8 rounded-2xl border border-gold-450/20 shadow-2xl relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-black/10 pb-2">
          <div className="flex items-center gap-4 flex-1">
            <h2 className="font-serif font-black tracking-tight text-2xl md:text-3xl uppercase text-black pr-2">
              Colunas <span className="text-black/65 font-sans font-normal normal-case">Exclusivas</span>
            </h2>
            <div className="h-[1px] bg-black/10 flex-1 hidden md:block"></div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-1">
          {COLUMNISTS.map((col) => (
            <a
              key={col.slug}
              href={`/colunas/${col.slug}`}
              aria-label={`${col.name}, coluna ${col.columnTitle}: ${col.headline}`}
              className="flex items-start gap-4 group hover:bg-black/5 hover:border-black/5 p-3 rounded-xl border border-transparent transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/60"
            >
              <div className="relative flex-shrink-0">
                <img
                  src={col.photoUrl}
                  alt={col.name}
                  style={{ objectPosition: col.objectPosition }}
                  className="w-14 h-14 md:w-16 md:h-16 rounded-full object-cover border-2 border-black/10 shadow-md transition duration-300 group-hover:scale-105 group-hover:border-black/30"
                />
              </div>
              <div className="space-y-1.5 flex-1 min-w-0">
                <h3 className="font-sans font-black text-xs md:text-sm text-black transition uppercase tracking-wide">
                  {col.name}
                </h3>
                <p className="font-sans text-[11px] md:text-xs font-bold uppercase tracking-wider text-black/60">
                  {col.columnTitle}
                </p>
                <p className="font-sans text-[11px] md:text-xs text-black/80 group-hover:text-black transition leading-snug font-normal">
                  {col.headline}
                </p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
