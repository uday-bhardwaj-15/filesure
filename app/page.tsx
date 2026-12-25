import fs from "node:fs";
import path from "node:path";
import { Suspense } from "react";
import Image from "next/image";
import Papa from "papaparse";
import type { Company } from "@/lib/search";
import SearchUI from "./search-ui";

type CsvCompanyRow = {
  company_number?: string;
  name?: string;
  old_name?: string;
  state?: string;
  incorporated?: string;
  status?: string;
  paid_up_capital_inr?: string;
};

function loadCompanies(): {
  companies: Company[];
  states: string[];
  statuses: string[];
} {
  const csvPath = path.join(process.cwd(), "data/companies.csv");
  const csvText = fs.readFileSync(csvPath, "utf8");
  const parsed = Papa.parse<CsvCompanyRow>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const stateSet = new Set<string>();
  const statusSet = new Set<string>();

  const companies: Company[] = parsed.data.map((row) => {
    const state = row.state?.trim() ?? "";
    const status = row.status?.trim() ?? "";
    const capitalRaw = row.paid_up_capital_inr?.trim() ?? "";
    const capitalValue = capitalRaw === "" ? 0 : Number(capitalRaw);

    if (state) stateSet.add(state);
    if (status) statusSet.add(status);

    return {
      company_number: row.company_number?.trim() ?? "",
      name: row.name?.trim() ?? "",
      old_name: row.old_name?.trim() ?? "",
      state,
      incorporated: row.incorporated?.trim() ?? "",
      status,
      paid_up_capital_inr: Number.isFinite(capitalValue) ? capitalValue : 0,
    };
  });

  const states = [...stateSet].sort((a, b) => a.localeCompare(b));
  const statuses = [...statusSet].sort((a, b) => a.localeCompare(b));

  return { companies, states, statuses };
}

function SearchFallback({ totalCount }: { totalCount: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading company search"
      className="flex min-h-screen w-full flex-1 flex-col bg-[#f5f6fc] lg:flex-row"
    >
      {/* Desktop sidebar skeleton */}
      <aside className="hidden w-[216px] shrink-0 border-r border-[#e8ecf4] bg-white px-4 py-6 lg:flex lg:flex-col xl:w-[232px]">
        <div className="flex items-center gap-2.5 px-2">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2b64ff] to-[#7c56ff]" />
          <div className="text-[21px] font-bold tracking-[-0.03em] text-[#0c1438]">
            filesure
          </div>
        </div>
        <div className="mt-7 space-y-2">
          <div className="h-11 rounded-xl bg-[#ecf1ff]" />
          <div className="h-11 rounded-xl bg-[#f4f6fc]" />
          <div className="h-11 rounded-xl bg-[#f4f6fc]" />
          <div className="h-11 rounded-xl bg-[#f4f6fc]" />
          <div className="h-11 rounded-xl bg-[#f4f6fc]" />
        </div>
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Mobile top strip skeleton (no hamburger) */}
        <div className="flex min-h-[58px] items-center justify-between bg-[#f7f8fd] px-4 lg:hidden">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#2b64ff] to-[#7c56ff]" />
            <div className="text-[19px] font-bold tracking-[-0.03em] text-[#0c1438]">
              filesure
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-[#e9eeff]" />
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#2b64ff] to-[#7c56ff]" />
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1160px] px-4 pb-24 pt-2 sm:px-6 lg:px-10 lg:pb-10 lg:pt-4">
          <div className="hidden h-11 lg:block" aria-hidden="true" />
          <header className="relative pb-4 lg:mt-1 lg:flex lg:min-h-[164px] lg:flex-col lg:justify-end lg:pb-7 lg:pr-[370px] xl:pr-[410px]">
            <div className="mb-1 flex justify-center lg:hidden">
              <Image
                src="/buildings-hero.png"
                alt=""
                aria-hidden="true"
                width={1774}
                height={887}
                preload
                sizes="300px"
                className="h-auto w-[260px] sm:w-[300px]"
              />
            </div>
            <span className="hidden w-fit items-center gap-1.5 rounded-full bg-[#e6ecff] px-3 py-1 text-xs font-semibold text-[#2949cf] lg:inline-flex">
              Discover Businesses
            </span>
            <h1 className="text-[30px] font-bold leading-[1.12] tracking-[-0.03em] text-[#0c1438] lg:mt-3 lg:text-[44px]">
              Company Search
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#49557a] lg:mt-2 lg:text-[15px]">
              Search by current name, former name, or CIN across {totalCount}{" "}
              <span className="lg:hidden">records.</span>
              <span className="hidden lg:inline">sample records.</span>
            </p>
            <div className="pointer-events-none hidden select-none lg:absolute lg:-bottom-4 lg:right-6 lg:block xl:right-8">
              <Image
                src="/buildings-hero.png"
                alt=""
                aria-hidden="true"
                width={1774}
                height={887}
                preload
                sizes="(min-width: 1280px) 360px, 340px"
                className="h-auto w-[340px] xl:w-[360px]"
              />
            </div>
          </header>

          <div className="relative z-10 lg:rounded-2xl lg:border lg:border-[#e6ebf5] lg:bg-white lg:p-6 lg:shadow-[0_14px_40px_-14px_rgba(37,56,120,0.14)]">
            <div className="hidden lg:mb-2 lg:block lg:h-5 lg:w-40 lg:rounded lg:bg-[#eef1f8]" />
            <div className="min-h-[48px] rounded-2xl border border-[#e3e8f5] bg-white shadow-[0_6px_20px_-10px_rgba(37,56,120,0.14)] lg:rounded-xl lg:border-[#dde3f0] lg:bg-[#f8f9fd] lg:shadow-none" />
            <div className="mt-3 grid grid-cols-2 gap-2.5 lg:mt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8.5rem] lg:gap-4">
              <div className="min-h-[46px] rounded-2xl border border-[#e3e8f5] bg-white lg:rounded-xl lg:border-[#dde3f0] lg:bg-[#f8f9fd]" />
              <div className="min-h-[46px] rounded-2xl border border-[#e3e8f5] bg-white lg:rounded-xl lg:border-[#dde3f0] lg:bg-[#f8f9fd]" />
              <div className="col-span-2 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#2864ff] via-[#4556ff] to-[#7d4dff] lg:col-span-1 lg:min-h-[46px] lg:rounded-xl" />
            </div>
          </div>

          <p className="mt-5 text-sm text-[#49557a]">
            Preparing {totalCount} companies…
          </p>
        </div>

        {/* Mobile bottom nav skeleton */}
        <div
          aria-hidden="true"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#e6ebf5] bg-white/95 py-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <div className="mx-auto h-11 w-14 rounded-lg bg-[#ecf1ff]" />
          <div className="mx-auto h-11 w-14 rounded-lg bg-[#f4f6fc]" />
          <div className="mx-auto h-11 w-14 rounded-lg bg-[#f4f6fc]" />
          <div className="mx-auto h-11 w-14 rounded-lg bg-[#f4f6fc]" />
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { companies, states, statuses } = loadCompanies();

  return (
    <Suspense fallback={<SearchFallback totalCount={companies.length} />}>
      <SearchUI companies={companies} states={states} statuses={statuses} />
    </Suspense>
  );
}
