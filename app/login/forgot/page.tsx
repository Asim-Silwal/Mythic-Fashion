import Link from "next/link";
import { requestReset } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { TagField } from "@/components/login/field";
import { Go, TagTitle } from "@/components/login/parts";

export const metadata = { title: "Reset password" };

export default async function Forgot({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <>
      <TagTitle title="Reset password" about="We email you a link to choose a new one" />
      {expired && <p role="alert" className="mb-4 rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">That link did not work. It may be old, already used, or opened in another browser. Ask for a new one here.</p>}
      <ActionForm action={requestReset} submit={<Go>Email me a link</Go>} busy="Sending…" submitClass="tag-button" className="tag-form"
        done="If that email has an account, a link is on its way. Open it in this browser.">
        <TagField label="Email" name="email" type="email" autoComplete="username" required />
      </ActionForm>
      <div className="tag-end"><Link href="/login">Back to sign in</Link></div>
    </>
  );
}
