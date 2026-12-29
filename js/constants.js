// js/constants.js
// Shared lists and labels used by the UI. Change categories here in one place.

export const EXPENSE_CATEGORIES = [
  "Food",
  "Transport",
  "Bills",
  "Snacks",
  "Shopping",
  "Load",
  "Health",
  "Other",
];

export const ALLOWANCE_CATEGORIES = [
  "Allowance",
  "Extra",
  "Gift",
  "Other",
];

export const CATEGORY_ICONS = {
  Food: "🍔",
  Transport: "🚌",
  Bills: "🧾",
  Snacks: "☕",
  Shopping: "🛍️",
  Load: "📱",
  Health: "💊",
  Allowance: "💰",
  Extra: "✨",
  Gift: "🎁",
  Other: "📦",
};

export function iconFor(category) {
  return CATEGORY_ICONS[category] || "📦";
}
