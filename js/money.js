// js/money.js
// Money helpers.
// RULE: store money as integer centavos (whole numbers), never as peso decimals.
// Why: JS decimals can be wrong (0.1 + 0.2 = 0.30000000000000004).
//      Whole numbers stay exact: 10 + 20 = 30 centavos = ₱0.30.

const MAX_CENTAVOS = 1_000_000_000_000; // ₱10 billion - generous sanity cap

const phpFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

// "125.50" (pesos from form) -> 12550 (centavos for storage)
export function pesoToCentavos(pesoValue) {
  if (typeof pesoValue !== "number" && typeof pesoValue !== "string") {
    throw new Error("Amount must be a valid number 0 or more.");
  }
  const value = typeof pesoValue === "string" ? pesoValue.trim() : pesoValue;
  if (value === "" || (typeof value === "string" && !/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value))) {
    throw new Error("Amount must be a valid number 0 or more.");
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Amount must be a valid number 0 or more.");
  }
  // Math.round fixes tiny float issues like 19.99 * 100
  const centavos = Math.round(amount * 100);
  if (!Number.isSafeInteger(centavos) || centavos > MAX_CENTAVOS) {
    throw new Error("Amount is too large.");
  }
  return centavos;
}

// 12550 -> "₱125.50" (en-PH format) for display
export function formatPeso(centavos) {
  if (!Number.isSafeInteger(centavos)) {
    throw new Error("Centavos must be a safe integer.");
  }
  return phpFormatter.format(centavos / 100);
}
