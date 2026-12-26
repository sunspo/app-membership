import { eq } from "drizzle-orm";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { membershipPeople } from "@mailflare/plugin-sdk/host/db/schema";
import { isMissingTableError } from "@mailflare/plugin-sdk/host/lib/database-errors";
import { recordPerson } from "./history";
import { currentOfficer } from "./history-utils";
import { listOfficersAsOf, listRosterAsOf } from "./history";

export type NoticeRecipient = {
	personId: string;
	name: string;
	email: string | null;
	mailingAddress: string | null;
	preferredDelivery: "mail" | "email" | "both";
	channel: "email" | "mail";
	destination: string;
	secondary?: boolean;
};

function emailOk(person: { email: string | null; emailValid: boolean }) {
	return !!person.email && person.emailValid && /^\S+@\S+\.\S+$/.test(person.email);
}

export const membershipService = {
	async getPerson(env: CloudflareEnv, personId: string) {
		try {
			const [person] = await getDb(env).select().from(membershipPeople).where(eq(membershipPeople.id, personId)).limit(1);
			return person ?? null;
		} catch (error) {
			if (isMissingTableError(error)) return null;
			throw error;
		}
	},
	async listNoticeRecipients(env: CloudflareEnv, options: { includeOptOut?: boolean; secondaryCopies?: boolean } = {}) {
		try {
			const people = await getDb(env).select().from(membershipPeople);
			const recipients: NoticeRecipient[] = [];
			for (const person of people) {
				if (person.listOptOut && !options.includeOptOut) {
					// 5220 opt-out applies to the membership list, not to statutory notices.
				}
				const wantsEmail = person.preferredDelivery === "email" || person.preferredDelivery === "both";
				const wantsMail = person.preferredDelivery === "mail" || person.preferredDelivery === "both" || (wantsEmail && !emailOk(person));
				if (wantsEmail && emailOk(person)) {
					recipients.push({ personId: person.id, name: person.name, email: person.email, mailingAddress: person.mailingAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: person.email! });
				} else if (wantsEmail && person.alternateDelivery === "email" && person.alternateAddress) {
					recipients.push({ personId: person.id, name: person.name, email: person.alternateAddress, mailingAddress: person.mailingAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: person.alternateAddress });
				}
				if (wantsMail) {
					const destination = person.mailingAddress || person.alternateAddress || "";
					if (destination) recipients.push({ personId: person.id, name: person.name, email: person.email, mailingAddress: person.mailingAddress, preferredDelivery: person.preferredDelivery, channel: "mail", destination });
				}
				if (person.legalRepEmail) recipients.push({ personId: person.id, name: person.legalRepName || person.name, email: person.legalRepEmail, mailingAddress: person.legalRepAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: person.legalRepEmail, secondary: true });
				if (person.legalRepAddress) recipients.push({ personId: person.id, name: person.legalRepName || person.name, email: person.legalRepEmail, mailingAddress: person.legalRepAddress, preferredDelivery: person.preferredDelivery, channel: "mail", destination: person.legalRepAddress, secondary: true });
				if (options.secondaryCopies) {
					if (person.secondaryEmail) recipients.push({ personId: person.id, name: person.name, email: person.secondaryEmail, mailingAddress: person.secondaryMailingAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: person.secondaryEmail, secondary: true });
					if (person.secondaryMailingAddress) recipients.push({ personId: person.id, name: person.name, email: person.email, mailingAddress: person.secondaryMailingAddress, preferredDelivery: person.preferredDelivery, channel: "mail", destination: person.secondaryMailingAddress, secondary: true });
				}
			}
			return recipients;
		} catch (error) {
			if (isMissingTableError(error)) return [];
			throw error;
		}
	},
	async listMembershipList(env: CloudflareEnv) {
		try {
			const people = await getDb(env).select().from(membershipPeople);
			return people.filter((person) => !person.listOptOut);
		} catch (error) {
			if (isMissingTableError(error)) return [];
			throw error;
		}
	},
	async recordDeliveryPreference(env: CloudflareEnv, personId: string, patch: Partial<{ preferredDelivery: "mail" | "email" | "both"; mailingAddress: string | null; email: string | null; emailValid: boolean }>) {
		const db = getDb(env);
		const [person] = await db.select().from(membershipPeople).where(eq(membershipPeople.id, personId)).limit(1);
		if (!person) return;
		const next = { ...person, ...patch, updatedAt: new Date() };
		await db.update(membershipPeople).set({ ...patch, updatedAt: next.updatedAt }).where(eq(membershipPeople.id, personId));
		await recordPerson(env, next, null);
	},
	async listOfficers(env: CloudflareEnv) {
		try {
			const officers = await listOfficersAsOf(env, null, false);
			return officers.filter((officer) => currentOfficer({ endedAt: officer.endedAt }));
		} catch (error) {
			if (isMissingTableError(error)) return [];
			throw error;
		}
	},
	async listRoster(env: CloudflareEnv) {
		return listRosterAsOf(env, null);
	},
};
