import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { config, getRole } from "@/lib/config";
import { getImpact } from "@/lib/impact";

function csvCell(v: string) {
  // Prevent spreadsheet formula injection and escape quotes.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET() {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const impact = await getImpact(me.id);
  const header = ["date", "type", "topic", "person", "person_position"];
  const lines = impact.given.map((r) =>
    [r.completedAt.toISOString().slice(0, 10), r.kind, r.topic, r.personName, getRole(r.personRole).label].map(csvCell).join(","),
  );
  const body = [header.join(","), ...lines].join("\r\n");
  const filename = `${config.appName.toLowerCase()}-impact-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
