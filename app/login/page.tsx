import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import { PasswordField } from "@/components/password-field";
import { signIn } from "@/app/actions";

export const metadata = { title: "Sign in" };

export default function Login() {
  return (
    <main className="grid min-h-dvh bg-hero md:grid-cols-2">
      <div className="flex flex-col justify-end p-6 pb-8 text-on-hero md:justify-between md:p-12">
        <img src="/brand/logo-white.png" width={640} height={406} className="h-auto w-36 md:w-44" alt="Mythic" />
        <h1 className="mt-6 max-w-md text-4xl md:text-6xl">Every order, every rupee, in one place.</h1>
      </div>
      <div className="flex flex-col justify-center rounded-t-3xl bg-paper px-6 py-10 md:rounded-none md:px-12">
      <div className="mx-auto w-full max-w-sm">
      <h2 className="mb-6 text-2xl">Sign in to Mythic Essentials</h2>
      <ActionForm action={signIn} submit="Sign in" busy="Signing in…">
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <PasswordField label="Password" name="password" autoComplete="current-password" required />
      </ActionForm>
      </div></div>
    </main>
  );
}
