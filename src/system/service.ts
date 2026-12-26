import { eq } from "drizzle-orm";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { membershipPeople } from "@mailflare/plugin-sdk/host/db/schema";
import { isMissingColumnError, isMissingTableError } from "@mailflare/plugin-sdk/host/lib/database-errors";
import { recordPerson } from "./history";
import { currentOfficer, normalizeEmailList, sortOfficers, validEmailList } from "./history-utils";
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

function noticeEligible(person: { legalNoticeEligible?: boolean | null }) {
	return person.legalNoticeEligible !== false;
}

function personEmails(person: { email: string | null; emailValid: boolean }) {
	return person.emailValid ? validEmailList(person.email) : [];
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
			let people;
			try {
				people = await getDb(env).select().from(membershipPeople);
			} catch (error) {
				if (!isMissingColumnError(error)) throw error;
				people = await getDb(env).select({
					id: membershipPeople.id,
					name: membershipPeople.name,
					email: membershipPeople.email,
					emailValid: membershipPeople.emailValid,
					mailingAddress: membershipPeople.mailingAddress,
					preferredDelivery: membershipPeople.preferredDelivery,
					alternateDelivery: membershipPeople.alternateDelivery,
					alternateAddress: membershipPeople.alternateAddress,
					legalRepName: membershipPeople.legalRepName,
					legalRepAddress: membershipPeople.legalRepAddress,
					legalRepEmail: membershipPeople.legalRepEmail,
					listOptOut: membershipPeople.listOptOut,
					secondaryEmail: membershipPeople.secondaryEmail,
					secondaryMailingAddress: membershipPeople.secondaryMailingAddress,
				}).from(membershipPeople);
			}
			const recipients: NoticeRecipient[] = [];
			for (const person of people) {
				if (!noticeEligible(person)) continue;
				if (person.listOptOut && !options.includeOptOut) {
					// 5220 opt-out applies to the membership list, not to statutory notices.
				}
				const emails = personEmails(person);
				const wantsEmail = person.preferredDelivery === "email" || person.preferredDelivery === "both";
				const wantsMail = person.preferredDelivery === "mail" || person.preferredDelivery === "both" || (wantsEmail && !emails.length);
				if (wantsEmail && emails.length) {
					for (const email of emails) {
						recipients.push({ personId: person.id, name: person.name, email, mailingAddress: person.mailingAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: email });
					}
				} else if (wantsEmail && person.alternateDelivery === "email" && person.alternateAddress) {
					const alternate = validEmailList(person.alternateAddress);
					for (const email of alternate.length ? alternate : [person.alternateAddress]) {
						recipients.push({ personId: person.id, name: person.name, email, mailingAddress: person.mailingAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: email });
					}
				}
				if (wantsMail) {
					const destination = person.mailingAddress || person.alternateAddress || "";
					if (destination) recipients.push({ personId: person.id, name: person.name, email: person.email, mailingAddress: person.mailingAddress, preferredDelivery: person.preferredDelivery, channel: "mail", destination });
				}
				for (const email of validEmailList(person.legalRepEmail)) {
					recipients.push({ personId: person.id, name: person.legalRepName || person.name, email, mailingAddress: person.legalRepAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: email, secondary: true });
				}
				if (person.legalRepAddress) recipients.push({ personId: person.id, name: person.legalRepName || person.name, email: person.legalRepEmail, mailingAddress: person.legalRepAddress, preferredDelivery: person.preferredDelivery, channel: "mail", destination: person.legalRepAddress, secondary: true });
				if (options.secondaryCopies) {
					for (const email of validEmailList(person.secondaryEmail)) {
						recipients.push({ personId: person.id, name: person.name, email, mailingAddress: person.secondaryMailingAddress, preferredDelivery: person.preferredDelivery, channel: "email", destination: email, secondary: true });
					}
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
		const email = patch.email !== undefined ? normalizeEmailList(patch.email) : person.email;
		const next = { ...person, ...patch, email, updatedAt: new Date() };
		await db.update(membershipPeople).set({ ...patch, email, updatedAt: next.updatedAt }).where(eq(membershipPeople.id, personId));
		await recordPerson(env, next, null);
	},
	async listOfficers(env: CloudflareEnv) {
		try {
			const officers = await listOfficersAsOf(env, null, false);
			return sortOfficers(officers.filter((officer) => currentOfficer({ endedAt: officer.endedAt })), "role");
		} catch (error) {
			if (isMissingTableError(error)) return [];
			throw error;
		}
	},
	async listRoster(env: CloudflareEnv) {
		return listRosterAsOf(env, null);
	},
};
