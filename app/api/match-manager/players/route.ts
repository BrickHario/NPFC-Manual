import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (
    !Array.isArray(body?.ids) ||
    body.ids.length > 25 ||
    !body.ids.every(
      (id: unknown) =>
        typeof id === "number" && Number.isInteger(id) && id >= 0 && id < 1016,
    )
  ) {
    return NextResponse.json({ error: "Invalid player IDs" }, { status: 400 });
  }
  if (body.ids.length === 0) return NextResponse.json({ players: [] });
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("Player")
    .select("id_player,name,id_position,price,match_actions")
    .in(
      "id_player",
      [...new Set<number>(body.ids)].sort((a, b) => a - b),
    );
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ players: data ?? [] });
}
