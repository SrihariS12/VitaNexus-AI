const unitPattern = /^(?:[a-zµμ%°]|\/[a-zµμ]|10[\^*][+-]?\d)[a-zµμ%°\d^./×*·()−²³+-]{0,39}$/i;

export function isValidUnit(unit) {
  return typeof unit === 'string' && unitPattern.test(unit.trim()) &&
    !/^(?:n\/?a|none|unknown|missing|units?|not|printed|pending|undefined|null|unclear)$/i.test(unit.trim());
}

export function classifyResult(row) {
  const { value, unit, low, high, uncertain } = row;
  if (
    uncertain || !Number.isFinite(value) || !isValidUnit(unit) ||
    (low != null && !Number.isFinite(low)) || (high != null && !Number.isFinite(high)) ||
    (low == null && high == null) || (low != null && high != null && low > high)
  ) return 'unknown';
  if (low != null && value < low) return 'low';
  if (high != null && value > high) return 'high';
  return 'in-range';
}
