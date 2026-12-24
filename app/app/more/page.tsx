import { redirect } from "next/navigation";

/** The old phone menu page: everything on it now sits in Finances and Settings */
export default function More() { redirect("/app/settings"); }
