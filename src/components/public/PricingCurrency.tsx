"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Globe2 } from "lucide-react";

type CurrencyCode = string;
type CurrencyContextValue = { currency: CurrencyCode; setCurrency: (currency: CurrencyCode) => void; format: (amount: number) => string; rateDate: string | null; loading: boolean };
const CurrencyContext = createContext<CurrencyContextValue | null>(null);
const currencies: { code: CurrencyCode; label: string }[] = [
  ["USD", "US Dollar"], ["NGN", "Nigerian Naira"], ["GBP", "British Pound"], ["EUR", "Euro"],
  ["CAD", "Canadian Dollar"], ["AUD", "Australian Dollar"], ["GHS", "Ghanaian Cedi"], ["KES", "Kenyan Shilling"],
  ["ZAR", "South African Rand"], ["INR", "Indian Rupee"], ["JPY", "Japanese Yen"], ["CNY", "Chinese Yuan"],
  ["CHF", "Swiss Franc"], ["AED", "UAE Dirham"], ["SAR", "Saudi Riyal"], ["XOF", "West African CFA Franc"],
  ["XAF", "Central African CFA Franc"], ["BRL", "Brazilian Real"], ["MXN", "Mexican Peso"], ["NZD", "New Zealand Dollar"],
  ["SGD", "Singapore Dollar"], ["HKD", "Hong Kong Dollar"], ["SEK", "Swedish Krona"], ["NOK", "Norwegian Krone"],
  ["DKK", "Danish Krone"], ["PLN", "Polish Zloty"], ["TRY", "Turkish Lira"], ["EGP", "Egyptian Pound"],
  ["UGX", "Ugandan Shilling"], ["TZS", "Tanzanian Shilling"], ["RWF", "Rwandan Franc"], ["ZMW", "Zambian Kwacha"],
  ["SLL", "Sierra Leonean Leone"], ["PHP", "Philippine Peso"], ["IDR", "Indonesian Rupiah"], ["MYR", "Malaysian Ringgit"],
  ["THB", "Thai Baht"], ["KRW", "South Korean Won"], ["PKR", "Pakistani Rupee"],
].map(([code, name]) => ({ code, label: `${code} · ${name}` }));

export function PricingCurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [rates, setRates] = useState<Record<string, number>>({ USD: 1 });
  const [rateDate, setRateDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("https://open.er-api.com/v6/latest/USD")
      .then(response => { if (!response.ok) throw new Error("Exchange rates unavailable"); return response.json(); })
      .then(data => {
        if (!active || data.result !== "success" || !data.rates) return;
        setRates(data.rates);
        setRateDate(data.time_last_update_utc || null);
      })
      .catch(() => { if (active) setRateDate(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const value = useMemo<CurrencyContextValue>(() => ({
    currency, setCurrency, rateDate, loading,
    format: (amount: number) => {
      const converted = amount * (rates[currency] || 1);
      return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: currency === "NGN" || currency === "GHS" || currency === "KES" || currency === "INR" ? 0 : 2 }).format(converted);
    },
  }), [currency, rates, rateDate, loading]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function CurrencySelector() {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error("CurrencySelector must be used inside PricingCurrencyProvider");
  return <label className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-[11px] font-bold text-heading">
    <Globe2 size={15} className="text-brand" />
    <span className="sr-only">Display currency</span>
    <select aria-label="Display currency" value={context.currency} onChange={event => context.setCurrency(event.target.value as CurrencyCode)} className="max-w-[190px] bg-transparent outline-none">
      {currencies.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
    </select>
  </label>;
}

export function PriceAmount({ amount, className = "" }: { amount: number | null; className?: string }) {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error("PriceAmount must be used inside PricingCurrencyProvider");
  if (amount === null) return <span className={className}>Custom</span>;
  return <span className={className}>{context.format(amount)}</span>;
}

export function CurrencyRateNote() {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error("CurrencyRateNote must be used inside PricingCurrencyProvider");
  return <p className="text-[10px] leading-relaxed text-muted">{context.loading ? "Loading current exchange rates…" : context.currency === "USD" ? "Prices shown in USD." : context.rateDate ? "Approximate display conversion using the latest available reference rate. Your final checkout currency and amount will be confirmed before payment." : "Live exchange rates are unavailable right now; showing the base USD price."}</p>;
}
