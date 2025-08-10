import { SI_PREFIXES, IEC_PREFIXES } from "./units.js";

/**
 * @typedef {"number" | "si" | "bytes" | "currency" | "percent" | "duration"} Style
 */

/**
 * @typedef {Object} FormatOptions
 * @property {Style} [style="number"]
 * @property {string} [locale]
 * @property {number} [decimals]
 * @property {number} [minFractionDigits]
 * @property {number} [maxFractionDigits]
 * @property {"standard" | "compact"} [notation="standard"]
 * @property {string} [currency]
 * @property {string} [unit]        // when style="si", e.g. "W", "m"
 * @property {10 | 2} [base=10]     // 10 for SI, 2 for IEC-ish
 * @property {boolean} [iec=true]   // bytes: use KiB/MiB symbols if true
 * @property {"auto" | "never" | "always" | "exceptZero"} [signDisplay]
 */

/**
 * @typedef {Object} DurationOptions
 * @property {number} [maxUnits=2]
 * @property {"ms" | "s"} [smallestUnit="ms"]
 */

const DEFAULTS = {
  style: "number",
  notation: "standard",
  base: 10,
  iec: true
};

/** @param {number} n @param {FormatOptions} [opts] */
function numberFmt(n, opts = {}) {
  const locale = opts.locale ?? undefined;
  const nf = new Intl.NumberFormat(locale, {
    notation: opts.notation ?? DEFAULTS.notation,
    style: "decimal",
    minimumFractionDigits: (opts.decimals != null ? opts.decimals : opts.minFractionDigits),
    maximumFractionDigits: (opts.decimals != null ? opts.decimals : opts.maxFractionDigits),
    signDisplay: opts.signDisplay
  });
  return nf.format(n);
}

/** @param {number} n @param {FormatOptions} opts */
function currencyFmt(n, opts = {}) {
  const locale = opts.locale ?? undefined;
  if (!opts.currency) throw new Error("currency code is required for style=currency");
  const nf = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: opts.currency,
    minimumFractionDigits: (opts.decimals != null ? opts.decimals : opts.minFractionDigits),
    maximumFractionDigits: (opts.decimals != null ? opts.decimals : opts.maxFractionDigits),
    notation: opts.notation,
    signDisplay: opts.signDisplay
  });
  return nf.format(n);
}

/** @param {number} n @param {FormatOptions} opts */
function percentFmt(n, opts = {}) {
  const locale = opts.locale ?? undefined;
  const nf = new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits: (opts.decimals != null ? opts.decimals : opts.minFractionDigits),
    maximumFractionDigits: (opts.decimals != null ? opts.decimals : opts.maxFractionDigits),
    notation: opts.notation,
    signDisplay: opts.signDisplay
  });
  return nf.format(n);
}

function chooseSIPrefix(value, base) {
  if (value === 0) return { factor: 1, sym: "", p: 0 };
  const abs = Math.abs(value);
  if (base === 10) {
    const exp = Math.floor(Math.log10(abs) / 3) * 3;
    const minP = SI_PREFIXES[0].p;
    const maxP = SI_PREFIXES[SI_PREFIXES.length - 1].p;
    const bounded = Math.max(minP, Math.min(maxP, exp));
    const pref = SI_PREFIXES.find(p => p.p === bounded);
    return { factor: Math.pow(10, pref.p), sym: pref.sym, p: pref.p };
  } else {
    const exp = Math.floor(Math.log2(abs) / 10) * 10;
    const minP = IEC_PREFIXES[0].p;
    const maxP = IEC_PREFIXES[IEC_PREFIXES.length - 1].p;
    const bounded = Math.max(minP, Math.min(maxP, exp));
    const pref = IEC_PREFIXES.find(p => p.p === bounded);
    return { factor: Math.pow(2, pref.p), sym: pref.sym, p: pref.p };
  }
}

/** @param {number} value @param {string} [unit] @param {FormatOptions} [opts] */
function formatSI(value, unit = "", opts = {}) {
  const base = opts.base ?? DEFAULTS.base;
  const { factor, sym } = chooseSIPrefix(value, base);
  const scaled = value / factor;
  const num = numberFmt(scaled, opts);
  return unit ? `${num} ${sym}${unit}` : `${num} ${sym}`.trim();
}

/** @param {number} value @param {FormatOptions} [opts] */
function formatBytes(value, opts = {}) {
  const base = opts.base ?? 2; // default binary for bytes
  const iec = opts.iec ?? true;
  const { factor, sym } = chooseSIPrefix(value, base);
  const scaled = value / factor;

  // Decide unit symbol
  let unitSym;
  if (base === 2) {
    unitSym = iec ? `${sym}B` : ((sym ? sym.replace("Ki","K").replace("Mi","M").replace("Gi","G").replace("Ti","T").replace("Pi","P").replace("Ei","E").replace("Zi","Z").replace("Yi","Y") : "") + "B");
  } else {
    unitSym = `${sym}B`; // kB, MB…
  }

  const num = numberFmt(scaled, { ...opts, base });
  return `${num} ${unitSym}`.trim();
}

/** @param {number} ms @param {DurationOptions} [dOpts] @param {string} [locale] */
function formatDuration(ms, dOpts = {}, locale) {
  const smallest = dOpts.smallestUnit ?? "ms";
  const maxUnits = dOpts.maxUnits ?? 2;
  let remaining = Math.max(0, ms);

  const units = [
    ["day", 24 * 60 * 60 * 1000],
    ["hour", 60 * 60 * 1000],
    ["minute", 60 * 1000],
    ["second", 1000],
    ["ms", 1]
  ];

  const out = [];
  for (const [label, size] of units) {
    if (label === "ms" && smallest !== "ms") continue;
    const qty = Math.floor(remaining / size);
    if (qty > 0 || (label === "second" && smallest === "s" && out.length === 0)) {
      remaining -= qty * size;
      const nf = new Intl.NumberFormat(locale);
      const plural = label === "ms" ? "ms" : (qty === 1 ? label : `${label}s`);
      out.push(`${nf.format(qty)} ${plural}`);
    }
    if (out.length >= maxUnits) break;
  }
  return out.join(" ");
}

/**
 * Main formatter
 * @param {number} value
 * @param {FormatOptions} [options]
 * @param {DurationOptions} [dOptions] // only for style="duration"
 */
export function format(value, options = {}, dOptions) {
  const style = options.style ?? DEFAULTS.style;

  switch (style) {
    case "number":
      return numberFmt(value, options);
    case "currency":
      return currencyFmt(value, options);
    case "percent":
      return percentFmt(value, options);
    case "si":
      return formatSI(value, options.unit, options);
    case "bytes":
      return formatBytes(value, options);
    case "duration":
      return formatDuration(value, dOptions, options.locale);
    default:
      return numberFmt(value, options);
  }
}

// Named helpers + default namespace for UMD/global users
export const Ginti = {
  format,
  number: (v, o) => format(v, { ...(o || {}), style: "number" }),
  currency: (v, o) => format(v, { ...(o || {}), style: "currency" }),
  percent: (v, o) => format(v, { ...(o || {}), style: "percent" }),
  si: (v, unit, o) => format(v, { ...(o || {}), unit, style: "si" }),
  bytes: (v, o) => format(v, { ...(o || {}), style: "bytes" }),
  duration: (ms, dOpts, base) => format(ms, { ...(base || {}), style: "duration" }, dOpts)
};

export default Ginti;
