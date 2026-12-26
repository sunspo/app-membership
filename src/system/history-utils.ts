export const OFFICER_ROLE_ORDER = ["President", "Vice President", "Secretary", "Treasurer", "Director"] as const;
export type OfficerSort = "role" | "term-role" | "role-term";
export type Occupancy = "owner_occupied" | "rented" | "vacant" | "undeveloped";
export type Delivery = "mail" | "email" | "both";

export type ParcelSnapshot = { propertyAddress: string; occupancy: Occupancy };
export type PersonSnapshot = {
	parcelId: string;
	name: string;
	mailingAddress: string | null;
	email: string | null;
	emailValid: boolean;
	preferredDelivery: Delivery;
	alternateDelivery: Delivery | null;
	alternateAddress: string | null;
	legalRepName: string | null;
	legalRepAddress: string | null;
	legalRepEmail: string | null;
	listOptOut: boolean;
	secondaryEmail: string | null;
	secondaryMailingAddress: string | null;
	solicitedAt: number | null;
};
export type OfficerSnapshot = {
	office: string;
	name: string;
	email: string | null;
	userId: string | null;
	startedAt: number | null;
	endedAt: number | null;
};

export type RevisionRow = { entityId: string; recordedAt: number; removed: boolean; snapshot: string };

export type RosterParcel = {
	id: string;
	propertyAddress: string;
	occupancy: string;
	people: Array<PersonSnapshot & { id: string }>;
};

export type OfficerRow = OfficerSnapshot & { id: string };

export function seconds(value: Date | number | null | undefined): number | null {
	if (value == null) return null;
	if (typeof value === "number") return value;
	return Math.floor(value.getTime() / 1000);
}

export function dateFromSeconds(value: number | null | undefined): Date | null {
	return value == null ? null : new Date(value * 1000);
}

export function parcelSnapshot(row: { propertyAddress: string; occupancy: string }): string {
	return JSON.stringify({ propertyAddress: row.propertyAddress, occupancy: row.occupancy });
}

export function personSnapshot(row: {
	parcelId: string;
	name: string;
	mailingAddress?: string | null;
	email?: string | null;
	emailValid?: boolean | null;
	preferredDelivery?: string | null;
	alternateDelivery?: string | null;
	alternateAddress?: string | null;
	legalRepName?: string | null;
	legalRepAddress?: string | null;
	legalRepEmail?: string | null;
	listOptOut?: boolean | null;
	secondaryEmail?: string | null;
	secondaryMailingAddress?: string | null;
	solicitedAt?: Date | number | null;
}): string {
	const snap: PersonSnapshot = {
		parcelId: row.parcelId,
		name: row.name,
		mailingAddress: row.mailingAddress ?? null,
		email: row.email ?? null,
		emailValid: row.emailValid !== false,
		preferredDelivery: (row.preferredDelivery as Delivery) || "mail",
		alternateDelivery: (row.alternateDelivery as Delivery | null) ?? null,
		alternateAddress: row.alternateAddress ?? null,
		legalRepName: row.legalRepName ?? null,
		legalRepAddress: row.legalRepAddress ?? null,
		legalRepEmail: row.legalRepEmail ?? null,
		listOptOut: !!row.listOptOut,
		secondaryEmail: row.secondaryEmail ?? null,
		secondaryMailingAddress: row.secondaryMailingAddress ?? null,
		solicitedAt: seconds(row.solicitedAt ?? null),
	};
	return JSON.stringify(snap);
}

export function officerSnapshot(row: {
	office: string;
	name: string;
	email?: string | null;
	userId?: string | null;
	startedAt?: Date | number | null;
	endedAt?: Date | number | null;
}): string {
	const snap: OfficerSnapshot = {
		office: row.office,
		name: row.name,
		email: row.email ?? null,
		userId: row.userId ?? null,
		startedAt: seconds(row.startedAt ?? null),
		endedAt: seconds(row.endedAt ?? null),
	};
	return JSON.stringify(snap);
}

export function snapshotsEqual(left: string, right: string): boolean {
	return left === right;
}

export function latestRevisions(rows: RevisionRow[], asOf: number): Map<string, RevisionRow> {
	const latest = new Map<string, RevisionRow>();
	for (const row of rows) {
		if (row.recordedAt > asOf) continue;
		const current = latest.get(row.entityId);
		if (!current || row.recordedAt > current.recordedAt || (row.recordedAt === current.recordedAt && row.snapshot > current.snapshot)) {
			latest.set(row.entityId, row);
		}
	}
	return latest;
}

export function reconstructRoster(
	parcels: RevisionRow[],
	people: RevisionRow[],
	asOf: number,
): RosterParcel[] {
	const parcelLatest = latestRevisions(parcels, asOf);
	const personLatest = latestRevisions(people, asOf);
	const roster: RosterParcel[] = [];
	for (const [id, revision] of parcelLatest) {
		if (revision.removed) continue;
		const snap = JSON.parse(revision.snapshot) as ParcelSnapshot;
		const members: Array<PersonSnapshot & { id: string }> = [];
		for (const [personId, personRevision] of personLatest) {
			if (personRevision.removed) continue;
			const person = JSON.parse(personRevision.snapshot) as PersonSnapshot;
			if (person.parcelId !== id) continue;
			members.push({ id: personId, ...person });
		}
		members.sort((a, b) => a.name.localeCompare(b.name));
		roster.push({ id, propertyAddress: snap.propertyAddress, occupancy: snap.occupancy, people: members });
	}
	roster.sort((a, b) => a.propertyAddress.localeCompare(b.propertyAddress));
	return roster;
}

export function reconstructOfficers(rows: RevisionRow[], asOf: number, inOfficeOnly: boolean): OfficerRow[] {
	const latest = latestRevisions(rows, asOf);
	const officers: OfficerRow[] = [];
	for (const [id, revision] of latest) {
		if (revision.removed) continue;
		const snap = JSON.parse(revision.snapshot) as OfficerSnapshot;
		if (inOfficeOnly) {
			if (snap.startedAt != null && snap.startedAt > asOf) continue;
			if (snap.endedAt != null && snap.endedAt < asOf) continue;
		}
		officers.push({ id, ...snap });
	}
	return officers;
}

export function roleRank(office: string): number {
	const index = OFFICER_ROLE_ORDER.indexOf(office as typeof OFFICER_ROLE_ORDER[number]);
	return index === -1 ? OFFICER_ROLE_ORDER.length : index;
}

export function sortOfficers<T extends { office: string; name: string; startedAt: number | null }>(officers: T[], sort: OfficerSort): T[] {
	return [...officers].sort((left, right) => {
		const role = roleRank(left.office) - roleRank(right.office) || left.office.localeCompare(right.office);
		const name = left.name.localeCompare(right.name);
		const term = (left.startedAt ?? 0) - (right.startedAt ?? 0);
		if (sort === "term-role") return term || role || name;
		if (sort === "role-term") return role || term || name;
		return role || name;
	});
}

export function monthStart(year: number, month: number): Date {
	return new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
}

export function monthEnd(year: number, month: number): Date {
	return new Date(Date.UTC(year, month, 0, 23, 59, 59));
}

export function monthParts(value: Date | number | null | undefined): { year: string; month: string } {
	const date = typeof value === "number" ? dateFromSeconds(value) : value ?? null;
	if (!date) return { year: "", month: "" };
	return { year: String(date.getUTCFullYear()), month: String(date.getUTCMonth() + 1).padStart(2, "0") };
}

export function parseMonthYear(year: string | undefined, month: string | undefined, end: boolean): Date | null {
	if (!year?.trim() || !month?.trim()) return null;
	const y = Number(year);
	const m = Number(month);
	if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) return null;
	return end ? monthEnd(y, m) : monthStart(y, m);
}

export function norm(value: string | null | undefined): string {
	return (value ?? "").trim().toLowerCase();
}

export function csvEscape(value: string): string {
	if (/[",\n\r]/.test(value)) return `"${value.replaceAll("\"", "\"\"")}"`;
	return value;
}

export function toCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
	const lines = [headers.map(csvEscape).join(",")];
	for (const row of rows) {
		lines.push(row.map((cell) => csvEscape(cell == null ? "" : String(cell))).join(","));
	}
	return `${lines.join("\n")}\n`;
}

export function parseCsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = "";
	let quoted = false;
	const source = text.replace(/^\uFEFF/, "");
	for (let i = 0; i < source.length; i++) {
		const ch = source[i];
		if (quoted) {
			if (ch === "\"") {
				if (source[i + 1] === "\"") {
					cell += "\"";
					i++;
				} else quoted = false;
			} else cell += ch;
			continue;
		}
		if (ch === "\"") quoted = true;
		else if (ch === ",") {
			row.push(cell);
			cell = "";
		} else if (ch === "\n") {
			row.push(cell);
			if (row.some((value) => value !== "")) rows.push(row);
			row = [];
			cell = "";
		} else if (ch !== "\r") cell += ch;
	}
	row.push(cell);
	if (row.some((value) => value !== "")) rows.push(row);
	return rows;
}

export function csvRecords(text: string): Record<string, string>[] {
	const rows = parseCsv(text);
	if (!rows.length) return [];
	const headers = rows[0].map((header) => header.trim());
	return rows.slice(1).map((row) => {
		const record: Record<string, string> = {};
		headers.forEach((header, index) => {
			record[header] = (row[index] ?? "").trim();
		});
		return record;
	});
}

export const ROSTER_CSV_HEADERS = [
	"parcelId", "personId", "propertyAddress", "occupancy", "name", "mailingAddress", "email", "emailValid",
	"preferredDelivery", "alternateDelivery", "alternateAddress", "legalRepName", "legalRepAddress", "legalRepEmail",
	"listOptOut", "secondaryEmail", "secondaryMailingAddress", "solicitedAt",
];

export const OFFICER_CSV_HEADERS = ["officerId", "office", "name", "email", "fromYear", "fromMonth", "toYear", "toMonth"];

export function rosterToCsv(roster: RosterParcel[]): string {
	const rows: Array<Array<string | number | boolean | null>> = [];
	for (const parcel of roster) {
		for (const person of parcel.people) {
			rows.push([
				parcel.id, person.id, parcel.propertyAddress, parcel.occupancy, person.name, person.mailingAddress, person.email,
				person.emailValid, person.preferredDelivery, person.alternateDelivery, person.alternateAddress, person.legalRepName,
				person.legalRepAddress, person.legalRepEmail, person.listOptOut, person.secondaryEmail, person.secondaryMailingAddress,
				person.solicitedAt,
			]);
		}
	}
	return toCsv(ROSTER_CSV_HEADERS, rows);
}

export function officersToCsv(officers: OfficerRow[]): string {
	return toCsv(OFFICER_CSV_HEADERS, officers.map((officer) => {
		const from = monthParts(officer.startedAt);
		const to = monthParts(officer.endedAt);
		return [officer.id, officer.office, officer.name, officer.email, from.year, from.month, to.year, to.month];
	}));
}

export type ImportDecision = "skip" | "update" | "create";

export function decideImport(current: string | null, incoming: string): ImportDecision {
	if (current == null) return "create";
	return snapshotsEqual(current, incoming) ? "skip" : "update";
}

export function parseAsOf(value: string | null): Date | null {
	if (!value) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

export function currentOfficer(officer: { endedAt: Date | number | null }, now = new Date()): boolean {
	const ended = seconds(officer.endedAt);
	return ended == null || ended > Math.floor(now.getTime() / 1000);
}
