import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { hasValidSessionMutationOrigin } from "@mailflare/plugin-sdk/host/lib/auth/origin";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { membershipPeople } from "@mailflare/plugin-sdk/host/db/schema";
import { createAuditLog } from "@mailflare/plugin-sdk/host/lib/mailboxes/audit";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canEditMembership } from "../../../system/access";
import { recordPerson } from "../../../system/history";
import { normalizeEmailList, parcelHasRequiredPeople } from "../../../system/history-utils";

async function patchHandler(request: Request, { params }: { params: Promise<{ id: string }> }) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canEditMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const { id } = await params;
	const body = await request.json().catch(() => ({})) as Record<string, unknown>;
	const db = getDb(env);
	const [person] = await db.select().from(membershipPeople).where(eq(membershipPeople.id, id)).limit(1);
	if (!person) return NextResponse.json({ error: "Not found" }, { status: 404 });
	const patch: Record<string, unknown> = { updatedAt: new Date() };
	for (const key of ["name", "mailingAddress", "email", "preferredDelivery", "alternateDelivery", "alternateAddress", "legalRepName", "legalRepAddress", "legalRepEmail", "secondaryEmail", "secondaryMailingAddress", "votingTitle"] as const) {
		if (key in body) patch[key] = body[key];
	}
	if ("email" in patch) patch.email = normalizeEmailList(typeof patch.email === "string" ? patch.email : null);
	if ("legalRepEmail" in patch) patch.legalRepEmail = normalizeEmailList(typeof patch.legalRepEmail === "string" ? patch.legalRepEmail : null);
	if ("secondaryEmail" in patch) patch.secondaryEmail = normalizeEmailList(typeof patch.secondaryEmail === "string" ? patch.secondaryEmail : null);
	if (typeof body.emailValid === "boolean") patch.emailValid = body.emailValid;
	if (typeof body.listOptOut === "boolean") patch.listOptOut = body.listOptOut;
	if (typeof body.legalNoticeEligible === "boolean") patch.legalNoticeEligible = body.legalNoticeEligible;
	if (typeof body.votingEligible === "boolean") patch.votingEligible = body.votingEligible;
	if (body.solicited === true) patch.solicitedAt = new Date();
	const next = { ...person, ...patch };
	const siblings = await db.select().from(membershipPeople).where(eq(membershipPeople.parcelId, person.parcelId));
	const people = siblings.map((row) => row.id === id ? next : row);
	if (!parcelHasRequiredPeople(people)) return NextResponse.json({ error: "Each parcel needs at least one person eligible for legal notices and one eligible to vote" }, { status: 400 });
	await db.update(membershipPeople).set(patch).where(eq(membershipPeople.id, id));
	await recordPerson(env, next, auth.user.id);
	await createAuditLog(env, { actorUserId: auth.user.id, action: "membership.update", metadata: { personId: id } });
	return NextResponse.json({ ok: true });
}

export const PATCH = appGate("app-membership", patchHandler);
