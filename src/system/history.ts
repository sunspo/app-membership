import { eq } from "drizzle-orm";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import {
	membershipOfficerRevisions,
	membershipOfficers,
	membershipParcelRevisions,
	membershipParcels,
	membershipPeople,
	membershipPersonRevisions,
} from "@mailflare/plugin-sdk/host/db/schema";
import { newId } from "@mailflare/plugin-sdk/host/lib/ids";
import { isMissingTableError } from "@mailflare/plugin-sdk/host/lib/database-errors";
import {
	csvRecords,
	decideImport,
	norm,
	officerSnapshot,
	officersToCsv,
	parcelSnapshot,
	parseMonthYear,
	personSnapshot,
	reconstructOfficers,
	reconstructRoster,
	rosterToCsv,
	seconds,
	type Delivery,
	type Occupancy,
	type OfficerRow,
	type RevisionRow,
	type RosterParcel,
} from "./history-utils";

type Db = ReturnType<typeof getDb>;

function nowSeconds(at = new Date()): number {
	return Math.floor(at.getTime() / 1000);
}

async function latestSnapshot(db: Db, table: "parcel" | "person" | "officer", entityId: string): Promise<string | null> {
	if (table === "parcel") {
		const rows = await db.select().from(membershipParcelRevisions).where(eq(membershipParcelRevisions.parcelId, entityId));
		const latest = rows.sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
		return latest && !latest.removed ? latest.snapshot : latest?.removed ? null : null;
	}
	if (table === "person") {
		const rows = await db.select().from(membershipPersonRevisions).where(eq(membershipPersonRevisions.personId, entityId));
		const latest = rows.sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
		return latest && !latest.removed ? latest.snapshot : null;
	}
	const rows = await db.select().from(membershipOfficerRevisions).where(eq(membershipOfficerRevisions.officerId, entityId));
	const latest = rows.sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
	return latest && !latest.removed ? latest.snapshot : null;
}

export async function recordParcel(env: CloudflareEnv, parcel: { id: string; propertyAddress: string; occupancy: string }, actorUserId: string | null, at = new Date(), removed = false) {
	const db = getDb(env);
	const snapshot = parcelSnapshot(parcel);
	const current = await latestSnapshot(db, "parcel", parcel.id);
	if (!removed && decideImport(current, snapshot) === "skip") return "skip" as const;
	await db.insert(membershipParcelRevisions).values({
		id: newId("mpr"),
		parcelId: parcel.id,
		recordedAt: at,
		actorUserId,
		removed,
		snapshot,
	});
	return current == null ? "create" as const : "update" as const;
}

export async function recordPerson(env: CloudflareEnv, person: Parameters<typeof personSnapshot>[0] & { id: string }, actorUserId: string | null, at = new Date(), removed = false) {
	const db = getDb(env);
	const snapshot = personSnapshot(person);
	const current = await latestSnapshot(db, "person", person.id);
	if (!removed && decideImport(current, snapshot) === "skip") return "skip" as const;
	await db.insert(membershipPersonRevisions).values({
		id: newId("mbrr"),
		personId: person.id,
		recordedAt: at,
		actorUserId,
		removed,
		snapshot,
	});
	return current == null ? "create" as const : "update" as const;
}

export async function recordOfficer(env: CloudflareEnv, officer: Parameters<typeof officerSnapshot>[0] & { id: string }, actorUserId: string | null, at = new Date(), removed = false) {
	const db = getDb(env);
	const snapshot = officerSnapshot(officer);
	const current = await latestSnapshot(db, "officer", officer.id);
	if (!removed && decideImport(current, snapshot) === "skip") return "skip" as const;
	await db.insert(membershipOfficerRevisions).values({
		id: newId("mor"),
		officerId: officer.id,
		recordedAt: at,
		actorUserId,
		removed,
		snapshot,
	});
	return current == null ? "create" as const : "update" as const;
}

function revisionRows(rows: Array<{ recordedAt: Date; removed: boolean; snapshot: string } & Record<string, unknown>>, idKey: string): RevisionRow[] {
	return rows.map((row) => ({
		entityId: String(row[idKey]),
		recordedAt: nowSeconds(row.recordedAt),
		removed: !!row.removed,
		snapshot: row.snapshot,
	}));
}

export async function listRosterAsOf(env: CloudflareEnv, asOf: Date | null): Promise<RosterParcel[]> {
	const db = getDb(env);
	if (!asOf) {
		const parcels = await db.select().from(membershipParcels);
		const people = await db.select().from(membershipPeople);
		return parcels.map((parcel) => ({
			id: parcel.id,
			propertyAddress: parcel.propertyAddress,
			occupancy: parcel.occupancy,
			people: people.filter((person) => person.parcelId === parcel.id).map((person) => ({
				id: person.id,
				...JSON.parse(personSnapshot(person)),
			})),
		}));
	}
	try {
		const parcels = revisionRows(await db.select().from(membershipParcelRevisions), "parcelId");
		const people = revisionRows(await db.select().from(membershipPersonRevisions), "personId");
		return reconstructRoster(parcels, people, nowSeconds(asOf));
	} catch (error) {
		if (isMissingTableError(error)) return listRosterAsOf(env, null);
		throw error;
	}
}

export async function listOfficersAsOf(env: CloudflareEnv, asOf: Date | null, inOfficeOnly: boolean): Promise<OfficerRow[]> {
	const db = getDb(env);
	if (!asOf) {
		const officers = await db.select().from(membershipOfficers);
		return officers.map((officer) => ({ id: officer.id, ...JSON.parse(officerSnapshot(officer)) }));
	}
	try {
		return reconstructOfficers(revisionRows(await db.select().from(membershipOfficerRevisions), "officerId"), nowSeconds(asOf), inOfficeOnly);
	} catch (error) {
		if (isMissingTableError(error)) return listOfficersAsOf(env, null, inOfficeOnly);
		throw error;
	}
}

export async function exportRosterCsv(env: CloudflareEnv, asOf: Date | null) {
	return rosterToCsv(await listRosterAsOf(env, asOf));
}

export async function exportOfficersCsv(env: CloudflareEnv, asOf: Date | null) {
	return officersToCsv(await listOfficersAsOf(env, asOf, false));
}

function boolCell(value: string, fallback: boolean) {
	if (!value) return fallback;
	return ["1", "true", "yes"].includes(value.toLowerCase());
}

export async function importRosterCsv(env: CloudflareEnv, text: string, actorUserId: string) {
	const db = getDb(env);
	const records = csvRecords(text);
	const parcels = await db.select().from(membershipParcels);
	const people = await db.select().from(membershipPeople);
	const summary = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };
	const at = new Date();
	for (const [index, record] of records.entries()) {
		const propertyAddress = record.propertyAddress?.trim();
		const name = record.name?.trim();
		if (!propertyAddress || !name) {
			summary.errors.push(`Row ${index + 2}: property address and owner name are required`);
			continue;
		}
		const occupancy = (["owner_occupied", "rented", "vacant", "undeveloped"].includes(record.occupancy) ? record.occupancy : "owner_occupied") as Occupancy;
		let parcel = record.parcelId ? parcels.find((row) => row.id === record.parcelId) : undefined;
		if (!parcel) parcel = parcels.find((row) => norm(row.propertyAddress) === norm(propertyAddress));
		if (!parcel) {
			const id = newId("pcl");
			parcel = { id, propertyAddress, occupancy, createdAt: at, updatedAt: at };
			await db.insert(membershipParcels).values(parcel);
			parcels.push(parcel);
			await recordParcel(env, parcel, actorUserId, at);
			summary.created++;
		} else {
			const next = { ...parcel, propertyAddress, occupancy, updatedAt: at };
			const decision = decideImport(parcelSnapshot(parcel), parcelSnapshot(next));
			if (decision !== "skip") {
				await db.update(membershipParcels).set({ propertyAddress, occupancy, updatedAt: at }).where(eq(membershipParcels.id, parcel.id));
				Object.assign(parcel, next);
				await recordParcel(env, parcel, actorUserId, at);
				summary.updated++;
			}
		}
		const preferredDelivery = (["mail", "email", "both"].includes(record.preferredDelivery) ? record.preferredDelivery : "mail") as Delivery;
		const alternateDelivery = (["mail", "email", "both"].includes(record.alternateDelivery) ? record.alternateDelivery : null) as Delivery | null;
		const incoming = {
			parcelId: parcel.id,
			name,
			mailingAddress: record.mailingAddress || null,
			email: record.email || null,
			emailValid: boolCell(record.emailValid, true),
			preferredDelivery,
			alternateDelivery,
			alternateAddress: record.alternateAddress || null,
			legalRepName: record.legalRepName || null,
			legalRepAddress: record.legalRepAddress || null,
			legalRepEmail: record.legalRepEmail || null,
			listOptOut: boolCell(record.listOptOut, false),
			secondaryEmail: record.secondaryEmail || null,
			secondaryMailingAddress: record.secondaryMailingAddress || null,
			solicitedAt: record.solicitedAt ? new Date(Number(record.solicitedAt) * (record.solicitedAt.length <= 10 ? 1000 : 1)) : null,
		};
		let person = record.personId ? people.find((row) => row.id === record.personId) : undefined;
		if (!person) person = people.find((row) => row.parcelId === parcel!.id && norm(row.name) === norm(name));
		if (!person) {
			const id = newId("mbr");
			const row = { id, ...incoming, updatedAt: at };
			await db.insert(membershipPeople).values(row);
			people.push(row as typeof people[number]);
			await recordPerson(env, row, actorUserId, at);
			summary.created++;
			continue;
		}
		const decision = decideImport(personSnapshot(person), personSnapshot({ ...person, ...incoming }));
		if (decision === "skip") {
			summary.skipped++;
			continue;
		}
		await db.update(membershipPeople).set({ ...incoming, updatedAt: at }).where(eq(membershipPeople.id, person.id));
		Object.assign(person, incoming, { updatedAt: at });
		await recordPerson(env, person, actorUserId, at);
		summary.updated++;
	}
	return summary;
}

export async function importOfficersCsv(env: CloudflareEnv, text: string, actorUserId: string) {
	const db = getDb(env);
	const records = csvRecords(text);
	const officers = await db.select().from(membershipOfficers);
	const summary = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };
	const at = new Date();
	for (const [index, record] of records.entries()) {
		const office = record.office?.trim();
		const name = record.name?.trim();
		if (!office || !name) {
			summary.errors.push(`Row ${index + 2}: office and name are required`);
			continue;
		}
		const startedAt = parseMonthYear(record.fromYear, record.fromMonth, false) ?? at;
		const endedAt = parseMonthYear(record.toYear, record.toMonth, true);
		const incoming = { office, name, email: record.email || null, userId: null as string | null, startedAt, endedAt };
		let officer = record.officerId ? officers.find((row) => row.id === record.officerId) : undefined;
		if (!officer) {
			officer = officers.find((row) => norm(row.office) === norm(office) && norm(row.name) === norm(name) && seconds(row.startedAt) === seconds(startedAt));
		}
		if (!officer) {
			const id = newId("off");
			const row = { id, ...incoming };
			await db.insert(membershipOfficers).values(row);
			officers.push(row as typeof officers[number]);
			await recordOfficer(env, row, actorUserId, at);
			summary.created++;
			continue;
		}
		incoming.userId = officer.userId;
		const decision = decideImport(officerSnapshot(officer), officerSnapshot({ ...officer, ...incoming }));
		if (decision === "skip") {
			summary.skipped++;
			continue;
		}
		await db.update(membershipOfficers).set(incoming).where(eq(membershipOfficers.id, officer.id));
		Object.assign(officer, incoming);
		await recordOfficer(env, officer, actorUserId, at);
		summary.updated++;
	}
	return summary;
}
