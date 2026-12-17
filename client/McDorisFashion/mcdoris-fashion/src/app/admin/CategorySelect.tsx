"use client";

import { useEffect, useState } from "react";
import { adminGetCategories } from "../lib/admin";

export default function CategorySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [names, setNames] = useState<string[]>([]);

  useEffect(() => {
    adminGetCategories()
      .then((list) => setNames(list.map((c) => c.name)))
      .catch(() => setNames([]));
  }, []);

  // If the product has an old category no longer in the list, keep it visible.
  const options = value && !names.includes(value) ? [value, ...names] : names;

  return (
    <select
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black"
    >
      <option value="">Choose a category</option>
      {options.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}