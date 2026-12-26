"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { HeaderSearch } from "@mailflare/plugin-sdk/host/components/header-search";
import { Button, Checkbox, Input, Label, Panel, Select } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { Printer } from "@mailflare/plugin-sdk/host/components/icons";
import { useCurrentUser } from "@mailflare/plugin-sdk/host/hooks/use-current-user";
import { membershipCanEdit } from "../membership-access";

const subscribeToHeaderSlot = () => () => { };
const getHeaderSlot = () => document.getElementById("membership-header-slot");
const getServerHeaderSlot = () => null;

const TITLEHOLDER_TYPES = ["individual", "co_owners", "trust", "llc", "corporation", "partnership", "estate"] as const;
const VOTING_TITLES = [
	"Owner", "Member", "Co-owner", "Joint owner", "Trustee", "Co-trustee",
	"Manager", "Managing member", "Authorized representative", "Designated voting representative",
	"Corporate officer", "Authorized agent", "Designated representative",
	"General partner", "Designated agent", "Executor", "Administrator", "Personal representative",
];

type Person = {
	id: string;
	name: string;
	email: string | null;
	mailingAddress: string | null;
	preferredDelivery: string;
	alternateDelivery: string | null;
	alternateAddress: string | null;
	legalRepName: string | null;
	legalRepEmail: string | null;
	legalRepAddress: string | null;
	secondaryEmail: string | null;
	secondaryMailingAddress: string | null;
	votingTitle: string | null;
	legalNoticeEligible: boolean;
	votingEligible: boolean;
	listOptOut: boolean;
	emailValid: boolean;
	solicitedAt: string | number | null;
};
type Parcel = { id: string; propertyAddress: string; occupancy: string; titleholderType: string; titleholderName: string | null; people: Person[] };

function typeLabel(t: ReturnType<typeof useLanguage>["t"], type: string) {
	if (type === "co_owners") return t("membership.typeCoOwners");
	if (type === "trust") return t("membership.typeTrust");
	if (type === "llc") return t("membership.typeLlc");
	if (type === "corporation") return t("membership.typeCorporation");
	if (type === "partnership") return t("membership.typePartnership");
	if (type === "estate") return t("membership.typeEstate");
	return t("membership.typeIndividual");
}

export default function MembershipPage() {
	const { t } = useLanguage();
	const canEdit = membershipCanEdit(useCurrentUser());
	const [roster, setRoster] = useState<Parcel[]>([]);
	const [search, setSearch] = useState("");
	const [occupancy, setOccupancy] = useState("all");
	const [delivery, setDelivery] = useState("all");
	const [optOut, setOptOut] = useState("all");
	const [emailState, setEmailState] = useState("all");
	const [asOf, setAsOf] = useState("");
	const [error, setError] = useState("");
	const [addingFor, setAddingFor] = useState("");
	const [newName, setNewName] = useState("");
	const headerTarget = useSyncExternalStore(subscribeToHeaderSlot, getHeaderSlot, getServerHeaderSlot);
	const query = search.trim().toLowerCase();
	const visibleRoster = useMemo(() => roster.filter((parcel) => {
		if (occupancy !== "all" && parcel.occupancy !== occupancy) return false;
		const people = parcel.people.filter((person) => {
			if (delivery !== "all" && person.preferredDelivery !== delivery) return false;
			if (optOut === "opted" && !person.listOptOut) return false;
			if (optOut === "listed" && person.listOptOut) return false;
			if (emailState === "missing" && person.email) return false;
			if (emailState === "invalid" && person.emailValid) return false;
			return true;
		});
		if (!people.length) return false;
		if (!query) return true;
		return parcel.propertyAddress.toLowerCase().includes(query)
			|| (parcel.titleholderName ?? "").toLowerCase().includes(query)
			|| people.some((person) => person.name.toLowerCase().includes(query) || (person.email ?? "").toLowerCase().includes(query) || (person.votingTitle ?? "").toLowerCase().includes(query));
	}).map((parcel) => ({
		...parcel,
		people: parcel.people.filter((person) => {
			if (delivery !== "all" && person.preferredDelivery !== delivery) return false;
			if (optOut === "opted" && !person.listOptOut) return false;
			if (optOut === "listed" && person.listOptOut) return false;
			if (emailState === "missing" && person.email) return false;
			if (emailState === "invalid" && person.emailValid) return false;
			if (!query) return true;
			return parcel.propertyAddress.toLowerCase().includes(query)
				|| (parcel.titleholderName ?? "").toLowerCase().includes(query)
				|| person.name.toLowerCase().includes(query)
				|| (person.email ?? "").toLowerCase().includes(query)
				|| (person.votingTitle ?? "").toLowerCase().includes(query);
		}),
	})), [roster, query, occupancy, delivery, optOut, emailState]);

	async function load(nextAsOf = asOf) {
		const params = nextAsOf ? `?asOf=${encodeURIComponent(new Date(nextAsOf).toISOString())}` : "";
		const response = await authFetch(`/api/membership${params}`);
		if (!response.ok) return;
		const data = await response.json() as { roster: Parcel[] };
		setRoster(data.roster ?? []);
	}

	useEffect(() => {
		void authFetch("/api/membership").then(async (response) => {
			if (!response.ok) return;
			const data = await response.json() as { roster: Parcel[] };
			setRoster(data.roster ?? []);
		});
	}, []);

	async function patchPerson(id: string, patch: Record<string, unknown>) {
		if (!canEdit || asOf) return;
		const response = await authFetch(`/api/membership/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
		if (!response.ok) {
			const data = await response.json().catch(() => ({})) as { error?: string };
			setError(data.error ?? t("membership.saveFailed"));
			return;
		}
		setError("");
		await load();
	}

	async function patchParcel(id: string, patch: Record<string, unknown>) {
		if (!canEdit || asOf) return;
		const response = await authFetch(`/api/membership/parcel/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
		if (!response.ok) {
			const data = await response.json().catch(() => ({})) as { error?: string };
			setError(data.error ?? t("membership.saveFailed"));
			return;
		}
		setError("");
		await load();
	}

	async function addPerson(parcelId: string) {
		if (!canEdit || asOf || !newName.trim()) return;
		const response = await authFetch("/api/membership", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parcelId, name: newName.trim() }) });
		if (!response.ok) {
			const data = await response.json().catch(() => ({})) as { error?: string };
			setError(data.error ?? t("membership.saveFailed"));
			return;
		}
		setError("");
		setNewName("");
		setAddingFor("");
		await load();
	}

	return (
		<div className="relative flex h-full min-h-0 flex-col">
			{headerTarget && createPortal(
				<HeaderSearch value={search} onChange={setSearch} label={t("common.search")} />,
				headerTarget,
			)}
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-3xl bg-surface print:overflow-visible print:rounded-none">
				<div className="flex min-h-[4.25rem] shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
					<h1 className="text-xl font-normal text-fg max-md:text-lg">{t("membership.roster")}</h1>
					<Button type="button" variant="outline" className="print:hidden" onClick={() => window.print()}><Printer size={16} />{t("membership.print")}</Button>
				</div>
				<div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-6">
					<div className="grid gap-2 md:grid-cols-2 print:hidden">
						<Select value={occupancy} onChange={(event) => setOccupancy(event.target.value)}>
							<option value="all">{t("membership.filterAllOccupancy")}</option>
							<option value="owner_occupied">{t("membership.ownerOccupied")}</option>
							<option value="rented">{t("membership.rented")}</option>
							<option value="vacant">{t("membership.vacant")}</option>
							<option value="undeveloped">{t("membership.undeveloped")}</option>
						</Select>
						<Select value={delivery} onChange={(event) => setDelivery(event.target.value)}>
							<option value="all">{t("membership.filterAllDelivery")}</option>
							<option value="mail">{t("membership.deliveryMail")}</option>
							<option value="email">{t("membership.deliveryEmail")}</option>
							<option value="both">{t("membership.deliveryBoth")}</option>
						</Select>
						<Select value={optOut} onChange={(event) => setOptOut(event.target.value)}>
							<option value="all">{t("membership.filterAllList")}</option>
							<option value="listed">{t("membership.filterListed")}</option>
							<option value="opted">{t("membership.filterOptedOut")}</option>
						</Select>
						<Select value={emailState} onChange={(event) => setEmailState(event.target.value)}>
							<option value="all">{t("membership.filterAllEmail")}</option>
							<option value="missing">{t("membership.filterMissingEmail")}</option>
							<option value="invalid">{t("membership.filterInvalidEmail")}</option>
						</Select>
						<Input type="datetime-local" value={asOf} onChange={(event) => { setAsOf(event.target.value); void load(event.target.value); }} aria-label={t("membership.asOf")} />
					</div>
					{asOf && <p className="text-sm text-fg-muted">{t("membership.asOf")}: {asOf}</p>}
					{error && <p className="text-sm text-danger">{error}</p>}
					{visibleRoster.map((parcel) => (
						<Panel key={parcel.id} className="space-y-3 p-4">
							<p className="font-medium text-fg">{parcel.propertyAddress}</p>
							<p className="text-sm text-fg-muted">{parcel.occupancy}</p>
							<p className="text-sm text-fg">{typeLabel(t, parcel.titleholderType)}{parcel.titleholderName ? ` · ${parcel.titleholderName}` : ""}</p>
							<p className="text-sm text-fg-muted">{t("membership.oneVote")}</p>
							{canEdit && !asOf && (
								<div className="grid gap-2 md:grid-cols-2 print:hidden">
									<Select value={parcel.titleholderType || "individual"} onChange={(event) => void patchParcel(parcel.id, { titleholderType: event.target.value })}>
										{TITLEHOLDER_TYPES.map((type) => <option key={type} value={type}>{typeLabel(t, type)}</option>)}
									</Select>
									<Input defaultValue={parcel.titleholderName ?? ""} placeholder={t("membership.titleholderName")} onBlur={(event) => void patchParcel(parcel.id, { titleholderName: event.target.value })} />
								</div>
							)}
							{parcel.people.map((person) => (
								<div key={person.id} className="space-y-2 border-t border-line-subtle pt-2 text-sm">
									<div className="flex flex-wrap items-center gap-2">
										<span>{person.name}</span>
										<span className="text-fg-muted">{person.votingTitle ?? t("membership.votingTitle")}</span>
										<span className="text-fg-muted">{person.email ?? t("membership.noEmail")}</span>
										<span>{person.preferredDelivery}</span>
										{person.legalNoticeEligible !== false && <span>{t("membership.legalNoticeEligible")}</span>}
										{person.votingEligible !== false && <span>{t("membership.votingEligible")}</span>}
										{!person.emailValid && <span className="text-danger">{t("membership.emailInvalid")}</span>}
										{person.solicitedAt && <span className="text-fg-muted">{t("membership.solicited")}</span>}
									</div>
									{canEdit && !asOf && (
										<>
											<div className="grid gap-2 md:grid-cols-2 print:hidden">
												<Input defaultValue={person.name} placeholder={t("membership.ownerName")} onBlur={(event) => void patchPerson(person.id, { name: event.target.value })} />
												<Select value={person.votingTitle || ""} onChange={(event) => void patchPerson(person.id, { votingTitle: event.target.value })}>
													<option value="">{t("membership.votingTitle")}</option>
													{VOTING_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}
												</Select>
												<Input defaultValue={person.email ?? ""} placeholder={t("membership.email")} onBlur={(event) => void patchPerson(person.id, { email: event.target.value })} />
												<Input defaultValue={person.mailingAddress ?? ""} placeholder={t("membership.mailingAddress")} onBlur={(event) => void patchPerson(person.id, { mailingAddress: event.target.value })} />
												<Input defaultValue={person.alternateAddress ?? ""} placeholder={t("membership.alternateAddress")} onBlur={(event) => void patchPerson(person.id, { alternateAddress: event.target.value, alternateDelivery: "email" })} />
												<Input defaultValue={person.legalRepName ?? ""} placeholder={t("membership.legalRepName")} onBlur={(event) => void patchPerson(person.id, { legalRepName: event.target.value })} />
												<Input defaultValue={person.legalRepEmail ?? ""} placeholder={t("membership.legalRepEmail")} onBlur={(event) => void patchPerson(person.id, { legalRepEmail: event.target.value })} />
												<Input defaultValue={person.legalRepAddress ?? ""} placeholder={t("membership.legalRepAddress")} onBlur={(event) => void patchPerson(person.id, { legalRepAddress: event.target.value })} />
												<Input defaultValue={person.secondaryEmail ?? ""} placeholder={t("membership.secondaryEmail")} onBlur={(event) => void patchPerson(person.id, { secondaryEmail: event.target.value })} />
												<Input defaultValue={person.secondaryMailingAddress ?? ""} placeholder={t("membership.secondaryMailing")} onBlur={(event) => void patchPerson(person.id, { secondaryMailingAddress: event.target.value })} />
											</div>
											<p className="text-xs text-fg-muted print:hidden">{t("membership.emailListHelp")}</p>
											<div className="flex flex-wrap gap-3 print:hidden">
												<Label className="flex items-center gap-2">
													<Checkbox checked={person.legalNoticeEligible !== false} onChange={(event) => void patchPerson(person.id, { legalNoticeEligible: event.target.checked })} />
													{t("membership.legalNoticeEligible")}
												</Label>
												<Label className="flex items-center gap-2">
													<Checkbox checked={person.votingEligible !== false} onChange={(event) => void patchPerson(person.id, { votingEligible: event.target.checked })} />
													{t("membership.votingEligible")}
												</Label>
											</div>
											<div className="flex flex-wrap gap-2 print:hidden">
												<Button type="button" onClick={() => void patchPerson(person.id, { listOptOut: !person.listOptOut })}>{person.listOptOut ? t("membership.optedOut") : t("membership.optOut")}</Button>
												<Button type="button" onClick={() => void patchPerson(person.id, { solicited: true })}>{t("membership.markSolicited")}</Button>
												{person.email && <Button type="button" onClick={() => void patchPerson(person.id, { emailValid: false })}>{t("membership.markBounce")}</Button>}
											</div>
										</>
									)}
								</div>
							))}
							{canEdit && !asOf && (
								<div className="flex flex-wrap gap-2 print:hidden">
									{addingFor === parcel.id ? (
										<>
											<Input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder={t("membership.ownerName")} />
											<Button type="button" onClick={() => void addPerson(parcel.id)}>{t("membership.addPerson")}</Button>
										</>
									) : (
										<Button type="button" variant="outline" onClick={() => { setAddingFor(parcel.id); setNewName(""); }}>{t("membership.addPerson")}</Button>
									)}
								</div>
							)}
						</Panel>
					))}
				</div>
			</div>
		</div>
	);
}
