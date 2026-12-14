/**
 * All branding lives in this one file. To rename the product, change it here.
 * (Brief, hard rule 4.)
 */
export const brand = {
  name: "Closerly",
  tagline: "Every lead followed up, every visit recorded, every rep's day planned.",
  description: "Sales CRM for small and mid-size teams with field sales executives.",
  /** Logo file inside /public. */
  logo: "/logo.svg",
  colors: {
    /** Main brand colour: buttons, active menu items, links. */
    primary: "#4f46e5",
    /** Text/icon colour shown on top of the primary colour. */
    primaryForeground: "#ffffff",
    /** Soft tint used for highlighted backgrounds (e.g. active nav item). */
    accent: "#eef2ff",
    accentForeground: "#3730a3",
    /** Browser toolbar colour on phones. */
    themeColor: "#4f46e5",
  },
  supportEmail: "support@example.com",
} as const;

export type Brand = typeof brand;
