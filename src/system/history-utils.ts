export const OFFICER_ROLE_ORDER = ["President", "Vice President", "Secretary", "Treasurer", "Director"] as const;
export type OfficerSort = "role" | "term-role" | "role-term";
export type Occupancy = "owner_occupied" | "rented" | "vacant" | "undeveloped";
export type Delivery = "mail" | "email" | "both";
export const TITLEHOLDER_TYPES = ["individual", "co_owners", "trust", "llc", "corporation", "partnership", "estate"] as const;
export type TitleholderType = typeof TITLEHOLDER_TYPES[number];
export const VOTING_TITLES = [
	"Owner", "Member", "Co-owner", "Joint owner", "Trustee", "Co-trustee",
	"Manager", "Managing member", "Authorized representative", "Designated voting representative",
	"Corporate officer", "Authorized agent", "Designated representative",
	"General partner", "Designated agent", "Executor", "Administrator", "Personal representative",
] as const;
export type VotingTitle = typeof VOTING_TITLES[number];

export type ParcelSnapshot = { propertyAddress: string; occupancy: Occupancy; titleholderType: TitleholderType; titleholderName: string | null };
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
	votingTitle: string | null;
	legalNoticeEligible: boolean;
	votingEligible: boolean;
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
	titleholderType: TitleholderType;
	titleholderName: string | null;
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

export function isTitleholderType(value: string | null | undefined): value is TitleholderType {
	return TITLEHOLDER_TYPES.includes(value as TitleholderType);
}

export function defaultVotingTitle(type: TitleholderType): VotingTitle {
	if (type === "co_owners") return "Co-owner";
	if (type === "trust") return "Trustee";
	if (type === "llc") return "Managing member";
	if (type === "corporation") return "Corporate officer";
	if (type === "partnership") return "General partner";
	if (type === "estate") return "Personal representative";
	return "Owner";
}

export function inferTitleholderType(names: string[]): TitleholderType {
	const blob = names.join(" ").toLowerCase();
	if (/\b(trust|trustee)\b/.test(blob)) return "trust";
	if (/\b(llc|l\.l\.c\.)\b/.test(blob)) return "llc";
	if (/\b(inc|corp|corporation|incorporated)\b/.test(blob)) return "corporation";
	if (/\b(partnership|llp)\b/.test(blob) || /\blp\b/.test(blob)) return "partnership";
	if (/\b(estate|executor|administrator)\b/.test(blob)) return "estate";
	if (names.filter((name) => name.trim()).length > 1) return "co_owners";
	return "individual";
}

export function splitEmailList(value: string | null | undefined): string[] {
	const seen = new Set<string>();
	const emails: string[] = [];
	for (const part of (value ?? "").split(/[;,]/)) {
		const email = part.trim();
		if (!email) continue;
		const key = email.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		emails.push(email);
	}
	return emails;
}

export function normalizeEmailList(value: string | null | undefined): string | null {
	const emails = splitEmailList(value);
	return emails.length ? emails.join("; ") : null;
}

export function validEmailList(value: string | null | undefined): string[] {
	return splitEmailList(value).filter((email) => /^\S+@\S+\.\S+$/.test(email));
}

export function parcelHasRequiredPeople(people: Array<{ legalNoticeEligible?: boolean | null; votingEligible?: boolean | null }>): boolean {
	return people.some((person) => person.legalNoticeEligible !== false) && people.some((person) => person.votingEligible !== false);
}

export function parcelSnapshot(row: { propertyAddress: string; occupancy: string; titleholderType?: string | null; titleholderName?: string | null }): string {
	const snap: ParcelSnapshot = {
		propertyAddress: row.propertyAddress,
		occupancy: (row.occupancy as Occupancy) || "owner_occupied",
		titleholderType: isTitleholderType(row.titleholderType) ? row.titleholderType : "individual",
		titleholderName: row.titleholderName ?? null,
	};
	return JSON.stringify(snap);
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
	votingTitle?: string | null;
	legalNoticeEligible?: boolean | null;
	votingEligible?: boolean | null;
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
		votingTitle: row.votingTitle ?? null,
		legalNoticeEligible: row.legalNoticeEligible !== false,
		votingEligible: row.votingEligible !== false,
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
		const snap = JSON.parse(revision.snapshot) as Partial<ParcelSnapshot> & { propertyAddress: string; occupancy: string };
		const members: Array<PersonSnapshot & { id: string }> = [];
		for (const [personId, personRevision] of personLatest) {
			if (personRevision.removed) continue;
			const person = JSON.parse(personSnapshot(JSON.parse(personRevision.snapshot) as Parameters<typeof personSnapshot>[0])) as PersonSnapshot;
			if (person.parcelId !== id) continue;
			members.push({ id: personId, ...person });
		}
		members.sort((a, b) => comparePersonName(a.name, b.name));
		roster.push({
			id,
			propertyAddress: snap.propertyAddress,
			occupancy: snap.occupancy,
			titleholderType: isTitleholderType(snap.titleholderType) ? snap.titleholderType : (members.length > 1 ? "co_owners" : "individual"),
			titleholderName: snap.titleholderName ?? members[0]?.name ?? null,
			people: members,
		});
	}
	return sortRosterParcels(roster);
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
	"parcelId", "personId", "propertyAddress", "occupancy", "titleholderType", "titleholderName",
	"name", "votingTitle", "legalNoticeEligible", "votingEligible", "mailingAddress", "email", "emailValid",
	"preferredDelivery", "alternateDelivery", "alternateAddress", "legalRepName", "legalRepAddress", "legalRepEmail",
	"listOptOut", "secondaryEmail", "secondaryMailingAddress", "solicitedAt",
];

export const OFFICER_CSV_HEADERS = ["officerId", "office", "name", "email", "fromYear", "fromMonth", "toYear", "toMonth"];

export function rosterToCsv(roster: RosterParcel[]): string {
	const rows: Array<Array<string | number | boolean | null>> = [];
	for (const parcel of roster) {
		for (const person of parcel.people) {
			rows.push([
				parcel.id, person.id, parcel.propertyAddress, parcel.occupancy, parcel.titleholderType, parcel.titleholderName,
				person.name, person.votingTitle, person.legalNoticeEligible, person.votingEligible, person.mailingAddress, person.email,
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

export type RosterView = "parcels" | "members";
export type ParcelSort = "street" | "address";
export type MemberSort = "name" | "first" | "address";
export const PARCEL_COLUMNS = ["address", "occupancy", "titleholderType", "titleholderName", "people", "mailingAddress", "email", "delivery", "legalNoticeEligible", "votingEligible", "listOptOut", "emailStatus"] as const;
export const MEMBER_COLUMNS = ["name", "address", "votingTitle", "email", "delivery", "occupancy", "titleholderType", "titleholderName", "mailingAddress", "legalNoticeEligible", "votingEligible", "listOptOut", "emailStatus"] as const;
export type ParcelColumn = typeof PARCEL_COLUMNS[number];
export type MemberColumn = typeof MEMBER_COLUMNS[number];
export type RosterPrefs = {
	view: RosterView;
	parcelSort: ParcelSort;
	memberSort: MemberSort;
	parcelColumns: ParcelColumn[];
	memberColumns: MemberColumn[];
};

export const DEFAULT_PARCEL_COLUMNS: ParcelColumn[] = ["address", "occupancy", "titleholderType", "titleholderName", "people"];
export const DEFAULT_MEMBER_COLUMNS: MemberColumn[] = ["name", "address", "votingTitle", "email", "delivery"];
export const DEFAULT_ROSTER_PREFS: RosterPrefs = {
	view: "parcels",
	parcelSort: "street",
	memberSort: "name",
	parcelColumns: DEFAULT_PARCEL_COLUMNS,
	memberColumns: DEFAULT_MEMBER_COLUMNS,
};

export function parseStreetAddress(address: string): { street: string; number: number | null } {
	const trimmed = address.trim();
	const match = /^(\d+)\s+(.*)$/.exec(trimmed);
	if (!match) return { street: trimmed, number: null };
	return { street: match[2].trim(), number: Number(match[1]) };
}

export function compareParcelAddress(left: string, right: string, sort: ParcelSort = "street"): number {
	if (sort === "address") return left.localeCompare(right, undefined, { sensitivity: "base" });
	const a = parseStreetAddress(left);
	const b = parseStreetAddress(right);
	return a.street.localeCompare(b.street, undefined, { sensitivity: "base" })
		|| ((a.number ?? Number.POSITIVE_INFINITY) - (b.number ?? Number.POSITIVE_INFINITY))
		|| left.localeCompare(right, undefined, { sensitivity: "base" });
}

export function splitPersonName(name: string): { last: string; first: string } {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length <= 1) return { last: parts[0] ?? "", first: "" };
	return { last: parts[parts.length - 1], first: parts.slice(0, -1).join(" ") };
}

export function comparePersonName(left: string, right: string, sort: MemberSort = "name"): number {
	if (sort === "first") return left.localeCompare(right, undefined, { sensitivity: "base" });
	const a = splitPersonName(left);
	const b = splitPersonName(right);
	return a.last.localeCompare(b.last, undefined, { sensitivity: "base" })
		|| a.first.localeCompare(b.first, undefined, { sensitivity: "base" })
		|| left.localeCompare(right, undefined, { sensitivity: "base" });
}

export function sortRosterParcels<T extends { propertyAddress: string }>(parcels: T[], sort: ParcelSort = "street"): T[] {
	return [...parcels].sort((left, right) => compareParcelAddress(left.propertyAddress, right.propertyAddress, sort));
}

export function sortRosterMembers<T extends { name: string; propertyAddress: string }>(members: T[], sort: MemberSort = "name"): T[] {
	return [...members].sort((left, right) => {
		if (sort === "address") return compareParcelAddress(left.propertyAddress, right.propertyAddress, "street") || comparePersonName(left.name, right.name, "name");
		return comparePersonName(left.name, right.name, sort) || compareParcelAddress(left.propertyAddress, right.propertyAddress, "street");
	});
}

function allowedColumns<T extends string>(value: unknown, allowed: readonly T[], fallback: T[]): T[] {
	if (!Array.isArray(value)) return [...fallback];
	const next = value.filter((item): item is T => typeof item === "string" && (allowed as readonly string[]).includes(item));
	return next.length ? [...new Set(next)] : [...fallback];
}

export function parseRosterPrefs(value: unknown): RosterPrefs {
	const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
	return {
		view: raw.view === "members" ? "members" : "parcels",
		parcelSort: raw.parcelSort === "address" ? "address" : "street",
		memberSort: raw.memberSort === "first" || raw.memberSort === "address" ? raw.memberSort : "name",
		parcelColumns: allowedColumns(raw.parcelColumns, PARCEL_COLUMNS, DEFAULT_PARCEL_COLUMNS),
		memberColumns: allowedColumns(raw.memberColumns, MEMBER_COLUMNS, DEFAULT_MEMBER_COLUMNS),
	};
}
