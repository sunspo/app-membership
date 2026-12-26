import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { hasValidSessionMutationOrigin } from "@mailflare/plugin-sdk/host/lib/auth/origin";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { membershipOfficers } from "@mailflare/plugin-sdk/host/db/schema";
import { newId } from "@mailflare/plugin-sdk/host/lib/ids";
import { createAuditLog } from "@mailflare/plugin-sdk/host/lib/mailboxes/audit";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canEditMembership, canReadMembership } from "../../../system/access";
import { listOfficersAsOf, recordOfficer } from "../../../system/history";
import { parseAsOf, parseMonthYear, sortOfficers, type OfficerSort } from "../../../system/history-utils";

async function getHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!canReadMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const url = new URL(request.url);
	const asOfRaw = url.searchParams.get("asOf");
	const asOf = parseAsOf(asOfRaw);
	if (asOfRaw && !asOf) return NextResponse.json({ error: "Enter a valid as-of date and time" }, { status: 400 });
	const sort = (url.searchParams.get("sort") ?? "role") as OfficerSort;
	const officers = sortOfficers(await listOfficersAsOf(env, asOf, !!asOf), ["role", "term-role", "role-term"].includes(sort) ? sort : "role");
	return NextResponse.json({ officers });
}

async function postHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canEditMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const body = await request.json().catch(() => ({})) as { office?: string; name?: string; email?: string; userId?: string; fromYear?: string; fromMonth?: string; toYear?: string; toMonth?: string };
	if (!body.office?.trim() || !body.name?.trim()) return NextResponse.json({ error: "Enter an office and a name" }, { status: 400 });
	const startedAt = parseMonthYear(body.fromYear, body.fromMonth, false) ?? new Date();
	const endedAt = parseMonthYear(body.toYear, body.toMonth, true);
	const id = newId("off");
	const officer = { id, office: body.office.trim(), name: body.name.trim(), email: body.email ?? null, userId: body.userId ?? null, startedAt, endedAt };
	await getDb(env).insert(membershipOfficers).values(officer);
	await recordOfficer(env, officer, auth.user.id);
	await createAuditLog(env, { actorUserId: auth.user.id, action: "membership.update", metadata: { officerId: id } });
	return NextResponse.json({ id }, { status: 201 });
}

async function patchHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canEditMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const body = await request.json().catch(() => ({})) as { id?: string; office?: string; name?: string; email?: string; fromYear?: string; fromMonth?: string; toYear?: string; toMonth?: string };
	if (!body.id) return NextResponse.json({ error: "Choose an officer" }, { status: 400 });
	const db = getDb(env);
	const [officer] = await db.select().from(membershipOfficers).where(eq(membershipOfficers.id, body.id)).limit(1);
	if (!officer) return NextResponse.json({ error: "Not found" }, { status: 404 });
	const startedAt = parseMonthYear(body.fromYear, body.fromMonth, false) ?? officer.startedAt;
	const endedAt = body.toYear || body.toMonth ? parseMonthYear(body.toYear, body.toMonth, true) : (body.toYear === "" && body.toMonth === "" ? null : officer.endedAt);
	const next = {
		...officer,
		office: body.office?.trim() || officer.office,
		name: body.name?.trim() || officer.name,
		email: body.email === undefined ? officer.email : (body.email || null),
		startedAt,
		endedAt,
	};
	await db.update(membershipOfficers).set({ office: next.office, name: next.name, email: next.email, startedAt: next.startedAt, endedAt: next.endedAt }).where(eq(membershipOfficers.id, officer.id));
	await recordOfficer(env, next, auth.user.id);
	await createAuditLog(env, { actorUserId: auth.user.id, action: "membership.update", metadata: { officerId: officer.id } });
	return NextResponse.json({ ok: true });
}

export const GET = appGate("app-membership", getHandler);
export const POST = appGate("app-membership", postHandler);
export const PATCH = appGate("app-membership", patchHandler);
