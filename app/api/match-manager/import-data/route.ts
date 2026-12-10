import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import type { TeamPlayerTypeProfile } from "@/app/match-manager/opponent-info/ImportTeamData";

async function getTeamTypeProfiles(teamId: number): Promise<{
  profiles: TeamPlayerTypeProfile[];
  error: string;
}> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("TeamPlayerTypes")
    .select(
      "team_id,slot_id,extra_01,extra_02,pot_01,pot_02,pot_03,pot_04,pot_05,pot_06,pot_07,pot_08,pot_09,pot_10,pot_11,pot_12",
    )
    .in(
      "team_id",
      teamId === 44
        ? Array.from({ length: 14 }, (_, index) => 31 + index)
        : [teamId],
    )
    .order("slot_id");

  return {
    profiles: error ? [] : data ?? [],
    error: error?.message ?? "",
  };
}

async function getActionLearningById(): Promise<Record<number, number | null>> {
  const supabase = createPublicClient();

  const results = await Promise.all([
    supabase
      .from("Player")
      .select("id_player, action_learning")
      .gte("id_player", 0)
      .lte("id_player", 791),
    supabase
      .from("Player")
      .select("id_player, action_learning")
      .gte("id_player", 792)
      .lte("id_player", 1015),
  ]);

  for (const result of results) {
    if (result.error) throw new Error(result.error.message);
  }

  return Object.fromEntries(
    results.flatMap((result) =>
      (result.data ?? []).map(
        (player) => [player.id_player, player.action_learning] as const,
      ),
    ),
  );
}

export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get("team_id");
  const teamId = Number(value);

  if (value === null || !/^\d+$/.test(value) || !Number.isSafeInteger(teamId) || teamId > 2147483647) {
    return NextResponse.json({ error: "Invalid team ID" }, { status: 400 });
  }

  const [profiles, learning] = await Promise.allSettled([
    getTeamTypeProfiles(teamId),
    getActionLearningById(),
  ]);

  return NextResponse.json({
    typeProfiles: profiles.status === "fulfilled" ? profiles.value.profiles : [],
    typeProfileError: profiles.status === "fulfilled" ? profiles.value.error : "Unable to load TeamPlayerTypes",
    actionLearningById: learning.status === "fulfilled" ? learning.value : {},
    actionLearningError: learning.status === "fulfilled" ? "" : "Unable to load Action Learning",
  });
}
