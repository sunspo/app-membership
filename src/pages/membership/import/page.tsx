"use client";

import { useRef, useState } from "react";
import { Alert, Button, Input, Panel, Spinner } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { useCurrentUser } from "@mailflare/plugin-sdk/host/hooks/use-current-user";
import { membershipCanEdit } from "../../membership-access";

type Summary = { created: number; updated: number; skipped: number; errors: string[] };

export default function ImportExportPage() {
	const { t } = useLanguage();
	const canEdit = membershipCanEdit(useCurrentUser());
	const [asOf, setAsOf] = useState("");
	const [rosterSummary, setRosterSummary] = useState<Summary | null>(null);
	const [officerSummary, setOfficerSummary] = useState<Summary | null>(null);
	const [importing, setImporting] = useState<"roster" | "officers" | null>(null);
	const [importError, setImportError] = useState("");
	const rosterFile = useRef<HTMLInputElement>(null);
	const officerFile = useRef<HTMLInputElement>(null);

	async function download(kind: "roster" | "officers") {
		const params = new URLSearchParams({ kind });
		if (asOf) params.set("asOf", new Date(asOf).toISOString());
		const response = await authFetch(`/api/membership/export?${params}`);
		if (!response.ok) return;
		const blob = await response.blob();
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `membership-${kind}.csv`;
		link.click();
		URL.revokeObjectURL(url);
	}

	async function importFile(kind: "roster" | "officers", file: File | undefined) {
		if (!file || importing) return;
		setImporting(kind);
		setImportError("");
		if (kind === "officers") setOfficerSummary(null);
		else setRosterSummary(null);
		try {
			const csv = await file.text();
			const response = await authFetch("/api/membership/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, csv }) });
			const data = await response.json().catch(() => ({})) as Summary & { error?: string };
			if (!response.ok) {
				setImportError(data.error ?? t("membership.importFailed"));
				return;
			}
			if (kind === "officers") setOfficerSummary(data);
			else setRosterSummary(data);
		} catch {
			setImportError(t("membership.importFailed"));
		} finally {
			setImporting(null);
		}
	}

	return (
		<div className="relative flex h-full min-h-0 flex-col">
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-3xl bg-surface">
				<div className="flex min-h-[4.25rem] shrink-0 items-center border-b border-line px-5 py-3">
					<h1 className="text-xl font-normal text-fg max-md:text-lg">{t("membership.importExport")}</h1>
				</div>
				<div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-6">
					<Input type="datetime-local" value={asOf} onChange={(event) => setAsOf(event.target.value)} aria-label={t("membership.asOf")} />
					{importError && <Alert tone="danger" role="alert">{importError}</Alert>}
					<Panel className="space-y-3 p-4">
						<p className="font-medium text-fg">{t("membership.roster")}</p>
						<p className="text-sm text-fg-muted">{t("membership.importHelp")}</p>
						<div className="flex flex-wrap gap-2">
							<Button type="button" onClick={() => void download("roster")}>{t("membership.exportRoster")}</Button>
							{canEdit && <Button type="button" variant="outline" disabled={!!importing} onClick={() => rosterFile.current?.click()}>{t("membership.importRoster")}</Button>}
							<Input ref={rosterFile} type="file" accept=".csv,text/csv" className="hidden" aria-label={t("membership.importRoster")} onChange={(event) => { void importFile("roster", event.target.files?.[0]); event.target.value = ""; }} />
						</div>
						{importing === "roster" && <div className="flex items-center gap-2 text-sm text-fg-muted"><Spinner />{t("membership.importing")}</div>}
						{rosterSummary && <Alert tone={rosterSummary.errors?.length ? "warning" : "success"}>{t("membership.importDone")}: {t("membership.importSummary")} {rosterSummary.created} / {rosterSummary.updated} / {rosterSummary.skipped}</Alert>}
						{rosterSummary?.errors?.map((error) => <p key={error} className="text-sm text-danger">{error}</p>)}
					</Panel>
					<Panel className="space-y-3 p-4">
						<p className="font-medium text-fg">{t("membership.officers")}</p>
						<div className="flex flex-wrap gap-2">
							<Button type="button" onClick={() => void download("officers")}>{t("membership.exportOfficers")}</Button>
							{canEdit && <Button type="button" variant="outline" disabled={!!importing} onClick={() => officerFile.current?.click()}>{t("membership.importOfficers")}</Button>}
							<Input ref={officerFile} type="file" accept=".csv,text/csv" className="hidden" aria-label={t("membership.importOfficers")} onChange={(event) => { void importFile("officers", event.target.files?.[0]); event.target.value = ""; }} />
						</div>
						{importing === "officers" && <div className="flex items-center gap-2 text-sm text-fg-muted"><Spinner />{t("membership.importing")}</div>}
						{officerSummary && <Alert tone={officerSummary.errors?.length ? "warning" : "success"}>{t("membership.importDone")}: {t("membership.importSummary")} {officerSummary.created} / {officerSummary.updated} / {officerSummary.skipped}</Alert>}
						{officerSummary?.errors?.map((error) => <p key={error} className="text-sm text-danger">{error}</p>)}
					</Panel>
				</div>
			</div>
		</div>
	);
}
