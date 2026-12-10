import { DEFAULT_SETTINGS, type Settings } from "../src/lib/settings";

/**
 * A fixed, neutral shop setup for tests (tax off, no free shipping, flat rates, old booking hours), so tests do not
 * change every time the real starting values are updated with the client's answers.
 */
export const BASE_SETTINGS: Settings = {
  ...DEFAULT_SETTINGS,
  tax: { ...DEFAULT_SETTINGS.tax, enabled: false },
  shipping: { ...DEFAULT_SETTINGS.shipping, freeShippingOverCents: null, live: { ...DEFAULT_SETTINGS.shipping.live, enabled: false } },
  booking: {
    ...DEFAULT_SETTINGS.booking,
    cancelHoursBefore: 24,
    hours: [
      { day: 0, open: null, close: null },
      { day: 1, open: "09:00", close: "18:00" },
      { day: 2, open: "09:00", close: "18:00" },
      { day: 3, open: "09:00", close: "18:00" },
      { day: 4, open: "09:00", close: "18:00" },
      { day: 5, open: "09:00", close: "18:00" },
      { day: 6, open: "09:00", close: "17:00" },
    ],
    closedDates: [],
  },
};
