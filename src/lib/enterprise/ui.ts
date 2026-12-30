export function divideDimensions(label: string): string {
  const map: Record<string, string> = {
    "Enterprise Command": "Command",
    "Property & Real Estate": "Property",
    "Construction & Infrastructure": "Construction",
    "Finance & Insurance": "Finance",
    "Manufacturing": "Manufacturing",
    "Logistics & Supply Chain": "Logistics",
    "Energy & Utilities": "Energy",
    "Enterprise Leadership": "Leadership",
  };
  return map[label] ?? label;
}
