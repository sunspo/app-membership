"use client";

import { useEffect, useState } from "react";
import { Button, Input, Panel, Select } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { Printer } from "@mailflare/plugin-sdk/host/components/icons";
import { useCurrentUser } from "@mailflare/plugin-sdk/host/hooks/use-current-user";
import { membershipCanEdit } from "../../membership-access";

type Officer = { id: string; office: string; name: string; email: string | null; startedAt: number | null; endedAt: number | null };

function parts(value: number | null) {
	if (value == null) return { year: "", month: "" };
	const date = new Date(value * 1000);
	return { year: String(date.getUTCFullYear()), month: String(date.getUTCMonth() + 1).padStart(2, "0") };
}

function termLabel(officer: Officer) {
	const from = parts(officer.startedAt);
	const to = parts(officer.endedAt);
	const start = from.year ? `${from.month}/${from.year}` : "";
	const end = to.year ? `${to.month}/${to.year}` : "";
	return [start, end].filter(Boolean).join(" – ");
}

export default function OfficersPage() {
	const { t } = useLanguage();
	const canEdit = membershipCanEdit(useCurrentUser());
	const [officers, setOfficers] = useState<Officer[]>([]);
	const [office, setOffice] = useState("President");
	const [officerName, setOfficerName] = useState("");
	const [email, setEmail] = useState("");
	const [fromYear, setFromYear] = useState(String(new Date().getUTCFullYear()));
	const [fromMonth, setFromMonth] = useState(String(new Date().getUTCMonth() + 1).padStart(2, "0"));
	const [toYear, setToYear] = useState("");
	const [toMonth, setToMonth] = useState("");
	const [sort, setSort] = useState("role");
	const [asOf, setAsOf] = useState("");

	async function load(nextSort = sort, nextAsOf = asOf) {
		const params = new URLSearchParams({ sort: nextSort });
		if (nextAsOf) params.set("asOf", new Date(nextAsOf).toISOString());
		const response = await authFetch(`/api/membership/officers?${params}`);
		if (!response.ok) return;
		const data = await response.json() as { officers: Officer[] };
		setOfficers(data.officers ?? []);
	}

	useEffect(() => {
		void authFetch("/api/membership/officers?sort=role").then(async (response) => {
			if (!response.ok) return;
			const data = await response.json() as { officers: Officer[] };
			setOfficers(data.officers ?? []);
		});
	}, []);

	async function addOfficer(event: React.FormEvent) {
		event.preventDefault();
		const response = await authFetch("/api/membership/officers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ office, name: officerName, email, fromYear, fromMonth, toYear, toMonth }) });
		if (response.ok) {
			setOfficerName("");
			setEmail("");
			await load();
		}
	}

	async function saveTerm(officer: Officer, patch: Record<string, string>) {
		if (!canEdit || asOf) return;
		await authFetch("/api/membership/officers", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ id: officer.id, ...patch }),
		});
		await load();
	}

	async function endTerm(officer: Officer) {
		const now = new Date();
		await saveTerm(officer, { toYear: String(now.getUTCFullYear()), toMonth: String(now.getUTCMonth() + 1).padStart(2, "0") });
	}

	return (
		<div className="relative flex h-full min-h-0 flex-col">
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-3xl bg-surface print:overflow-visible print:rounded-none">
				<div className="flex min-h-[4.25rem] shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
					<h1 className="text-xl font-normal text-fg max-md:text-lg">{t("membership.officers")}</h1>
					<Button type="button" variant="outline" className="print:hidden" onClick={() => window.print()}><Printer size={16} />{t("membership.print")}</Button>
				</div>
				<div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-6">
					<div className="grid gap-2 md:grid-cols-2 print:hidden">
						<Select value={sort} onChange={(event) => { setSort(event.target.value); void load(event.target.value, asOf); }}>
							<option value="role">{t("membership.sortRole")}</option>
							<option value="term-role">{t("membership.sortTermRole")}</option>
							<option value="role-term">{t("membership.sortRoleTerm")}</option>
						</Select>
						<Input type="datetime-local" value={asOf} onChange={(event) => { setAsOf(event.target.value); void load(sort, event.target.value); }} aria-label={t("membership.asOf")} />
					</div>
					{canEdit && !asOf && (
						<Panel className="space-y-3 p-4 print:hidden">
							<form className="grid gap-2 md:grid-cols-2" onSubmit={(event) => void addOfficer(event)}>
								<Select value={office} onChange={(event) => setOffice(event.target.value)}>
									<option value="President">{t("membership.officePresident")}</option>
									<option value="Vice President">{t("membership.officeVicePresident")}</option>
									<option value="Secretary">{t("membership.officeSecretary")}</option>
									<option value="Treasurer">{t("membership.officeTreasurer")}</option>
									<option value="Director">{t("membership.officeDirector")}</option>
								</Select>
								<Input value={officerName} onChange={(event) => setOfficerName(event.target.value)} placeholder={t("membership.officerName")} />
								<Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("membership.email")} />
								<div className="grid grid-cols-2 gap-2">
									<Input value={fromMonth} onChange={(event) => setFromMonth(event.target.value)} placeholder={t("membership.fromMonth")} />
									<Input value={fromYear} onChange={(event) => setFromYear(event.target.value)} placeholder={t("membership.fromYear")} />
								</div>
								<div className="grid grid-cols-2 gap-2">
									<Input value={toMonth} onChange={(event) => setToMonth(event.target.value)} placeholder={t("membership.toMonth")} />
									<Input value={toYear} onChange={(event) => setToYear(event.target.value)} placeholder={t("membership.toYear")} />
								</div>
								<Button type="submit">{t("membership.addOfficer")}</Button>
							</form>
						</Panel>
					)}
					{officers.map((officer) => {
						const from = parts(officer.startedAt);
						const to = parts(officer.endedAt);
						return (
							<Panel key={officer.id} className="space-y-3 p-4">
								<div className="flex flex-wrap items-center justify-between gap-3">
									<div>
										<p className="font-medium text-fg">{officer.office}: {officer.name}</p>
										<p className="text-sm text-fg-muted">{termLabel(officer)}{officer.email ? ` · ${officer.email}` : ""}</p>
									</div>
									{canEdit && !asOf && !officer.endedAt && <Button type="button" variant="outline" className="print:hidden" onClick={() => void endTerm(officer)}>{t("membership.endTerm")}</Button>}
								</div>
								{canEdit && !asOf && (
									<div className="grid gap-2 md:grid-cols-4 print:hidden">
										<Input defaultValue={from.month} placeholder={t("membership.fromMonth")} onBlur={(event) => void saveTerm(officer, { fromMonth: event.target.value, fromYear: from.year })} />
										<Input defaultValue={from.year} placeholder={t("membership.fromYear")} onBlur={(event) => void saveTerm(officer, { fromMonth: from.month, fromYear: event.target.value })} />
										<Input defaultValue={to.month} placeholder={t("membership.toMonth")} onBlur={(event) => void saveTerm(officer, { toMonth: event.target.value, toYear: to.year })} />
										<Input defaultValue={to.year} placeholder={t("membership.toYear")} onBlur={(event) => void saveTerm(officer, { toMonth: to.month, toYear: event.target.value })} />
									</div>
								)}
							</Panel>
						);
					})}
				</div>
			</div>
		</div>
	);
}
