import { describe, it, expect } from "vitest";
import Ginti, { format } from "../src/index.js";

describe("ginti", () => {
  it("formats number compact", () => {
    const s = format(15300, { notation: "compact" });
    expect(s).toMatch(/15\.?3?k/i);
  });

  it("formats currency (EUR, de)", () => {
    const s = format(1234.56, { style: "currency", currency: "EUR", locale: "de" });
    expect(s).toMatch(/1\.234,56|1.234,56|€|EUR/);
  });

  it("formats percent", () => {
    const s = format(0.237, { style: "percent", maxFractionDigits: 1 });
    expect(s).toMatch(/23\.7%|23,7%/);
  });

  it("formats SI units", () => {
    const s = Ginti.si(0.0012, "m");
    expect(s).toMatch(/1\.2 mm|1,2 mm/);
  });

  it("formats bytes (binary IEC)", () => {
    const s = Ginti.bytes(1536, { base: 2, iec: true, decimals: 0 });
    expect(s).toMatch(/2 KiB/);
  });

  it("formats duration", () => {
    const s = Ginti.duration(90061); // ~1m 30s
    expect(s).toMatch(/1 minute 30 seconds|1 minute 30 second/);
  });
});
