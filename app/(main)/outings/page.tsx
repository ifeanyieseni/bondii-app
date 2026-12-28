import { redirect } from "next/navigation"

/** Outings are a tab of the Group page now. Keeps old links working. */
export default function OutingsPage() {
  redirect("/group?show=outings")
}
