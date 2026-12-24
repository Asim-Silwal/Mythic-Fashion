import Link from "next/link";
import { signIn } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { TagField } from "@/components/login/field";
import { Go, TagTitle } from "@/components/login/parts";

export const metadata = { title: "Sign in" };

export default function Login() {
  return (
    <>
      <TagTitle title="Welcome back" about="Sign in to run your shop" />
      <ActionForm action={signIn} submit={<Go>Sign in</Go>} busy="Signing in…" submitClass="tag-button" className="tag-form">
        <TagField label="Email" name="email" type="email" autoComplete="username" required />
        <TagField label="Password" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <div className="tag-end"><Link href="/login/forgot">Forgot password?</Link><p>You stay signed in on this device until you sign out.</p></div>
    </>
  );
}
