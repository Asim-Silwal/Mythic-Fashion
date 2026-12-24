import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { setPassword } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { TagField } from "@/components/login/field";
import { Go, TagTitle } from "@/components/login/parts";
import { MIN_PASSWORD, RESET_COOKIE } from "@/lib/reset";

export const metadata = { title: "New password" };

export default async function NewPassword() {
  if (!(await cookies()).has(RESET_COOKIE)) redirect("/login/forgot?expired=1");
  return (
    <>
      <TagTitle title="Choose a new password" about={`Use at least ${MIN_PASSWORD} characters`} />
      <ActionForm action={setPassword} submit={<Go>Save and sign in</Go>} submitClass="tag-button" className="tag-form">
        <TagField label="New password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
      </ActionForm>
    </>
  );
}
