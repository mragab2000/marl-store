import { PasswordForm, ProfileForm } from "@/components/store/account-forms";
import { requireUser } from "@/server/auth";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser("/account/settings");
  return <div className="grid max-w-lg gap-14"><ProfileForm name={user.name} email={user.email} /><PasswordForm /></div>;
}
