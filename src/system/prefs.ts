import { eq } from "drizzle-orm";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { pluginRecords } from "@mailflare/plugin-sdk/host/db/schema";
import { isMissingTableError } from "@mailflare/plugin-sdk/host/lib/database-errors";
import { DEFAULT_ROSTER_PREFS, parseRosterPrefs, type RosterPrefs } from "./history-utils";

const PLUGIN_ID = "app-membership";
const COLLECTION = "roster-prefs";

function recordKey(userId: string): string {
	return `${PLUGIN_ID}/${COLLECTION}/${userId}`;
}

export async function readRosterPrefs(env: CloudflareEnv, userId: string): Promise<RosterPrefs> {
	try {
		const [row] = await getDb(env).select().from(pluginRecords).where(eq(pluginRecords.id, recordKey(userId))).limit(1);
		if (!row) return { ...DEFAULT_ROSTER_PREFS, parcelColumns: [...DEFAULT_ROSTER_PREFS.parcelColumns], memberColumns: [...DEFAULT_ROSTER_PREFS.memberColumns] };
		return parseRosterPrefs(JSON.parse(row.data));
	} catch (error) {
		if (isMissingTableError(error)) return parseRosterPrefs(null);
		throw error;
	}
}

export async function writeRosterPrefs(env: CloudflareEnv, userId: string, value: unknown): Promise<RosterPrefs> {
	const prefs = parseRosterPrefs(value);
	const now = new Date();
	const data = JSON.stringify(prefs);
	await getDb(env)
		.insert(pluginRecords)
		.values({ id: recordKey(userId), pluginId: PLUGIN_ID, collection: COLLECTION, recordId: userId, data, indexKey: null, sortValue: null, updatedAt: now })
		.onConflictDoUpdate({ target: pluginRecords.id, set: { data, updatedAt: now } });
	return prefs;
}
