import type { Metadata } from "next";

import { MyDay } from "@/features/activities/my-day";

export const metadata: Metadata = { title: "My Day" };

export default function MyDayPage() {
  return <MyDay />;
}
