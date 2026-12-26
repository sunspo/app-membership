import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { hasValidSessionMutationOrigin } from "@mailflare/plugin-sdk/host/lib/auth/origin";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canReadMembership } from "../../../system/access";
import { readRosterPrefs, writeRosterPrefs } from "../../../system/prefs";

async function getHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!canReadMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	return NextResponse.json({ prefs: await readRosterPrefs(env, auth.user.id) });
}

async function putHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canReadMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const body = await request.json().catch(() => ({}));
	return NextResponse.json({ prefs: await writeRosterPrefs(env, auth.user.id, body) });
}

export const GET = appGate("app-membership", getHandler);
export const PUT = appGate("app-membership", putHandler);
