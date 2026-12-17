import { ReactNode } from "react";
import { CURRENCY, FREE_SHIPPING_FROM } from "../lib/settings";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-9 w-9 shrink-0"
    >
      {children}
    </svg>
  );
}

const features = [
  {
    title: "High Quality",
    text: "Crafted from top materials",
    icon: (
      <Icon>
        <path d="M12 3l2.7 5.5 6 .9-4.4 4.2 1 6L12 16.8 6.7 19.6l1-6L3.3 9.4l6-.9L12 3z" />
      </Icon>
    ),
  },
  {
    title: "Warranty Protection",
    text: "Over 2 years",
    icon: (
      <Icon>
        <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />
        <path d="M8.5 12l2.5 2.5 4.5-5" />
      </Icon>
    ),
  },
  {
    title: "Free Shipping",
    text: `Order over ${CURRENCY}${FREE_SHIPPING_FROM}`,
    icon: (
      <Icon>
        <path d="M3 7l9-4 9 4v10l-9 4-9-4V7z" />
        <path d="M3 7l9 4 9-4M12 11v10" />
      </Icon>
    ),
  },
  {
    title: "24 / 7 Support",
    text: "Dedicated support",
    icon: (
      <Icon>
        <path d="M4 14v-2a8 8 0 0116 0v2" />
        <rect x="3" y="14" width="4" height="6" rx="1.5" />
        <rect x="17" y="14" width="4" height="6" rx="1.5" />
        <path d="M19 20c0 1.5-2 2-5 2" />
      </Icon>
    ),
  },
];

export default function Features() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-10">
      <div className="grid grid-cols-2 gap-6 bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.08)] md:grid-cols-4 md:p-10">
        {features.map((feature) => (
          <div key={feature.title} className="flex items-center gap-3">
            {feature.icon}
            <div>
              <p className="text-sm font-medium md:text-base">
                {feature.title}
              </p>
              <p className="text-xs text-muted md:text-sm">{feature.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}