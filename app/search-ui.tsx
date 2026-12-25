"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { searchCompanies, type Company } from "@/lib/search";

type SearchUIProps = {
  companies: Company[];
  states: string[];
  statuses: string[];
};

type SortOption =
  | "relevance"
  | "recent"
  | "oldest"
  | "name"
  | "capital-desc"
  | "capital-asc";

type ViewMode = "list" | "grid";
type NavItemId = "search" | "saved" | "exports" | "profile" | "settings";

const PAGE_SIZE = 10;
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3457f5]";

const EXAMPLE_SEARCHES = [
  { label: "Indrayani Chemicals", mono: false },
  { label: "Everline Foods", mono: false },
  { label: "U63241UP2023PTC100000", mono: true },
] as const;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "relevance", label: "Best Match" },
  { value: "recent", label: "Most Recent" },
  { value: "oldest", label: "Oldest First" },
  { value: "name", label: "Name A–Z" },
  { value: "capital-desc", label: "Highest Capital" },
  { value: "capital-asc", label: "Lowest Capital" },
];

type StatusStyle = { badge: string; dot: string };

const STATUS_STYLES: Record<string, StatusStyle> = {
  Active: {
    badge: "border-[#b7ebd2] bg-[#e9fbf2] text-[#05603a]",
    dot: "bg-[#10b981]",
  },
  Amalgamated: {
    badge: "border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]",
    dot: "bg-[#2563eb]",
  },
  "Under Liquidation": {
    badge: "border-[#fde68a] bg-[#fffbeb] text-[#92400e]",
    dot: "bg-[#d97706]",
  },
  "Strike Off": {
    badge: "border-[#fbc9d4] bg-[#ffeff3] text-[#9f1239]",
    dot: "bg-[#e11d48]",
  },
};

const DEFAULT_STATUS_STYLE: StatusStyle = {
  badge: "border-slate-300 bg-slate-100 text-slate-700",
  dot: "bg-slate-500",
};

const MONOGRAM_STYLES = [
  "bg-[#e8f0ff] text-[#1e4ed8]",
  "bg-[#12174a] text-white",
  "bg-[#e6f7f0] text-[#047857]",
  "bg-[#f0ebff] text-[#6d28d9]",
  "bg-[#fef3dc] text-[#b45309]",
  "bg-[#ffe9ee] text-[#be123c]",
] as const;

const NAV_ITEMS: { id: NavItemId; label: string }[] = [
  { id: "search", label: "Company Search" },
  { id: "saved", label: "Saved Searches" },
  { id: "exports", label: "Exports" },
  { id: "profile", label: "Profile" },
  { id: "settings", label: "Settings" },
];

const MOBILE_NAV_ITEMS: { id: Exclude<NavItemId, "settings">; label: string }[] = [
  { id: "search", label: "Search" },
  { id: "saved", label: "Saved" },
  { id: "exports", label: "Exports" },
  { id: "profile", label: "Profile" },
];

function getMonogramStyle(name: string): string {
  const firstCode = name.trim().toUpperCase().charCodeAt(0);
  if (!Number.isFinite(firstCode)) return MONOGRAM_STYLES[0];
  return MONOGRAM_STYLES[firstCode % MONOGRAM_STYLES.length];
}

function getMonogramInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "C";
}

function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate || "—";
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return isoDate;
  return `${day} ${MONTHS[monthIndex]} ${match[1]}`;
}

function formatIndianDigits(wholeNumber: number): string {
  const digits = String(wholeNumber);
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  let rest = digits.slice(0, -3);
  const groups: string[] = [];
  while (rest.length > 2) {
    groups.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest.length > 0) groups.unshift(rest);
  return `${groups.join(",")},${lastThree}`;
}

function formatCapitalINR(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "—";
  if (amount >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  if (amount >= 100_000) return `₹${(amount / 100_000).toFixed(2)} L`;
  return `₹${formatIndianDigits(Math.round(amount))}`;
}

function formatExactINR(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "—";
  return `₹${formatIndianDigits(Math.round(amount))}`;
}

function truncateQuery(value: string, maxLength = 52): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength).trimEnd()}…`;
}

function parsePageParam(raw: string | null): number {
  if (!raw || !/^\d+$/.test(raw)) return 1;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed >= Number.MAX_SAFE_INTEGER) {
    return Number.MAX_SAFE_INTEGER;
  }
  return parsed < 1 ? 1 : parsed;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function BrandMark() {
  return (
    <div className="flex items-center gap-2 lg:gap-2.5">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2b64ff] to-[#7c56ff] shadow-[0_6px_14px_-4px_rgba(67,86,246,0.45)] lg:h-9 lg:w-9 lg:rounded-xl"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-4.5 w-4.5 text-white lg:h-5 lg:w-5">
          <path d="M7 5.5H18L16.5 9H10.5V12H15.5L14.2 15.2H10.5V19H7V5.5Z" fill="currentColor" />
        </svg>
      </span>
      <span className="text-[19px] font-bold tracking-[-0.03em] text-[#0c1438] lg:text-[21px]">
        filesure
      </span>
    </div>
  );
}

function NavIcon({ id, className = "h-[18px] w-[18px] shrink-0" }: { id: NavItemId; className?: string }) {
  switch (id) {
    case "search":
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <circle cx="9" cy="9" r="5.75" stroke="currentColor" strokeWidth="1.9" />
          <path d="M13.25 13.25L17 17" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case "saved":
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M5.5 3.75A1.25 1.25 0 0 1 6.75 2.5h6.5a1.25 1.25 0 0 1 1.25 1.25v13l-4.5-3-4.5 3v-13Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case "exports":
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M10 3v9m0 0-3.25-3.25M10 12l3.25-3.25M3.5 13.5v2A1.5 1.5 0 0 0 5 17h10a1.5 1.5 0 0 0 1.5-1.5v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "profile":
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <circle cx="10" cy="6.75" r="3" stroke="currentColor" strokeWidth="1.6" />
          <path d="M4 16.5c.6-2.9 3-4.5 6-4.5s5.4 1.6 6 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "settings":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
  }
}

type RowMenuProps = {
  company: Company;
  isOpen: boolean;
  mobileChevron?: boolean;
  onToggle: () => void;
  onClose: () => void;
  onCopyCin: () => void;
  onCopyName: () => void;
  onSearchExact: () => void;
};

function RowActionMenu({
  company,
  isOpen,
  mobileChevron = false,
  onToggle,
  onClose,
  onCopyCin,
  onCopyName,
  onSearchExact,
}: RowMenuProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div ref={containerRef} className="relative flex justify-end">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions for ${company.name}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={onToggle}
        className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${FOCUS_RING} ${
          mobileChevron
            ? "bg-transparent text-[#2555f5] hover:bg-[#eef2ff] lg:bg-[#f1f4fc] lg:text-[#49557a] lg:hover:bg-[#e5ebf8] lg:hover:text-[#0c1438]"
            : "bg-[#f1f4fc] text-[#49557a] hover:bg-[#e5ebf8] hover:text-[#0c1438]"
        }`}
      >
        {mobileChevron ? (
          <>
            <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5 lg:hidden">
              <path d="M7.5 5l5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <svg viewBox="0 0 20 20" fill="currentColor" className="hidden h-5 w-5 lg:block">
              <circle cx="10" cy="4.5" r="1.5" />
              <circle cx="10" cy="10" r="1.5" />
              <circle cx="10" cy="15.5" r="1.5" />
            </svg>
          </>
        ) : (
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
            <circle cx="10" cy="4.5" r="1.5" />
            <circle cx="10" cy="10" r="1.5" />
            <circle cx="10" cy="15.5" r="1.5" />
          </svg>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label={`Actions for ${company.name}`}
          className="absolute right-0 top-12 z-30 w-48 rounded-xl border border-[#e0e6f2] bg-white p-1.5 shadow-[0_14px_32px_-8px_rgba(12,20,56,0.18)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => { onCopyCin(); onClose(); }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-[#1a2240] transition-colors hover:bg-[#f1f4fc] ${FOCUS_RING}`}
          >
            <span>Copy CIN</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => { onCopyName(); onClose(); }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-[#1a2240] transition-colors hover:bg-[#f1f4fc] ${FOCUS_RING}`}
          >
            <span>Copy name</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => { onSearchExact(); onClose(); }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-[#1a2240] transition-colors hover:bg-[#f1f4fc] ${FOCUS_RING}`}
          >
            <span>Search exact name</span>
          </button>
        </div>
      )}
    </div>
  );
}

type FilterDropdownOption = {
  value: string;
  label: string;
  dotClass?: string;
};

type FilterDropdownProps = {
  id: string;
  labelId: string;
  listboxId: string;
  value: string;
  options: FilterDropdownOption[];
  isOpen: boolean;
  kind: "state" | "status";
  onOpenChange: (open: boolean) => void;
  onSelect: (value: string) => void;
};

function FilterDropdown({
  id,
  labelId,
  listboxId,
  value,
  options,
  isOpen,
  kind,
  onOpenChange,
  onSelect,
}: FilterDropdownProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const [activeIndex, setActiveIndex] = useState(selectedIndex);

  const selectedOption = options[selectedIndex] ?? options[0];

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onOpenChange(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    if (!isOpen) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeIndex]);

  function openMenu(initialIndex: number) {
    setActiveIndex(initialIndex);
    onOpenChange(true);
  }

  function closeMenu(returnFocus: boolean) {
    onOpenChange(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }

  function selectValue(nextValue: string) {
    onSelect(nextValue);
    closeMenu(true);
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (!isOpen) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openMenu(selectedIndex);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        openMenu(selectedIndex > 0 ? selectedIndex : options.length - 1);
      }
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((current) => (current + 1) % options.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((current) => (current - 1 + options.length) % options.length);
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (options[activeIndex]) {
          selectValue(options[activeIndex].value);
        }
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        break;
      case "Tab":
        closeMenu(false);
        break;
    }
  }

  const panelAlignment =
    kind === "state"
      ? "left-0 min-w-[216px] max-w-[calc(100vw-2rem)] lg:w-full lg:min-w-0 lg:max-w-none"
      : "right-0 min-w-[216px] max-w-[calc(100vw-2rem)] lg:left-0 lg:right-auto lg:w-full lg:min-w-0 lg:max-w-none";

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-labelledby={`${labelId} ${id}-value`}
        aria-activedescendant={isOpen ? `${listboxId}-opt-${activeIndex}` : undefined}
        onClick={() => {
          if (isOpen) {
            closeMenu(false);
          } else {
            openMenu(selectedIndex);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`flex min-h-[46px] w-full min-w-0 items-center gap-2 rounded-2xl border bg-white px-3 text-left text-base text-[#0c1438] shadow-[0_4px_14px_-8px_rgba(37,56,120,0.12)] transition-colors lg:gap-2.5 lg:rounded-xl lg:px-3.5 lg:shadow-none ${FOCUS_RING} ${
          isOpen
            ? "border-[#3457f5] ring-2 ring-[#3457f5]/15"
            : "border-[#e3e8f5] hover:border-[#c3cee6] lg:border-[#dde3f0]"
        }`}
      >
        {kind === "state" ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4 shrink-0 text-[#1f294a] lg:h-4.5 lg:w-4.5 lg:text-[#2c3658]"
          >
            <path d="M10 17.25s5.25-4.3 5.25-8.5a5.25 5.25 0 1 0-10.5 0c0 4.2 5.25 8.5 5.25 8.5Z" fill="currentColor" />
            <circle cx="10" cy="8.75" r="1.9" fill="#ffffff" />
          </svg>
        ) : value === "" ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="h-4 w-4 shrink-0 text-[#1f294a] lg:hidden"
            >
              <path d="M4 16v-4.5M10 16V8M16 16V4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span
              aria-hidden="true"
              className="hidden h-2.5 w-2.5 shrink-0 rounded-full bg-[#10b981] lg:block"
            />
          </>
        ) : (
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${selectedOption?.dotClass ?? DEFAULT_STATUS_STYLE.dot}`}
          />
        )}

        <span id={`${id}-value`} className="min-w-0 flex-1 truncate">
          {selectedOption?.label}
        </span>

        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-[#2555f5]" : "text-[#49557a]"
          }`}
        >
          <path d="M4.25 6.25 8 10l3.75-3.75" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          tabIndex={-1}
          className={`absolute top-full z-50 mt-2 max-h-[280px] overflow-y-auto overscroll-contain rounded-2xl border border-[#e3e8f5] bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(12,20,56,0.18)] ${panelAlignment}`}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <li key={option.value || "__all__"} role="presentation">
                <div
                  id={`${listboxId}-opt-${index}`}
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectValue(option.value)}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-left text-[15px] transition-colors ${
                    isSelected
                      ? "bg-[#ecf1ff] font-semibold text-[#2555f5]"
                      : isActive
                        ? "bg-[#f2f5ff] text-[#0c1438]"
                        : "text-[#1a2240] hover:bg-[#f2f5ff] hover:text-[#0c1438]"
                  }`}
                >
                  {kind === "status" && (
                    option.value === "" ? (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        className="h-4 w-4 shrink-0 text-[#4e597c]"
                      >
                        <path d="M4 16v-4.5M10 16V8M16 16V4.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                      </svg>
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${option.dotClass ?? DEFAULT_STATUS_STYLE.dot}`}
                      />
                    )
                  )}
                  <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  {isSelected && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="ml-auto h-4 w-4 shrink-0 text-[#2555f5]"
                    >
                      <path
                        d="M3.5 8.25 6.5 11.25 12.5 4.75"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
                {index === 0 && options.length > 1 && (
                  <div aria-hidden="true" className="my-1 border-b border-[#eef1f8]" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function SearchUI({ companies, states, statuses }: SearchUIProps) {
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  const allowedStates = useMemo(() => new Set(states), [states]);
  const allowedStatuses = useMemo(() => new Set(statuses), [statuses]);

  const [typedQuery, setTypedQuery] = useState(() => searchParams.get("q") ?? "");
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") ?? "");
  const [stateFilter, setStateFilter] = useState(() => {
    const value = searchParams.get("state") ?? "";
    return allowedStates.has(value) ? value : "";
  });
  const [statusFilter, setStatusFilter] = useState(() => {
    const value = searchParams.get("status") ?? "";
    return allowedStatuses.has(value) ? value : "";
  });
  const [sortBy, setSortBy] = useState<SortOption>("relevance");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [page, setPage] = useState(() => parsePageParam(searchParams.get("page")));
  const [showAllExamples, setShowAllExamples] = useState(false);
  const [openMenuCin, setOpenMenuCin] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<"state" | "status" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const stateOptions = useMemo<FilterDropdownOption[]>(
    () => [
      { value: "", label: "All States" },
      ...states.map((state) => ({ value: state, label: state })),
    ],
    [states]
  );

  const statusOptions = useMemo<FilterDropdownOption[]>(
    () => [
      { value: "", label: "All Statuses" },
      ...statuses.map((status) => ({
        value: status,
        label: status,
        dotClass: (STATUS_STYLES[status] ?? DEFAULT_STATUS_STYLE).dot,
      })),
    ],
    [statuses]
  );

  useEffect(() => {
    if (typedQuery.trim() === searchQuery.trim()) return;
    const timeoutId = window.setTimeout(() => {
      setSearchQuery(typedQuery);
      setPage(1);
      setOpenMenuCin(null);
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [typedQuery, searchQuery]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isEditableElement(event.target)) {
        return;
      }
      event.preventDefault();
      setOpenDropdown(null);
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const trimmedSearchQuery = searchQuery.trim();
  const isWaitingForSearch = typedQuery.trim() !== trimmedSearchQuery;
  const hasFilters = stateFilter !== "" || statusFilter !== "";
  const isFirstVisit = trimmedSearchQuery === "" && typedQuery.trim() === "" && !hasFilters;

  const { results: rawResults, hiddenByFilters } = useMemo(
    () => searchCompanies(companies, searchQuery, { state: stateFilter || undefined, status: statusFilter || undefined }),
    [companies, searchQuery, stateFilter, statusFilter]
  );

  const sortedResults = useMemo(() => {
    if (sortBy === "relevance") return rawResults;
    const copy = [...rawResults];
    copy.sort((a, b) => {
      switch (sortBy) {
        case "recent":
          return b.company.incorporated.localeCompare(a.company.incorporated) || a.company.company_number.localeCompare(b.company.company_number);
        case "oldest":
          return a.company.incorporated.localeCompare(b.company.incorporated) || a.company.company_number.localeCompare(b.company.company_number);
        case "name":
          return a.company.name.localeCompare(b.company.name) || a.company.company_number.localeCompare(b.company.company_number);
        case "capital-desc":
          return b.company.paid_up_capital_inr - a.company.paid_up_capital_inr || a.company.company_number.localeCompare(b.company.company_number);
        case "capital-asc":
          return a.company.paid_up_capital_inr - b.company.paid_up_capital_inr || a.company.company_number.localeCompare(b.company.company_number);
      }
    });
    return copy;
  }, [rawResults, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedResults.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleResults = useMemo(
    () => sortedResults.slice(startIndex, startIndex + PAGE_SIZE),
    [sortedResults, startIndex]
  );
  const rangeStart = sortedResults.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = startIndex + visibleResults.length;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const desiredQ = trimmedSearchQuery || null;
    const desiredState = stateFilter || null;
    const desiredStatus = statusFilter || null;
    const desiredPage = currentPage > 1 ? String(currentPage) : null;

    const matchesExisting =
      params.getAll("q").length === (desiredQ ? 1 : 0) &&
      params.get("q") === desiredQ &&
      params.getAll("state").length === (desiredState ? 1 : 0) &&
      params.get("state") === desiredState &&
      params.getAll("status").length === (desiredStatus ? 1 : 0) &&
      params.get("status") === desiredStatus &&
      params.getAll("page").length === (desiredPage ? 1 : 0) &&
      params.get("page") === desiredPage;

    if (matchesExisting) return;
    if (desiredQ) params.set("q", desiredQ);
    else params.delete("q");
    if (desiredState) params.set("state", desiredState);
    else params.delete("state");
    if (desiredStatus) params.set("status", desiredStatus);
    else params.delete("status");
    if (desiredPage) params.set("page", desiredPage);
    else params.delete("page");

    const nextQueryString = params.toString();
    const nextSearch = nextQueryString ? `?${nextQueryString}` : "";
    window.history.replaceState(null, "", `${window.location.pathname}${nextSearch}${window.location.hash}`);
  }, [trimmedSearchQuery, stateFilter, statusFilter, currentPage]);

  function showPreviewNotice(featureName: string) {
    setNotice(`Sample preview: ${featureName} is not active in this demo — only Company Search is enabled.`);
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`Copied ${label}: ${text}`);
    } catch {
      setNotice(`Unable to access clipboard. ${label}: ${text}`);
    }
  }

  function handleTypedQueryChange(nextQuery: string) {
    setTypedQuery(nextQuery);
    setOpenMenuCin(null);
    setOpenDropdown(null);
  }

  function commitQueryNow(nextQuery: string) {
    setTypedQuery(nextQuery);
    setSearchQuery(nextQuery);
    setPage(1);
    setOpenMenuCin(null);
    setOpenDropdown(null);
  }

  function updateStateFilter(nextState: string) { setStateFilter(nextState); setPage(1); setOpenMenuCin(null); }
  function updateStatusFilter(nextStatus: string) { setStatusFilter(nextStatus); setPage(1); setOpenMenuCin(null); }
  function updateSort(nextSort: SortOption) { setSortBy(nextSort); setPage(1); setOpenMenuCin(null); setOpenDropdown(null); }
  function clearFilters() { setStateFilter(""); setStatusFilter(""); setPage(1); setOpenMenuCin(null); setOpenDropdown(null); }
  function resetAll() {
    setTypedQuery("");
    setSearchQuery("");
    setStateFilter("");
    setStatusFilter("");
    setSortBy("relevance");
    setPage(1);
    setOpenMenuCin(null);
    setOpenDropdown(null);
    inputRef.current?.focus();
  }

  function goToPage(nextPage: number) {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    setPage(clamped);
    setOpenMenuCin(null);
    setOpenDropdown(null);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const activeFilterLabels = [stateFilter, statusFilter].filter(Boolean);
  const filterNoun = activeFilterLabels.length === 1 ? "filter" : "filters";
  const queryEcho = truncateQuery(trimmedSearchQuery);
  const quotedQuery = `“\u2060${queryEcho}\u2060”`;
  const showSearchingEmpty = isWaitingForSearch && sortedResults.length === 0;

  let resultSummary: string;
  if (showSearchingEmpty) {
    resultSummary = "Searching…";
  } else if (trimmedSearchQuery === "") {
    if (sortedResults.length === 0) resultSummary = "No companies match the selected filters";
    else if (totalPages > 1) resultSummary = `Showing ${rangeStart}–${rangeEnd} of ${sortedResults.length} companies`;
    else if (sortedResults.length === 1) resultSummary = "Showing 1 company";
    else resultSummary = `Showing all ${sortedResults.length} companies`;
  } else if (sortedResults.length === 0) {
    resultSummary = `No results for ${quotedQuery}`;
  } else if (sortedResults.length === 1) {
    resultSummary = `1 result for ${quotedQuery}`;
  } else if (totalPages > 1) {
    resultSummary = `Showing ${rangeStart}–${rangeEnd} of ${sortedResults.length} results for ${quotedQuery}`;
  } else {
    resultSummary = `${sortedResults.length} results for ${quotedQuery}`;
  }

  if (isWaitingForSearch && sortedResults.length > 0) {
    resultSummary = `${resultSummary} · Updating…`;
  }

  const hiddenLabel = hiddenByFilters === 1 ? "1 match hidden by filters" : `${hiddenByFilters} matches hidden by filters`;

  return (
    <div className="flex min-h-screen w-full flex-1 flex-col bg-[#f5f6fc] text-[#0c1438] lg:flex-row">
      {/* Desktop persistent sidebar (unchanged) */}
      <aside className="hidden w-[216px] shrink-0 border-r border-[#e8ecf4] bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col xl:w-[232px]">
        <div className="flex h-full flex-col">
          <div className="px-5 pb-5 pt-6">
            <BrandMark />
          </div>

          <nav aria-label="Main navigation" className="space-y-1 px-3.5">
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === "search";
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => { if (!isActive) showPreviewNotice(item.label); }}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm transition-colors ${FOCUS_RING} ${
                    isActive
                      ? "bg-[#ecf1ff] font-semibold text-[#2855f5]"
                      : "font-medium text-[#2c3658] hover:bg-[#f4f6fc] hover:text-[#0c1438]"
                  }`}
                >
                  <NavIcon id={item.id} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto px-3.5 pb-4 pt-6">
            <div className="rounded-2xl border border-[#e6e9fb] bg-[#f1f3fe] p-4">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-[#3c50f6]">
                <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                <path d="M19 4v3m-1.5-1.5h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <h2 className="mt-2.5 text-sm font-bold text-[#0c1438]">Upgrade to Pro</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4e597c]">
                Unlock advanced filters and export data.
              </p>
              <button
                type="button"
                onClick={() => showPreviewNotice("Upgrade to Pro")}
                className={`mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2e63ff] to-[#7c56ff] px-4 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(67,86,246,0.5)] transition-opacity hover:opacity-95 ${FOCUS_RING}`}
              >
                <span>Upgrade</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => showPreviewNotice("Theme switcher")}
              className={`mt-3 flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#2c3658] transition-colors hover:bg-[#f4f6fc] ${FOCUS_RING}`}
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4.5 w-4.5 text-amber-500">
                <circle cx="10" cy="10" r="3.5" fill="currentColor" />
                <path d="M10 2.5v1.75M10 15.75v1.75M2.5 10h1.75M15.75 10h1.75M4.7 4.7l1.25 1.25M14.05 14.05l1.25 1.25M15.3 4.7l-1.25 1.25M5.95 14.05L4.7 15.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <span>Light</span>
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4 text-[#64748b]">
                <path d="M4.5 6.25 8 9.75l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main workspace column */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Decorative lavender wave backdrop */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[340px] overflow-hidden">
          <div className="h-full w-full bg-gradient-to-b from-[#f3f5ff] via-[#f5f6fc] to-[#f5f6fc]" />
          <svg viewBox="0 0 1200 320" preserveAspectRatio="none" className="hidden h-[280px] w-full lg:block">
            <path d="M420 320 C560 220, 660 80, 960 24 C1070 4, 1145 0, 1200 0 L1200 320 Z" fill="#e9eeff" fillOpacity="0.65" />
            <path d="M640 320 C780 230, 880 120, 1200 85 L1200 320 Z" fill="#dfe7ff" fillOpacity="0.45" />
          </svg>
        </div>

        {/* Mobile top bar (NO hamburger button per mobile mockup) */}
        <div className="sticky top-0 z-30 flex min-h-[58px] items-center justify-between border-b border-[#e8ecf4]/70 bg-[#f7f8fd]/95 px-4 backdrop-blur-sm lg:hidden">
          <BrandMark />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => showPreviewNotice("Notifications")}
              aria-label="Notifications"
              className={`relative flex h-11 w-11 items-center justify-center rounded-full text-[#1f294a] hover:bg-white/80 ${FOCUS_RING}`}
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                <path d="M12 3a6 6 0 0 0-6 6v3.6l-1.4 2.8A1 1 0 0 0 5.5 17h13a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6Zm-2 16a2 2 0 1 0 4 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span aria-hidden="true" className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#f7f8fd]" />
            </button>

            <button
              type="button"
              onClick={() => showPreviewNotice("Account menu")}
              aria-label="Account menu"
              className={`flex min-h-[44px] items-center gap-1 rounded-full pl-1 pr-0.5 hover:bg-white/80 ${FOCUS_RING}`}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#2b64ff] to-[#7c56ff] text-xs font-semibold text-white shadow-[0_4px_12px_-4px_rgba(67,86,246,0.45)]">
                U
              </span>
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 text-[#49557a]">
                <path d="M4.5 6.25 8 9.75l3.5-3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        <main className="relative z-10 mx-auto w-full max-w-[1160px] flex-1 px-4 pb-24 pt-2 sm:px-6 lg:px-10 lg:pb-12 lg:pt-4">
          {/* Desktop top-right utility cluster (unchanged, clear of buildings) */}
          <div className="relative z-20 hidden items-center justify-end gap-2 lg:flex">
            <button
              type="button"
              onClick={() => showPreviewNotice("Notifications")}
              aria-label="Notifications"
              className={`relative flex h-11 w-11 items-center justify-center rounded-full text-[#374263] transition-colors hover:bg-white/80 ${FOCUS_RING}`}
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                <path d="M12 3a6 6 0 0 0-6 6v3.6l-1.4 2.8A1 1 0 0 0 5.5 17h13a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6Zm-2 16a2 2 0 1 0 4 0" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span aria-hidden="true" className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#f5f6fc]" />
            </button>

            <button
              type="button"
              onClick={() => showPreviewNotice("Account menu")}
              aria-label="Account menu"
              className={`flex min-h-[44px] items-center gap-1.5 rounded-full pl-1 pr-2 transition-colors hover:bg-white/80 ${FOCUS_RING}`}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#2b64ff] to-[#7c56ff] text-sm font-semibold text-white shadow-[0_6px_14px_-4px_rgba(67,86,246,0.4)]">
                U
              </span>
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4 text-[#49557a]">
                <path d="M4.5 6.25 8 9.75l3.5-3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          {/* Hero header: centered illustration on < lg, right-aligned illustration on lg+ */}
          <header className="relative pb-4 lg:mt-1 lg:flex lg:min-h-[164px] lg:flex-col lg:justify-end lg:pb-7 lg:pr-[370px] xl:pr-[410px]">
            <div className="relative mb-1 flex justify-center lg:hidden">
              <Image
                src="/buildings-hero.png"
                alt=""
                aria-hidden="true"
                width={1774}
                height={887}
                preload
                sizes="300px"
                className="pointer-events-none h-auto w-[260px] select-none sm:w-[300px]"
              />
            </div>

            <div className="relative z-10 min-w-0">
              <span className="hidden items-center gap-1.5 rounded-full bg-[#e6ecff] px-3 py-1 text-xs font-semibold text-[#2949cf] lg:inline-flex">
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4">
                  <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M4.75 9.75 7 7.5l1.6 1.6L11.25 6.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Discover Businesses</span>
              </span>
              <h1 className="text-[30px] font-bold leading-[1.12] tracking-[-0.03em] text-[#0c1438] lg:mt-3 lg:text-[44px]">
                Company Search
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#49557a] lg:mt-2 lg:text-[15px]">
                Search by current name, former name, or CIN across {companies.length}{" "}
                <span className="lg:hidden">records.</span>
                <span className="hidden lg:inline">sample records.</span>
              </p>
            </div>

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

          {/* Search controls: open stacked controls on < lg, elevated white card on lg+ */}
          <section
            aria-label="Search and filters"
            className="relative z-20 rounded-none border-0 bg-transparent p-0 shadow-none lg:rounded-2xl lg:border lg:border-[#e6ebf5] lg:bg-white lg:p-6 lg:shadow-[0_14px_40px_-14px_rgba(37,56,120,0.14)]"
          >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (isWaitingForSearch) {
                  commitQueryNow(typedQuery);
                }
                resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 lg:mb-2">
                  <label
                    htmlFor="company-search"
                    className="sr-only lg:not-sr-only lg:flex lg:items-center lg:gap-2 lg:text-[15px] lg:font-bold lg:text-[#0c1438]"
                  >
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-[18px] w-[18px] text-[#2855f5]">
                      <circle cx="9" cy="9" r="5.75" stroke="currentColor" strokeWidth="1.9" />
                      <path d="M13.25 13.25L17 17" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                    </svg>
                    <span>Search Companies</span>
                  </label>
                  <span className="hidden items-center gap-1.5 text-xs text-[#4e597c] lg:inline-flex">
                    <span>Press</span>
                    <kbd className="rounded-md border border-[#d6dced] bg-[#f8f9fd] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#2c3658]">
                      /
                    </kbd>
                    <span>to focus</span>
                  </span>
                </div>

                <div className="relative">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="none"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#2855f5] lg:text-[#64748b]"
                  >
                    <circle cx="9" cy="9" r="5.75" stroke="currentColor" strokeWidth="1.85" />
                    <path d="M13.25 13.25L17 17" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
                  </svg>

                  <input
                    ref={inputRef}
                    id="company-search"
                    type="search"
                    value={typedQuery}
                    onChange={(event) => handleTypedQueryChange(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && typedQuery.length > 0) {
                        event.preventDefault();
                        commitQueryNow("");
                      }
                    }}
                    placeholder="Name, former name, or CIN"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="search"
                    className={`min-h-[48px] w-full min-w-0 rounded-2xl border border-[#e3e8f5] bg-white py-2.5 pl-11 pr-12 text-base text-[#0c1438] shadow-[0_6px_20px_-10px_rgba(37,56,120,0.14)] placeholder:text-[#64748b] transition-colors hover:border-[#c3cee6] focus:border-[#3457f5] lg:rounded-xl lg:border-[#dde3f0] lg:shadow-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden ${FOCUS_RING}`}
                  />

                  {typedQuery.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { commitQueryNow(""); inputRef.current?.focus(); }}
                      aria-label="Clear search"
                      className={`absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[#4e597c] transition-colors hover:bg-[#f1f4fc] hover:text-[#0c1438] ${FOCUS_RING}`}
                    >
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
                        <path d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 lg:mt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end lg:gap-4">
                <div className="min-w-0">
                  <label
                    id="state-filter-label"
                    htmlFor="state-filter"
                    className="sr-only lg:not-sr-only lg:mb-1.5 lg:flex lg:items-center lg:gap-1.5 lg:text-sm lg:font-semibold lg:text-[#1a2240]"
                  >
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 text-[#4e597c]">
                      <path d="M3.5 17V5.5L9.5 3v14M9.5 8h6.5v9M2 17h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>State</span>
                  </label>
                  <FilterDropdown
                    id="state-filter"
                    labelId="state-filter-label"
                    listboxId="state-filter-listbox"
                    value={stateFilter}
                    options={stateOptions}
                    isOpen={openDropdown === "state"}
                    kind="state"
                    onOpenChange={(open) => {
                      setOpenDropdown(open ? "state" : null);
                      if (open) setOpenMenuCin(null);
                    }}
                    onSelect={updateStateFilter}
                  />
                </div>

                <div className="min-w-0">
                  <label
                    id="status-filter-label"
                    htmlFor="status-filter"
                    className="sr-only lg:not-sr-only lg:mb-1.5 lg:flex lg:items-center lg:gap-1.5 lg:text-sm lg:font-semibold lg:text-[#1a2240]"
                  >
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 text-[#4e597c]">
                      <path d="M4 16v-4.5M10 16V8M16 16V4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <span>Status</span>
                  </label>
                  <FilterDropdown
                    id="status-filter"
                    labelId="status-filter-label"
                    listboxId="status-filter-listbox"
                    value={statusFilter}
                    options={statusOptions}
                    isOpen={openDropdown === "status"}
                    kind="status"
                    onOpenChange={(open) => {
                      setOpenDropdown(open ? "status" : null);
                      if (open) setOpenMenuCin(null);
                    }}
                    onSelect={updateStatusFilter}
                  />
                </div>

                <button
                  type="submit"
                  className={`col-span-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2864ff] via-[#4556ff] to-[#7d4dff] px-7 text-[15px] font-semibold text-white shadow-[0_8px_20px_-6px_rgba(67,86,246,0.5)] transition-opacity hover:opacity-95 lg:col-span-1 lg:min-h-[46px] lg:w-auto lg:rounded-xl ${FOCUS_RING}`}
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-[18px] w-[18px]">
                    <circle cx="9" cy="9" r="5.75" stroke="currentColor" strokeWidth="2" />
                    <path d="M13.25 13.25L17 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <span>Search</span>
                </button>
              </div>
            </form>
          </section>

          {/* Dismissible preview/clipboard notice (floating above bottom bar on < lg, inline on lg+) */}
          {notice && (
            <div
              role="status"
              className="fixed inset-x-3 bottom-[72px] z-40 flex items-center justify-between gap-3 rounded-xl border border-[#d6def8] bg-[#eef2ff] px-4 py-2 text-sm text-[#1a2861] shadow-[0_10px_28px_-8px_rgba(12,20,56,0.22)] lg:static lg:inset-auto lg:mt-4 lg:shadow-none"
            >
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notice"
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#2949cf] transition-colors hover:bg-[#dce3ff] ${FOCUS_RING}`}
              >
                <svg viewBox="0 0 20 20" fill="none" className="h-4.5 w-4.5">
                  <path d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          )}

          {/* First visit examples: compact expandable row on < lg, all 3 visible on lg+ */}
          {isFirstVisit && (
            <section aria-label="Example searches" className="mt-4">
              {/* Mobile */}
              <div className="lg:hidden">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-sm text-[#49557a]">Try:</span>
                    <button
                      type="button"
                      onClick={() => commitQueryNow(EXAMPLE_SEARCHES[0].label)}
                      className={`min-h-[44px] max-w-full rounded-full bg-[#e6ecff] px-3.5 py-2 text-left text-sm font-medium text-[#1c2b66] transition-colors hover:bg-[#dce3ff] break-words [overflow-wrap:anywhere] ${FOCUS_RING}`}
                    >
                      {EXAMPLE_SEARCHES[0].label}
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-expanded={showAllExamples}
                    onClick={() => setShowAllExamples((current) => !current)}
                    className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg px-1 text-sm font-semibold text-[#2949cf] hover:text-[#1d39b0] ${FOCUS_RING}`}
                  >
                    {showAllExamples ? "Show less" : "View All →"}
                  </button>
                </div>

                {showAllExamples && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {EXAMPLE_SEARCHES.slice(1).map((example) => (
                      <button
                        key={example.label}
                        type="button"
                        onClick={() => commitQueryNow(example.label)}
                        className={`min-h-[44px] max-w-full rounded-full bg-[#e6ecff] px-3.5 py-2 text-left text-sm font-medium text-[#1c2b66] transition-colors hover:bg-[#dce3ff] break-words [overflow-wrap:anywhere] ${FOCUS_RING} ${
                          example.mono ? "font-mono text-[13px] tabular-nums" : ""
                        }`}
                      >
                        {example.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Desktop (unchanged) */}
              <div className="hidden lg:flex lg:flex-wrap lg:items-center lg:gap-2.5">
                <p className="text-sm text-[#49557a]">Try an example:</p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_SEARCHES.map((example) => (
                    <button
                      key={example.label}
                      type="button"
                      onClick={() => commitQueryNow(example.label)}
                      className={`min-h-[44px] max-w-full rounded-full bg-[#e9edff] px-4 py-2 text-left text-sm font-medium text-[#1a2861] transition-colors hover:bg-[#dce3ff] break-words [overflow-wrap:anywhere] ${FOCUS_RING} ${
                        example.mono ? "font-mono text-[13px] tabular-nums" : ""
                      }`}
                    >
                      {example.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Results section */}
          <section ref={resultsRef} aria-label="Search results" className="relative z-10 mt-4 min-w-0 scroll-mt-[72px] lg:mt-6 lg:scroll-mt-6">
            {/* Results toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 md:flex-nowrap">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <p
                  aria-live="polite"
                  aria-atomic="true"
                  className="min-w-0 break-words text-sm font-medium text-[#49557a] [overflow-wrap:anywhere] lg:text-[15px] lg:font-semibold lg:text-[#0c1438]"
                >
                  {resultSummary}
                </p>

                {hasFilters && hiddenByFilters === 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={`min-h-[44px] shrink-0 rounded-xl border border-[#dde3f0] bg-white px-3.5 text-sm font-medium text-[#1a2861] transition-colors hover:border-[#3457f5] hover:bg-[#eef2ff] ${FOCUS_RING}`}
                  >
                    Clear filters
                  </button>
                )}
              </div>

              <div className="flex flex-nowrap items-center justify-end gap-2 sm:shrink-0 sm:gap-2.5">
                <div className="flex min-w-0 items-center sm:gap-2">
                  <label htmlFor="sort-select" className="whitespace-nowrap text-sm text-[#49557a]">
                    <span className="sr-only sm:not-sr-only">Sort by:</span>
                  </label>
                  <div className="relative min-w-0">
                    <select
                      id="sort-select"
                      value={sortBy}
                      onChange={(event) => updateSort(event.target.value as SortOption)}
                      className={`min-h-[44px] appearance-none rounded-xl border border-[#e3e8f5] bg-white pl-3 pr-8 text-base font-medium text-[#0c1438] transition-colors hover:border-[#c3cee6] focus:border-[#3457f5] lg:border-[#dde3f0] lg:pl-3.5 lg:pr-9 ${FOCUS_RING}`}
                    >
                      {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#49557a] lg:right-3">
                      <path d="M4.25 6.25 8 10l3.75-3.75" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </div>

                {/* View toggle hidden on < sm where mobile shows floating stacked cards */}
                <div role="group" aria-label="View mode" className="hidden items-center gap-1.5 sm:flex">
                  <button
                    type="button"
                    aria-label="List view"
                    aria-pressed={viewMode === "list"}
                    onClick={() => setViewMode("list")}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${FOCUS_RING} ${
                      viewMode === "list"
                        ? "bg-[#2b5fff] text-white shadow-[0_6px_14px_-4px_rgba(43,95,255,0.45)]"
                        : "border border-[#dde3f0] bg-white text-[#334155] hover:border-[#c3cee6] hover:bg-[#f8f9fd]"
                    }`}
                  >
                    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5">
                      <path d="M7 5.5h9M7 10h9M7 14.5h9M4 5.5h.01M4 10h.01M4 14.5h.01" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="Grid view"
                    aria-pressed={viewMode === "grid"}
                    onClick={() => setViewMode("grid")}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${FOCUS_RING} ${
                      viewMode === "grid"
                        ? "bg-[#2b5fff] text-white shadow-[0_6px_14px_-4px_rgba(43,95,255,0.45)]"
                        : "border border-[#dde3f0] bg-white text-[#334155] hover:border-[#c3cee6] hover:bg-[#f8f9fd]"
                    }`}
                  >
                    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5">
                      <rect x="3.5" y="3.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
                      <rect x="11.5" y="3.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
                      <rect x="3.5" y="11.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
                      <rect x="11.5" y="11.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            {/* Hidden-by-filters amber banner */}
            {hiddenByFilters > 0 && !showSearchingEmpty && (
              <div
                role="status"
                className="mt-3 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 text-sm text-amber-950">
                  <span className="font-semibold">{hiddenLabel}</span>
                  {activeFilterLabels.length > 0 && (
                    <span className="text-amber-900"> ({activeFilterLabels.join(", ")})</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={clearFilters}
                  className={`min-h-[44px] shrink-0 self-start rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-950 transition-colors hover:bg-amber-100 sm:self-auto ${FOCUS_RING}`}
                >
                  Clear filters
                </button>
              </div>
            )}

            {/* Empty states vs Results */}
            {sortedResults.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-[#e6ebf5] bg-white px-5 py-8 shadow-[0_8px_28px_-12px_rgba(37,56,120,0.08)] sm:px-6 lg:mt-4">
                {isWaitingForSearch ? (
                  <div role="status" className="flex items-center gap-3 text-sm font-medium text-[#49557a]">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#3457f5]"
                    />
                    <span>Searching…</span>
                  </div>
                ) : hiddenByFilters > 0 ? (
                  <>
                    <h2 className="text-base font-bold text-[#0c1438]">
                      Matches are hidden by your active {filterNoun}
                    </h2>
                    <p className="mt-1.5 min-w-0 break-words text-sm text-[#49557a] [overflow-wrap:anywhere]">
                      {hiddenByFilters === 1
                        ? `1 company matches ${quotedQuery}, but it is excluded by the active ${filterNoun} (${activeFilterLabels.join(", ")}). Clear filters to view it.`
                        : `${hiddenByFilters} companies match ${quotedQuery}, but they are excluded by the active ${filterNoun} (${activeFilterLabels.join(", ")}). Clear filters to view them.`}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={clearFilters}
                        className={`min-h-[44px] rounded-xl bg-gradient-to-r from-[#2864ff] to-[#6853ff] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(67,86,246,0.45)] transition-opacity hover:opacity-95 ${FOCUS_RING}`}
                      >
                        Clear filters
                      </button>
                      <button
                        type="button"
                        onClick={resetAll}
                        className={`min-h-[44px] rounded-xl border border-[#dde3f0] bg-white px-4 py-2.5 text-sm font-medium text-[#1a2240] transition-colors hover:border-[#3457f5] hover:bg-[#eef2ff] ${FOCUS_RING}`}
                      >
                        Reset search and filters
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <h2 className="text-base font-bold text-[#0c1438]">
                      No matching companies found
                    </h2>
                    <p className="mt-1.5 min-w-0 break-words text-sm text-[#49557a] [overflow-wrap:anywhere]">
                      {trimmedSearchQuery
                        ? `We could not find any company matching ${quotedQuery}${hasFilters ? ` with the selected filters (${activeFilterLabels.join(", ")}).` : "."}`
                        : "No companies match the selected State and Status filters."}
                    </p>
                    <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-[#2c3658]">
                      <li>Check the spelling of the company name.</li>
                      <li>
                        Try fewer words, or drop <span className="font-semibold">Private Limited</span> or{" "}
                        <span className="font-semibold">Limited</span>.
                      </li>
                      <li>Search using the 21-character CIN if you have it.</li>
                      {hasFilters && <li>Clear the State or Status filter to check all records.</li>}
                    </ul>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={resetAll}
                        className={`min-h-[44px] rounded-xl bg-gradient-to-r from-[#2864ff] to-[#6853ff] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(67,86,246,0.45)] transition-opacity hover:opacity-95 ${FOCUS_RING}`}
                      >
                        Reset search and filters
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                {viewMode === "list" ? (
                  <div className="mt-3 lg:mt-4 lg:rounded-2xl lg:border lg:border-[#e6ebf5] lg:bg-white lg:shadow-[0_8px_28px_-12px_rgba(37,56,120,0.08)]">
                    <div
                      aria-hidden="true"
                      className="hidden rounded-t-2xl border-b border-[#edf1f8] bg-[#fafbfe] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4e597c] lg:grid lg:grid-cols-[minmax(0,1fr)_9.5rem_12.5rem_2.75rem] lg:items-center lg:gap-3 xl:grid-cols-[minmax(0,1fr)_11rem_16.5rem_2.75rem] xl:gap-4"
                    >
                      <div>Company &amp; CIN</div>
                      <div>State &amp; status</div>
                      <div className="grid grid-cols-2 gap-3 xl:gap-4">
                        <div>Incorporated</div>
                        <div>Paid-up capital</div>
                      </div>
                      <div />
                    </div>

                    <ul className="space-y-3 lg:space-y-0 lg:divide-y lg:divide-[#edf1f8]">
                      {visibleResults.map((item) => {
                        const { company } = item;
                        const statusStyle = STATUS_STYLES[company.status] ?? DEFAULT_STATUS_STYLE;
                        const monogramStyle = getMonogramStyle(company.name);

                        return (
                          <li
                            key={company.company_number}
                            className="min-w-0 rounded-2xl border border-[#e6ebf5] bg-white p-3.5 shadow-[0_6px_20px_-10px_rgba(37,56,120,0.1)] transition-colors lg:rounded-none lg:border-0 lg:bg-transparent lg:px-6 lg:py-4 lg:shadow-none lg:last:rounded-b-2xl lg:hover:bg-[#fafbfe]"
                          >
                            <div className="grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-x-1.5 lg:grid-cols-[minmax(0,1fr)_9.5rem_12.5rem_2.75rem] lg:gap-3 xl:grid-cols-[minmax(0,1fr)_11rem_16.5rem_2.75rem] xl:gap-4">
                              {/* Company & CIN */}
                              <div className="col-start-1 row-start-1 flex min-w-0 items-start gap-3 lg:items-center lg:gap-3.5">
                                <span
                                  aria-hidden="true"
                                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold ${monogramStyle}`}
                                >
                                  {getMonogramInitial(company.name)}
                                </span>
                                <div className="min-w-0">
                                  <h2 className="min-w-0 break-words text-[15px] font-semibold leading-snug text-[#0c1438] [overflow-wrap:anywhere]">
                                    {company.name}
                                  </h2>
                                  {item.oldName && (
                                    <p className="mt-0.5 min-w-0 break-words text-xs text-[#4e597c] [overflow-wrap:anywhere]">
                                      <span className="font-semibold text-[#2c3658]">Formerly:</span>{" "}
                                      {item.oldName}
                                    </p>
                                  )}
                                  <p className="mt-0.5 min-w-0 break-words font-mono text-[12.5px] tracking-tight text-[#4e597c] tabular-nums [overflow-wrap:anywhere] lg:text-[13px]">
                                    {company.company_number}
                                  </p>
                                </div>
                              </div>

                              {/* Status pill (below CIN on mobile) + State & status column (desktop) */}
                              <div className="col-start-1 row-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 pl-[56px] pt-1.5 lg:col-start-2 lg:row-start-1 lg:flex-col lg:items-start lg:gap-1.5 lg:pl-0 lg:pt-0">
                                <span className="hidden min-w-0 break-words text-sm text-[#1a2240] [overflow-wrap:anywhere] lg:inline">
                                  {company.state}
                                </span>
                                <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 ${statusStyle.badge}`}>
                                  <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusStyle.dot}`} />
                                  <span>{company.status}</span>
                                </span>
                              </div>

                              {/* Compact metadata line on mobile; Incorporated & Capital columns on desktop */}
                              <div className="col-start-1 row-start-3 min-w-0 pl-[56px] pt-1 lg:col-start-3 lg:row-start-1 lg:pl-0 lg:pt-0">
                                <dl className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#546082] tabular-nums lg:grid lg:grid-cols-2 lg:gap-3 lg:text-sm xl:gap-4">
                                  <div className="flex items-center gap-1.5 lg:hidden">
                                    <dt className="sr-only">State</dt>
                                    <dd>{company.state}</dd>
                                    <span aria-hidden="true">·</span>
                                  </div>
                                  <div className="min-w-0">
                                    <dt className="sr-only">Incorporated</dt>
                                    <dd className="lg:text-[#1a2240]">{formatDate(company.incorporated)}</dd>
                                  </div>
                                  <div className="flex min-w-0 items-center gap-1.5">
                                    <span aria-hidden="true" className="lg:hidden">·</span>
                                    <dt className="sr-only">Paid-up capital</dt>
                                    <dd
                                      title={formatExactINR(company.paid_up_capital_inr)}
                                      className="font-medium text-[#3c486b] lg:font-semibold lg:text-[#0c1438]"
                                    >
                                      {formatCapitalINR(company.paid_up_capital_inr)}
                                    </dd>
                                  </div>
                                </dl>
                              </div>

                              {/* Single row action menu: blue chevron on < lg, circular ⋮ on lg+ */}
                              <div className="col-start-2 row-span-3 row-start-1 self-center lg:col-start-4 lg:row-span-1">
                                <RowActionMenu
                                  company={company}
                                  mobileChevron
                                  isOpen={openMenuCin === company.company_number}
                                  onToggle={() => {
                                    setOpenDropdown(null);
                                    setOpenMenuCin((current) =>
                                      current === company.company_number ? null : company.company_number
                                    );
                                  }}
                                  onClose={() => setOpenMenuCin(null)}
                                  onCopyCin={() => copyText(company.company_number, "CIN")}
                                  onCopyName={() => copyText(company.name, "name")}
                                  onSearchExact={() => { commitQueryNow(company.name); inputRef.current?.focus(); }}
                                />
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  <ul className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:mt-4">
                    {visibleResults.map((item) => {
                      const { company } = item;
                      const statusStyle = STATUS_STYLES[company.status] ?? DEFAULT_STATUS_STYLE;
                      const monogramStyle = getMonogramStyle(company.name);

                      return (
                        <li
                          key={company.company_number}
                          className="min-w-0 rounded-2xl border border-[#e6ebf5] bg-white p-5 shadow-[0_8px_24px_-12px_rgba(37,56,120,0.09)] transition-shadow hover:shadow-[0_14px_30px_-14px_rgba(37,56,120,0.16)]"
                        >
                          <div className="flex items-start gap-3">
                            <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold ${monogramStyle}`}>
                              {getMonogramInitial(company.name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <h2 className="min-w-0 break-words text-[15px] font-semibold leading-snug text-[#0c1438] [overflow-wrap:anywhere]">
                                {company.name}
                              </h2>
                              {item.oldName && (
                                <p className="mt-0.5 min-w-0 break-words text-xs text-[#4e597c] [overflow-wrap:anywhere]">
                                  <span className="font-semibold text-[#2c3658]">Formerly:</span>{" "}
                                  {item.oldName}
                                </p>
                              )}
                              <p className="mt-1 min-w-0 break-words font-mono text-[13px] tracking-tight text-[#4e597c] tabular-nums [overflow-wrap:anywhere]">
                                {company.company_number}
                              </p>
                            </div>
                            <RowActionMenu
                              company={company}
                              isOpen={openMenuCin === company.company_number}
                              onToggle={() => {
                                setOpenDropdown(null);
                                setOpenMenuCin((current) =>
                                  current === company.company_number ? null : company.company_number
                                );
                              }}
                              onClose={() => setOpenMenuCin(null)}
                              onCopyCin={() => copyText(company.company_number, "CIN")}
                              onCopyName={() => copyText(company.name, "name")}
                              onSearchExact={() => { commitQueryNow(company.name); inputRef.current?.focus(); }}
                            />
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                            <span className="min-w-0 break-words text-sm text-[#1a2240] [overflow-wrap:anywhere]">
                              {company.state}
                            </span>
                            <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 ${statusStyle.badge}`}>
                              <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusStyle.dot}`} />
                              <span>{company.status}</span>
                            </span>
                          </div>

                          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#edf1f8] pt-3.5">
                            <div className="min-w-0">
                              <dt className="text-xs font-medium text-[#4e597c]">Incorporated</dt>
                              <dd className="mt-0.5 text-sm font-medium text-[#1a2240] tabular-nums">
                                {formatDate(company.incorporated)}
                              </dd>
                            </div>
                            <div className="min-w-0 text-right">
                              <dt className="text-xs font-medium text-[#4e597c]">Paid-up capital</dt>
                              <dd
                                title={formatExactINR(company.paid_up_capital_inr)}
                                className="mt-0.5 text-sm font-semibold text-[#0c1438] tabular-nums"
                              >
                                {formatCapitalINR(company.paid_up_capital_inr)}
                              </dd>
                            </div>
                          </dl>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {totalPages > 1 && (
                  <nav
                    aria-label="Pagination"
                    className="mt-5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <p className="min-w-0 text-sm text-[#49557a] tabular-nums">
                      <span className="font-semibold text-[#0c1438]">
                        {rangeStart}–{rangeEnd}
                      </span>{" "}
                      of {sortedResults.length}
                      <span className="hidden text-[#64748b] sm:inline">
                        {" "}
                        · Page {currentPage} of {totalPages}
                      </span>
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => goToPage(currentPage - 1)}
                        className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#dde3f0] bg-white px-4 py-2 text-sm font-semibold text-[#1a2861] shadow-[0_4px_14px_-6px_rgba(37,56,120,0.12)] transition-colors hover:border-[#3457f5] hover:bg-[#eef2ff] disabled:cursor-not-allowed disabled:border-[#e6ebf5] disabled:bg-[#f4f6fc] disabled:text-[#6e7999] disabled:shadow-none ${FOCUS_RING}`}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => goToPage(currentPage + 1)}
                        className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#dde3f0] bg-white px-4 py-2 text-sm font-semibold text-[#1a2861] shadow-[0_4px_14px_-6px_rgba(37,56,120,0.12)] transition-colors hover:border-[#3457f5] hover:bg-[#eef2ff] disabled:cursor-not-allowed disabled:border-[#e6ebf5] disabled:bg-[#f4f6fc] disabled:text-[#6e7999] disabled:shadow-none ${FOCUS_RING}`}
                      >
                        Next
                      </button>
                    </div>
                  </nav>
                )}
              </>
            )}
          </section>
        </main>

        {/* Fixed mobile bottom navigation bar (< lg) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#e6ebf5] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
        >
          {MOBILE_NAV_ITEMS.map((item) => {
            const isActive = item.id === "search";
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => { if (!isActive) showPreviewNotice(item.label); }}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-[11px] transition-colors ${FOCUS_RING} ${
                  isActive
                    ? "font-semibold text-[#2555f5]"
                    : "font-medium text-[#4e597c] hover:text-[#0c1438]"
                }`}
              >
                <NavIcon id={item.id} className="h-5 w-5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
