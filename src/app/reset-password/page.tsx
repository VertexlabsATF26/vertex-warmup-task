import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import ThemeToggle from "@/components/ThemeToggle";

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?error=${encodeURIComponent("Open the reset link from your email to set a new password.")}`
    );
  }

  return (
    <main
      id="main"
      className="relative flex min-h-screen items-center justify-center px-4 py-12"
    >
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <ResetPasswordForm />
    </main>
  );
}
