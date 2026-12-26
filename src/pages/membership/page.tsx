"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { HeaderSearch } from "@mailflare/plugin-sdk/host/components/header-search";
import { Button, Input, PageHeader, Panel, Select } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";

const subscribeToHeaderSlot = () => () => { };
const getHeaderSlot = () => document.getElementById("membership-header-slot");
const getServerHeaderSlot = () => null;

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
	listOptOut: boolean;
	emailValid: boolean;
	solicitedAt: string | null;
};
type Parcel = { id: string; propertyAddress: string; occupancy: string; people: Person[] };
type Officer = { id: string; office: string; name: string; email: string | null };

export default function MembershipPage() {
	const { t } = useLanguage();
	const [roster, setRoster] = useState<Parcel[]>([]);
	const [officers, setOfficers] = useState<Officer[]>([]);
	const [propertyAddress, setPropertyAddress] = useState("");
	const [occupancy, setOccupancy] = useState("owner_occupied");
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [mailingAddress, setMailingAddress] = useState("");
	const [preferredDelivery, setPreferredDelivery] = useState("mail");
	const [office, setOffice] = useState("President");
	const [officerName, setOfficerName] = useState("");
	const [search, setSearch] = useState("");
	const headerTarget = useSyncExternalStore(subscribeToHeaderSlot, getHeaderSlot, getServerHeaderSlot);
	const query = search.trim().toLowerCase();
	const visibleRoster = useMemo(() => roster.filter((parcel) => {
		if (!query) return true;
		return parcel.propertyAddress.toLowerCase().includes(query) || parcel.people.some((person) => person.name.toLowerCase().includes(query) || (person.email ?? "").toLowerCase().includes(query));
	}), [roster, query]);

	async function load() {
		const response = await authFetch("/api/membership");
		if (!response.ok) return;
		const data = await response.json() as { roster: Parcel[]; officers: Officer[] };
		setRoster(data.roster ?? []);
		setOfficers(data.officers ?? []);
	}

	useEffect(() => {
		void authFetch("/api/membership").then(async (response) => {
			if (!response.ok) return;
			const data = await response.json() as { roster: Parcel[]; officers: Officer[] };
			setRoster(data.roster ?? []);
			setOfficers(data.officers ?? []);
		});
	}, []);

	async function addParcel(event: React.FormEvent) {
		event.preventDefault();
		const response = await authFetch("/api/membership", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyAddress, occupancy, name, email, mailingAddress, preferredDelivery }) });
		if (response.ok) {
			setPropertyAddress("");
			setName("");
			setEmail("");
			setMailingAddress("");
			await load();
		}
	}

	async function addOfficer(event: React.FormEvent) {
		event.preventDefault();
		const response = await authFetch("/api/membership/officers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ office, name: officerName }) });
		if (response.ok) {
			setOfficerName("");
			await load();
		}
	}

	async function patchPerson(id: string, patch: Record<string, unknown>) {
		await authFetch(`/api/membership/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
		await load();
	}

	return (
		<div className="relative flex h-full min-h-0 flex-col">
			{headerTarget && createPortal(
				<HeaderSearch value={search} onChange={setSearch} label={t("common.search")} />,
				headerTarget,
			)}
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-3xl bg-surface">
				<div className="flex min-h-[4.25rem] shrink-0 items-center border-b border-line px-5 py-3">
					<h1 className="text-xl font-normal text-fg max-md:text-lg">{t("membership.title")}</h1>
				</div>
				<div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-6">
			<PageHeader title={t("membership.title")} description={t("membership.description")} className="mb-0 mt-0" />
			<Panel id="membership-add" className="space-y-3 p-4">
				<form className="grid gap-2 md:grid-cols-2" onSubmit={(event) => void addParcel(event)}>
					<Input value={propertyAddress} onChange={(event) => setPropertyAddress(event.target.value)} placeholder={t("membership.propertyAddress")} />
					<Select value={occupancy} onChange={(event) => setOccupancy(event.target.value)}>
						<option value="owner_occupied">{t("membership.ownerOccupied")}</option>
						<option value="rented">{t("membership.rented")}</option>
						<option value="vacant">{t("membership.vacant")}</option>
						<option value="undeveloped">{t("membership.undeveloped")}</option>
					</Select>
					<Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("membership.ownerName")} />
					<Input value={mailingAddress} onChange={(event) => setMailingAddress(event.target.value)} placeholder={t("membership.mailingAddress")} />
					<Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("membership.email")} />
					<Select value={preferredDelivery} onChange={(event) => setPreferredDelivery(event.target.value)}>
						<option value="mail">{t("membership.deliveryMail")}</option>
						<option value="email">{t("membership.deliveryEmail")}</option>
						<option value="both">{t("membership.deliveryBoth")}</option>
					</Select>
					<Button type="submit">{t("membership.addParcel")}</Button>
				</form>
			</Panel>
			{visibleRoster.map((parcel) => (
				<Panel key={parcel.id} className="space-y-3 p-4">
					<p className="font-medium text-fg">{parcel.propertyAddress}</p>
					<p className="text-sm text-fg-muted">{parcel.occupancy}</p>
					{parcel.people.map((person) => (
						<div key={person.id} className="space-y-2 border-t border-line-subtle pt-2 text-sm">
							<div className="flex flex-wrap items-center gap-2">
								<span>{person.name}</span>
								<span className="text-fg-muted">{person.email ?? t("membership.noEmail")}</span>
								<span>{person.preferredDelivery}</span>
								{!person.emailValid && <span className="text-danger">{t("membership.emailInvalid")}</span>}
								{person.solicitedAt && <span className="text-fg-muted">{t("membership.solicited")}</span>}
							</div>
							<div className="grid gap-2 md:grid-cols-2">
								<Input defaultValue={person.mailingAddress ?? ""} placeholder={t("membership.mailingAddress")} onBlur={(event) => void patchPerson(person.id, { mailingAddress: event.target.value })} />
								<Input defaultValue={person.alternateAddress ?? ""} placeholder={t("membership.alternateAddress")} onBlur={(event) => void patchPerson(person.id, { alternateAddress: event.target.value, alternateDelivery: "email" })} />
								<Input defaultValue={person.legalRepName ?? ""} placeholder={t("membership.legalRepName")} onBlur={(event) => void patchPerson(person.id, { legalRepName: event.target.value })} />
								<Input defaultValue={person.legalRepEmail ?? ""} placeholder={t("membership.legalRepEmail")} onBlur={(event) => void patchPerson(person.id, { legalRepEmail: event.target.value })} />
								<Input defaultValue={person.legalRepAddress ?? ""} placeholder={t("membership.legalRepAddress")} onBlur={(event) => void patchPerson(person.id, { legalRepAddress: event.target.value })} />
								<Input defaultValue={person.secondaryEmail ?? ""} placeholder={t("membership.secondaryEmail")} onBlur={(event) => void patchPerson(person.id, { secondaryEmail: event.target.value })} />
								<Input defaultValue={person.secondaryMailingAddress ?? ""} placeholder={t("membership.secondaryMailing")} onBlur={(event) => void patchPerson(person.id, { secondaryMailingAddress: event.target.value })} />
							</div>
							<div className="flex flex-wrap gap-2">
								<Button type="button" onClick={() => void patchPerson(person.id, { listOptOut: !person.listOptOut })}>{person.listOptOut ? t("membership.optedOut") : t("membership.optOut")}</Button>
								<Button type="button" onClick={() => void patchPerson(person.id, { solicited: true })}>{t("membership.markSolicited")}</Button>
								{person.email && <Button type="button" onClick={() => void patchPerson(person.id, { emailValid: false })}>{t("membership.markBounce")}</Button>}
							</div>
						</div>
					))}
				</Panel>
			))}
			<Panel className="space-y-3 p-4">
				<p className="font-medium text-fg">{t("membership.officers")}</p>
				<form className="flex flex-wrap gap-2" onSubmit={(event) => void addOfficer(event)}>
					<Select value={office} onChange={(event) => setOffice(event.target.value)}>
						<option value="President">{t("membership.officePresident")}</option>
						<option value="Vice President">{t("membership.officeVicePresident")}</option>
						<option value="Secretary">{t("membership.officeSecretary")}</option>
						<option value="Treasurer">{t("membership.officeTreasurer")}</option>
						<option value="Director">{t("membership.officeDirector")}</option>
					</Select>
					<Input value={officerName} onChange={(event) => setOfficerName(event.target.value)} placeholder={t("membership.officerName")} />
					<Button type="submit">{t("membership.addOfficer")}</Button>
				</form>
				{officers.map((officer) => <p key={officer.id} className="text-sm">{officer.office}: {officer.name}</p>)}
			</Panel>
				</div>
			</div>
		</div>
	);
}
