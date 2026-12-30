import { SegmentedControl } from "@/components/Choice";
import {
  NO_ACCESS,
  areasFor,
  fullAccessFor,
  viewAccessFor,
  type AccessLevel,
  type AccessMap,
  type FirmType,
} from "@/lib/access";

const LEVEL_OPTIONS: { value: AccessLevel; label: string }[] = [
  { value: "none", label: "No access" },
  { value: "view", label: "View only" },
  { value: "full", label: "Full" },
];

/**
 * The account owner's choice of what a broker can use (2026-11-17): No access, View only or Full
 * for each area, with shortcuts for all of one level. Areas with nothing to change offer View at most.
 */
export function AccessGrid({
  value,
  onChange,
  firmType = "broker",
}: {
  value: AccessMap;
  onChange: (next: AccessMap) => void;
  /** A brokerage's areas, or an underwriter organisation's desk areas (2026-11-18). */
  firmType?: FirmType;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="text-xs font-medium text-slate-700">What they can use</legend>
        <span className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="text-slate-500">Set all to:</span>
          {(
            [
              ["Full", fullAccessFor(firmType)],
              ["View only", viewAccessFor(firmType)],
              ["No access", NO_ACCESS],
            ] as const
          ).map(([label, map]) => (
            <button
              key={label}
              type="button"
              onClick={() => onChange({ ...map })}
              className="rounded px-1.5 py-0.5 font-medium text-accent-text hover:bg-sky-50"
            >
              {label}
            </button>
          ))}
        </span>
      </div>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {areasFor(firmType).map((area) => (
          <li
            key={area.key}
            className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-900">{area.label}</span>
              <span className="block text-[11px] text-slate-500">{area.description}</span>
            </span>
            <SegmentedControl<AccessLevel>
              label={`${area.label} access`}
              value={value[area.key] ?? "none"}
              onValueChange={(level) => onChange({ ...value, [area.key]: level })}
              options={LEVEL_OPTIONS.map((o) => ({
                ...o,
                disabled: area.readOnly && o.value === "full",
              }))}
              className="shrink-0"
            />
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
