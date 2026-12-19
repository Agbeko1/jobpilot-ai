import { redirect } from "next/navigation";

// The admin overview arrives with Stage 6. Until then, admin starts at job posts.
export default function AdminIndex() {
  redirect("/admin/jobs");
}
