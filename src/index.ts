import { definePlugin } from "@mailflare/plugin-sdk";

export default definePlugin({
	id: "app-membership",
	version: "1.0.0-capri.5",
	mailflare: ">=0.5.0",
	name: "Membership",
	description: "Association roster, notice delivery, and membership-list opt-out.",
	capabilities: [],
	registers: {
		services: {
			"membership.v1": {
				getPerson: async (env, personId) => (await import("./system/service")).membershipService.getPerson(env as CloudflareEnv, personId as string),
				listNoticeRecipients: async (env, options) => (await import("./system/service")).membershipService.listNoticeRecipients(env as CloudflareEnv, options as { includeOptOut?: boolean; secondaryCopies?: boolean }),
				listMembershipList: async (env) => (await import("./system/service")).membershipService.listMembershipList(env as CloudflareEnv),
				recordDeliveryPreference: async (env, personId, patch) => (await import("./system/service")).membershipService.recordDeliveryPreference(env as CloudflareEnv, personId as string, patch as never),
				listOfficers: async (env) => (await import("./system/service")).membershipService.listOfficers(env as CloudflareEnv),
			},
		},
	},
});
