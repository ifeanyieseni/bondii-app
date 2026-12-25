import { redirect } from "next/navigation"

/** Group hangouts are now outings. Keeps old links working. */
export default function GroupPage() {
  redirect("/outings")
}
