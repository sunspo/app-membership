import { NextResponse } from "next/server";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { requireSessionUser } from "@mailflare/plugin-sdk/host/lib/api/auth";
import { hasValidSessionMutationOrigin } from "@mailflare/plugin-sdk/host/lib/auth/origin";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { membershipParcels, membershipPeople } from "@mailflare/plugin-sdk/host/db/schema";
import { newId } from "@mailflare/plugin-sdk/host/lib/ids";
import { createAuditLog } from "@mailflare/plugin-sdk/host/lib/mailboxes/audit";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { canEditMembership, canReadMembership } from "../../system/access";
import { listOfficersAsOf, listRosterAsOf, recordParcel, recordPerson } from "../../system/history";
import { parseAsOf } from "../../system/history-utils";
import { isMissingTableError } from "@mailflare/plugin-sdk/host/lib/database-errors";

async function getHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!canReadMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const asOfRaw = new URL(request.url).searchParams.get("asOf");
	const asOf = parseAsOf(asOfRaw);
	if (asOfRaw && !asOf) return NextResponse.json({ error: "Enter a valid as-of date and time" }, { status: 400 });
	try {
		return NextResponse.json({
			roster: await listRosterAsOf(env, asOf),
			officers: await listOfficersAsOf(env, asOf, !!asOf),
		});
	} catch (error) {
		if (isMissingTableError(error)) return NextResponse.json({ roster: [], officers: [] });
		throw error;
	}
}

async function postHandler(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (!canEditMembership(auth.user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	const body = await request.json().catch(() => ({})) as { propertyAddress?: string; occupancy?: "owner_occupied" | "rented" | "vacant" | "undeveloped"; name?: string; mailingAddress?: string; email?: string; preferredDelivery?: "mail" | "email" | "both" };
	if (!body.propertyAddress?.trim() || !body.name?.trim()) return NextResponse.json({ error: "Enter a property address and owner name" }, { status: 400 });
	const now = new Date();
	const parcelId = newId("pcl");
	const personId = newId("mbr");
	const db = getDb(env);
	const parcel = { id: parcelId, propertyAddress: body.propertyAddress.trim(), occupancy: body.occupancy ?? "owner_occupied", createdAt: now, updatedAt: now };
	const person = {
		id: personId, parcelId, name: body.name.trim(), mailingAddress: body.mailingAddress ?? null, email: body.email ?? null,
		emailValid: true, preferredDelivery: body.preferredDelivery ?? "mail", listOptOut: false, updatedAt: now,
		alternateDelivery: null, alternateAddress: null, legalRepName: null, legalRepAddress: null, legalRepEmail: null,
		secondaryEmail: null, secondaryMailingAddress: null, solicitedAt: null,
	};
	await db.insert(membershipParcels).values(parcel);
	await db.insert(membershipPeople).values(person);
	await recordParcel(env, parcel, auth.user.id, now);
	await recordPerson(env, person, auth.user.id, now);
	await createAuditLog(env, { actorUserId: auth.user.id, action: "membership.update", metadata: { parcelId, personId } });
	return NextResponse.json({ parcelId, personId }, { status: 201 });
}

export const GET = appGate("app-membership", getHandler);
export const POST = appGate("app-membership", postHandler);
