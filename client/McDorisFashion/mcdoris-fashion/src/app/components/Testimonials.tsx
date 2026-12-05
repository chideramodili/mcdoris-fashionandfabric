"use client";

import { useState } from "react";

const testimonials = [
  {
    name: "Megen W.",
    role: "UI Designer",
    text: "Just what I was looking for. Thank you for making it painless, pleasant and most of all hassle free! All products are great.",
  },
  {
    name: "Suzan B.",
    role: "UI Designer",
    text: "Items that I ordered were the best investment I ever made. I can't say enough about your quality service.",
  },
  {
    name: "James K.",
    role: "Traveler",
    text: "You won't regret it. I would like to personally thank you for your outstanding product. Absolutely wonderful!",
  },
];

export default function Testimonials() {
  const [index, setIndex] = useState(0);
  const current = testimonials[index];

  function next() {
    setIndex((index + 1) % testimonials.length);
  }

  function previous() {
    setIndex((index - 1 + testimonials.length) % testimonials.length);
  }

  return (
    <section className="mx-auto mt-20 max-w-3xl px-6 text-center">
      <h2 className="text-3xl font-bold">This Is What Our Customers Say</h2>
      <p className="mt-8 text-lg">"{current.text}"</p>
      <p className="mt-4 font-semibold">{current.name}</p>
      <p className="text-gray-600">{current.role}</p>

      <div className="mt-6 flex justify-center gap-4">
        <button onClick={previous} className="border px-4 py-2">←</button>
        <button onClick={next} className="border px-4 py-2">→</button>
      </div>
    </section>
  );
}