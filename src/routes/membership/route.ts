import { eq } from "drizzle-orm";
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
import { defaultVotingTitle, isTitleholderType, normalizeEmailList, parcelHasRequiredPeople, parseAsOf, type TitleholderType } from "../../system/history-utils";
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
	const body = await request.json().catch(() => ({})) as {
		parcelId?: string;
		propertyAddress?: string;
		occupancy?: "owner_occupied" | "rented" | "vacant" | "undeveloped";
		titleholderType?: string;
		titleholderName?: string;
		name?: string;
		votingTitle?: string;
		legalNoticeEligible?: boolean;
		votingEligible?: boolean;
		mailingAddress?: string;
		email?: string;
		preferredDelivery?: "mail" | "email" | "both";
	};
	if (!body.name?.trim()) return NextResponse.json({ error: "Enter an owner name" }, { status: 400 });
	const legalNoticeEligible = body.legalNoticeEligible !== false;
	const votingEligible = body.votingEligible !== false;
	const now = new Date();
	const db = getDb(env);
	let parcelId = body.parcelId?.trim() || "";
	let titleholderType: TitleholderType = isTitleholderType(body.titleholderType) ? body.titleholderType : "individual";
	if (parcelId) {
		const [parcel] = await db.select().from(membershipParcels).where(eq(membershipParcels.id, parcelId)).limit(1);
		if (!parcel) return NextResponse.json({ error: "Not found" }, { status: 404 });
		titleholderType = isTitleholderType(parcel.titleholderType) ? parcel.titleholderType : titleholderType;
	} else {
		if (!body.propertyAddress?.trim()) return NextResponse.json({ error: "Enter a property address and owner name" }, { status: 400 });
		if (body.titleholderType && !isTitleholderType(body.titleholderType)) return NextResponse.json({ error: "Choose a titleholder type" }, { status: 400 });
		if (!parcelHasRequiredPeople([{ legalNoticeEligible, votingEligible }])) return NextResponse.json({ error: "Each parcel needs at least one person eligible for legal notices and one eligible to vote" }, { status: 400 });
		parcelId = newId("pcl");
		const parcel = {
			id: parcelId,
			propertyAddress: body.propertyAddress.trim(),
			occupancy: body.occupancy ?? "owner_occupied",
			titleholderType,
			titleholderName: body.titleholderName?.trim() || body.name.trim(),
			createdAt: now,
			updatedAt: now,
		};
		await db.insert(membershipParcels).values(parcel);
		await recordParcel(env, parcel, auth.user.id, now);
	}
	const personId = newId("mbr");
	const person = {
		id: personId, parcelId, name: body.name.trim(), mailingAddress: body.mailingAddress ?? null, email: normalizeEmailList(body.email),
		emailValid: true, preferredDelivery: body.preferredDelivery ?? "mail", listOptOut: false, updatedAt: now,
		alternateDelivery: null, alternateAddress: null, legalRepName: null, legalRepAddress: null, legalRepEmail: null,
		secondaryEmail: null, secondaryMailingAddress: null, solicitedAt: null,
		votingTitle: body.votingTitle?.trim() || defaultVotingTitle(titleholderType),
		legalNoticeEligible, votingEligible,
	};
	if (body.parcelId?.trim()) {
		const siblings = await db.select().from(membershipPeople).where(eq(membershipPeople.parcelId, parcelId));
		if (!parcelHasRequiredPeople([...siblings, person])) return NextResponse.json({ error: "Each parcel needs at least one person eligible for legal notices and one eligible to vote" }, { status: 400 });
	}
	await db.insert(membershipPeople).values(person);
	await recordPerson(env, person, auth.user.id, now);
	await createAuditLog(env, { actorUserId: auth.user.id, action: "membership.update", metadata: { parcelId, personId } });
	return NextResponse.json({ parcelId, personId }, { status: 201 });
}

export const GET = appGate("app-membership", getHandler);
export const POST = appGate("app-membership", postHandler);
