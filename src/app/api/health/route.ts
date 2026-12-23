import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Public health check. Runs one tiny database query and returns no data. */
export async function GET() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("health_ping");

  if (error) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
