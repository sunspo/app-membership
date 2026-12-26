import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canReadMembership } from "../../../system/access";
import { exportOfficersCsv, exportRosterCsv } from "../../../system/history";
import { parseAsOf } from "../../../system/history-utils";

async function getHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!canReadMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const url = new URL(request.url);
	const asOfRaw = url.searchParams.get("asOf");
	const asOf = parseAsOf(asOfRaw);
	if (asOfRaw && !asOf) return NextResponse.json({ error: "Enter a valid as-of date and time" }, { status: 400 });
	const kind = url.searchParams.get("kind") === "officers" ? "officers" : "roster";
	const csv = kind === "officers" ? await exportOfficersCsv(env, asOf) : await exportRosterCsv(env, asOf);
	return new NextResponse(csv, {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="membership-${kind}.csv"`,
		},
	});
}

export const GET = appGate("app-membership", getHandler);
