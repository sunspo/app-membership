import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { hasValidSessionMutationOrigin } from "@mailflare/plugin-sdk/host/lib/auth/origin";
import { createAuditLog } from "@mailflare/plugin-sdk/host/lib/mailboxes/audit";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canEditMembership } from "../../../system/access";
import { importOfficersCsv, importRosterCsv } from "../../../system/history";

async function postHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canEditMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const body = await request.json().catch(() => ({})) as { kind?: string; csv?: string };
	if (!body.csv?.trim()) return NextResponse.json({ error: "Choose a CSV file" }, { status: 400 });
	const summary = body.kind === "officers"
		? await importOfficersCsv(env, body.csv, auth.user.id)
		: await importRosterCsv(env, body.csv, auth.user.id);
	await createAuditLog(env, { actorUserId: auth.user.id, action: "membership.import", metadata: { kind: body.kind === "officers" ? "officers" : "roster", ...summary } });
	return NextResponse.json(summary);
}

export const POST = appGate("app-membership", postHandler);
