"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { Button, Checkbox, Input, Label, Panel, Select } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { useCurrentUser } from "@mailflare/plugin-sdk/host/hooks/use-current-user";
import { membershipCanEdit } from "../../../membership-access";
import { TITLEHOLDER_TYPES, VOTING_TITLES, occupancyLabel, typeLabel } from "../../../membership-labels";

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

export default function MembershipParcelPage() {
	const { t } = useLanguage();
	const canEdit = membershipCanEdit(useCurrentUser());
	const route = useParams<{ id?: string; path?: string[] }>();
	const pathname = usePathname();
	const search = useSearchParams();
	const id = route.id ?? route.path?.[2] ?? pathname.split("/").filter(Boolean)[2] ?? "";
	const asOf = search.get("asOf") ?? "";
	const focusPerson = search.get("person") ?? "";
	const [parcel, setParcel] = useState<Parcel | null>(null);
	const [error, setError] = useState("");
	const [adding, setAdding] = useState(false);
	const [newName, setNewName] = useState("");
	const editable = canEdit && !asOf;

	async function load() {
		const query = asOf ? `?asOf=${encodeURIComponent(new Date(asOf).toISOString())}` : "";
		const response = await authFetch(`/api/membership/parcel/${id}${query}`);
		if (!response.ok) {
			setParcel(null);
			setError(t("membership.parcelMissing"));
			return;
		}
		const data = await response.json() as { parcel: Parcel };
		setParcel(data.parcel);
		setError("");
	}

	useEffect(() => {
		const query = asOf ? `?asOf=${encodeURIComponent(new Date(asOf).toISOString())}` : "";
		void authFetch(`/api/membership/parcel/${id}${query}`).then(async (response) => {
			if (!response.ok) {
				setParcel(null);
				setError(t("membership.parcelMissing"));
				return;
			}
			const data = await response.json() as { parcel: Parcel };
			setParcel(data.parcel);
			setError("");
		});
	}, [id, asOf, t]);

	useEffect(() => {
		if (!focusPerson) return;
		document.getElementById(`person-${focusPerson}`)?.scrollIntoView({ block: "start" });
	}, [focusPerson, parcel]);

	async function patchPerson(id: string, patch: Record<string, unknown>) {
		if (!editable) return;
		const response = await authFetch(`/api/membership/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
		if (!response.ok) {
			const data = await response.json().catch(() => ({})) as { error?: string };
			setError(data.error ?? t("membership.saveFailed"));
			return;
		}
		setError("");
		await load();
	}

	async function patchParcel(patch: Record<string, unknown>) {
		if (!editable || !parcel) return;
		const response = await authFetch(`/api/membership/parcel/${parcel.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
		if (!response.ok) {
			const data = await response.json().catch(() => ({})) as { error?: string };
			setError(data.error ?? t("membership.saveFailed"));
			return;
		}
		setError("");
		await load();
	}

	async function addPerson() {
		if (!editable || !parcel || !newName.trim()) return;
		const response = await authFetch("/api/membership", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parcelId: parcel.id, name: newName.trim() }) });
		if (!response.ok) {
			const data = await response.json().catch(() => ({})) as { error?: string };
			setError(data.error ?? t("membership.saveFailed"));
			return;
		}
		setError("");
		setNewName("");
		setAdding(false);
		await load();
	}

	return (
		<div className="relative flex h-full min-h-0 flex-col">
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-3xl bg-surface">
				<div className="flex min-h-[4.25rem] shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
					<h1 className="text-xl font-normal text-fg max-md:text-lg">{parcel?.propertyAddress ?? t("membership.parcel")}</h1>
					<Button type="button" variant="outline" asChild><Link href="/membership">{t("common.back")}</Link></Button>
				</div>
				<div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-6">
					{asOf && <p className="text-sm text-fg-muted">{t("membership.asOf")}: {asOf}</p>}
					{error && <p className="text-sm text-danger">{error}</p>}
					{parcel && (
						<Panel className="space-y-3 p-4">
							<p className="text-sm text-fg-muted">{occupancyLabel(t, parcel.occupancy)}</p>
							<p className="text-sm text-fg">{typeLabel(t, parcel.titleholderType)}{parcel.titleholderName ? ` · ${parcel.titleholderName}` : ""}</p>
							<p className="text-sm text-fg-muted">{t("membership.oneVote")}</p>
							{editable && (
								<div className="grid gap-2 md:grid-cols-2">
									<Input defaultValue={parcel.propertyAddress} placeholder={t("membership.propertyAddress")} onBlur={(event) => void patchParcel({ propertyAddress: event.target.value })} />
									<Select value={parcel.occupancy || "owner_occupied"} onChange={(event) => void patchParcel({ occupancy: event.target.value })}>
										<option value="owner_occupied">{t("membership.ownerOccupied")}</option>
										<option value="rented">{t("membership.rented")}</option>
										<option value="vacant">{t("membership.vacant")}</option>
										<option value="undeveloped">{t("membership.undeveloped")}</option>
									</Select>
									<Select value={parcel.titleholderType || "individual"} onChange={(event) => void patchParcel({ titleholderType: event.target.value })}>
										{TITLEHOLDER_TYPES.map((type) => <option key={type} value={type}>{typeLabel(t, type)}</option>)}
									</Select>
									<Input defaultValue={parcel.titleholderName ?? ""} placeholder={t("membership.titleholderName")} onBlur={(event) => void patchParcel({ titleholderName: event.target.value })} />
								</div>
							)}
							{parcel.people.map((person) => (
								<div key={person.id} id={`person-${person.id}`} className="space-y-2 border-t border-line-subtle pt-2 text-sm">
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
									{editable && (
										<>
											<div className="grid gap-2 md:grid-cols-2">
												<Input defaultValue={person.name} placeholder={t("membership.ownerName")} onBlur={(event) => void patchPerson(person.id, { name: event.target.value })} />
												<Select value={person.votingTitle || ""} onChange={(event) => void patchPerson(person.id, { votingTitle: event.target.value })}>
													<option value="">{t("membership.votingTitle")}</option>
													{VOTING_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}
												</Select>
												<Select value={person.preferredDelivery || "mail"} onChange={(event) => void patchPerson(person.id, { preferredDelivery: event.target.value })}>
													<option value="mail">{t("membership.deliveryMail")}</option>
													<option value="email">{t("membership.deliveryEmail")}</option>
													<option value="both">{t("membership.deliveryBoth")}</option>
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
											<p className="text-xs text-fg-muted">{t("membership.emailListHelp")}</p>
											<div className="flex flex-wrap gap-3">
												<Label className="flex items-center gap-2">
													<Checkbox checked={person.legalNoticeEligible !== false} onChange={(event) => void patchPerson(person.id, { legalNoticeEligible: event.target.checked })} />
													{t("membership.legalNoticeEligible")}
												</Label>
												<Label className="flex items-center gap-2">
													<Checkbox checked={person.votingEligible !== false} onChange={(event) => void patchPerson(person.id, { votingEligible: event.target.checked })} />
													{t("membership.votingEligible")}
												</Label>
											</div>
											<div className="flex flex-wrap gap-2">
												<Button type="button" onClick={() => void patchPerson(person.id, { listOptOut: !person.listOptOut })}>{person.listOptOut ? t("membership.optedOut") : t("membership.optOut")}</Button>
												<Button type="button" onClick={() => void patchPerson(person.id, { solicited: true })}>{t("membership.markSolicited")}</Button>
												{person.email && <Button type="button" onClick={() => void patchPerson(person.id, { emailValid: false })}>{t("membership.markBounce")}</Button>}
											</div>
										</>
									)}
								</div>
							))}
							{editable && (
								<div className="flex flex-wrap gap-2">
									{adding ? (
										<>
											<Input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder={t("membership.ownerName")} />
											<Button type="button" onClick={() => void addPerson()}>{t("membership.addPerson")}</Button>
										</>
									) : (
										<Button type="button" variant="outline" onClick={() => { setAdding(true); setNewName(""); }}>{t("membership.addPerson")}</Button>
									)}
								</div>
							)}
						</Panel>
					)}
				</div>
			</div>
		</div>
	);
}
