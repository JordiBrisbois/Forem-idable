import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { listPrograms } from "@/lib/server/coaching/settings";

export const GET = withSessionHandler(
  { access: "user", fallbackMessage: "Programmes indisponibles." },
  async () => {
    const programs = await listPrograms();
    return NextResponse.json({
      programs: programs.filter((program) => program.status === "active"),
    });
  },
);
