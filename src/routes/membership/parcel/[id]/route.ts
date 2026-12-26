import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { hasValidSessionMutationOrigin } from "@mailflare/plugin-sdk/host/lib/auth/origin";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { membershipParcels } from "@mailflare/plugin-sdk/host/db/schema";
import { createAuditLog } from "@mailflare/plugin-sdk/host/lib/mailboxes/audit";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canEditMembership, canReadMembership } from "../../../../system/access";
import { listRosterAsOf, recordParcel } from "../../../../system/history";
import { isTitleholderType, parseAsOf } from "../../../../system/history-utils";
import { isMissingTableError } from "@mailflare/plugin-sdk/host/lib/database-errors";

async function getHandler(request: Request, { params }: { params: Promise<{ id: string }> }) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!canReadMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const { id } = await params;
	const asOfRaw = new URL(request.url).searchParams.get("asOf");
	const asOf = parseAsOf(asOfRaw);
	if (asOfRaw && !asOf) return NextResponse.json({ error: "Enter a valid as-of date and time" }, { status: 400 });
	try {
		const parcel = (await listRosterAsOf(env, asOf)).find((row) => row.id === id);
		if (!parcel) return NextResponse.json({ error: "Not found" }, { status: 404 });
		return NextResponse.json({ parcel });
	} catch (error) {
		if (isMissingTableError(error)) return NextResponse.json({ error: "Not found" }, { status: 404 });
		throw error;
	}
}

async function patchHandler(request: Request, { params }: { params: Promise<{ id: string }> }) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canEditMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const { id } = await params;
	const body = await request.json().catch(() => ({})) as Record<string, unknown>;
	const db = getDb(env);
	const [parcel] = await db.select().from(membershipParcels).where(eq(membershipParcels.id, id)).limit(1);
	if (!parcel) return NextResponse.json({ error: "Not found" }, { status: 404 });
	const patch: Record<string, unknown> = { updatedAt: new Date() };
	if (typeof body.propertyAddress === "string" && body.propertyAddress.trim()) patch.propertyAddress = body.propertyAddress.trim();
	if (typeof body.occupancy === "string" && ["owner_occupied", "rented", "vacant", "undeveloped"].includes(body.occupancy)) patch.occupancy = body.occupancy;
	if (typeof body.titleholderType === "string") {
		if (!isTitleholderType(body.titleholderType)) return NextResponse.json({ error: "Choose a titleholder type" }, { status: 400 });
		patch.titleholderType = body.titleholderType;
	}
	if ("titleholderName" in body) patch.titleholderName = typeof body.titleholderName === "string" ? body.titleholderName.trim() || null : null;
	const next = { ...parcel, ...patch };
	await db.update(membershipParcels).set(patch).where(eq(membershipParcels.id, id));
	await recordParcel(env, next, auth.user.id);
	await createAuditLog(env, { actorUserId: auth.user.id, action: "membership.update", metadata: { parcelId: id } });
	return NextResponse.json({ ok: true });
}

export const GET = appGate("app-membership", getHandler);
export const PATCH = appGate("app-membership", patchHandler);
