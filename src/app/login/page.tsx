import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AuthForm from "@/components/AuthForm";
import ThemeToggle from "@/components/ThemeToggle";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) redirect("/");

  const params = await searchParams;

  return (
    <main
      id="main"
      className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12"
    >
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <AuthForm initialError={params.error} />
    </main>
  );
}
