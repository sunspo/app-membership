import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { hasValidSessionMutationOrigin } from "@mailflare/plugin-sdk/host/lib/auth/origin";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { membershipOfficers } from "@mailflare/plugin-sdk/host/db/schema";
import { newId } from "@mailflare/plugin-sdk/host/lib/ids";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canEditMembership, canReadMembership } from "../../../system/access";
import { membershipService } from "../../../system/service";

async function getHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!canReadMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	return NextResponse.json({ officers: await membershipService.listOfficers(env) });
}

async function postHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canEditMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const body = await request.json().catch(() => ({})) as { office?: string; name?: string; email?: string; userId?: string };
	if (!body.office?.trim() || !body.name?.trim()) return NextResponse.json({ error: "Enter an office and a name" }, { status: 400 });
	const id = newId("off");
	await getDb(env).insert(membershipOfficers).values({ id, office: body.office.trim(), name: body.name.trim(), email: body.email ?? null, userId: body.userId ?? null, startedAt: new Date(), endedAt: null });
	return NextResponse.json({ id }, { status: 201 });
}

export const GET = appGate("app-membership", getHandler);
export const POST = appGate("app-membership", postHandler);
