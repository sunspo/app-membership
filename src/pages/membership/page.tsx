"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { HeaderSearch } from "@mailflare/plugin-sdk/host/components/header-search";
import { Button, DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger, EmptyState, Input, Select, Table } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { Printer } from "@mailflare/plugin-sdk/host/components/icons";
import {
	DEFAULT_ROSTER_PREFS,
	MEMBER_COLUMNS,
	PARCEL_COLUMNS,
	parseRosterPrefs,
	sortRosterMembers,
	sortRosterParcels,
	type MemberColumn,
	type ParcelColumn,
	type RosterPrefs,
} from "../../system/history-utils";
import { deliveryLabel, occupancyLabel, typeLabel } from "../membership-labels";
import {
	ROSTER_PRINT_CSS,
	printColumnLabel,
	printDeliveryLabel,
	printEmailStatus,
	printListLabel,
	printOccupancyLabel,
	printTypeLabel,
	printYesNo,
	rosterCellClass,
} from "../membership-print";

const subscribeToHeaderSlot = () => () => { };
const getHeaderSlot = () => document.getElementById("membership-header-slot");
const getServerHeaderSlot = () => null;

type Person = {
	id: string;
	name: string;
	email: string | null;
	mailingAddress: string | null;
	preferredDelivery: string;
	votingTitle: string | null;
	legalNoticeEligible: boolean;
	votingEligible: boolean;
	listOptOut: boolean;
	emailValid: boolean;
};
type Parcel = { id: string; propertyAddress: string; occupancy: string; titleholderType: string; titleholderName: string | null; people: Person[] };
type MemberRow = Person & { parcelId: string; propertyAddress: string; occupancy: string; titleholderType: string; titleholderName: string | null };

function columnLabel(t: ReturnType<typeof useLanguage>["t"], column: string) {
	if (column === "address") return t("membership.propertyAddress");
	if (column === "occupancy") return t("membership.occupancy");
	if (column === "titleholderType") return t("membership.titleholderType");
	if (column === "titleholderName") return t("membership.titleholderName");
	if (column === "people") return t("membership.people");
	if (column === "name") return t("membership.ownerName");
	if (column === "votingTitle") return t("membership.votingTitle");
	if (column === "email") return t("membership.email");
	if (column === "delivery") return t("membership.delivery");
	if (column === "mailingAddress") return t("membership.mailingAddress");
	if (column === "legalNoticeEligible") return t("membership.legalNoticeEligible");
	if (column === "votingEligible") return t("membership.votingEligible");
	if (column === "listOptOut") return t("membership.listStatus");
	return t("membership.emailStatus");
}

function yesNo(t: ReturnType<typeof useLanguage>["t"], value: boolean) {
	return value ? t("membership.yes") : t("membership.no");
}

function screenPrint(screen: string, printed: string) {
	if (screen === printed) return screen;
	return (
		<>
			<span className="print:hidden">{screen}</span>
			<span className="hidden print:inline">{printed}</span>
		</>
	);
}

function joinedPrint(values: string[]) {
	return [...new Set(values.map((value) => value.trim()).filter(Boolean))].join(", ");
}

function joined(values: Array<string | null | undefined>) {
	return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => !!value))].join(", ");
}

export default function MembershipPage() {
	const { t } = useLanguage();
	const router = useRouter();
	const [roster, setRoster] = useState<Parcel[]>([]);
	const [prefs, setPrefs] = useState<RosterPrefs>(DEFAULT_ROSTER_PREFS);
	const [search, setSearch] = useState("");
	const [occupancy, setOccupancy] = useState("all");
	const [delivery, setDelivery] = useState("all");
	const [optOut, setOptOut] = useState("all");
	const [emailState, setEmailState] = useState("all");
	const [asOf, setAsOf] = useState("");
	const [saved, setSaved] = useState("");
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
	const parcelRows = useMemo(() => sortRosterParcels(visibleRoster, prefs.parcelSort), [visibleRoster, prefs.parcelSort]);
	const memberRows = useMemo(() => sortRosterMembers(visibleRoster.flatMap((parcel) => parcel.people.map((person) => ({
		...person,
		parcelId: parcel.id,
		propertyAddress: parcel.propertyAddress,
		occupancy: parcel.occupancy,
		titleholderType: parcel.titleholderType,
		titleholderName: parcel.titleholderName,
	}))), prefs.memberSort), [visibleRoster, prefs.memberSort]);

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
		void authFetch("/api/membership/prefs").then(async (response) => {
			if (!response.ok) return;
			const data = await response.json() as { prefs: RosterPrefs };
			setPrefs(parseRosterPrefs(data.prefs));
		});
	}, []);

	async function saveDefault() {
		const response = await authFetch("/api/membership/prefs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(prefs) });
		if (!response.ok) return;
		const data = await response.json() as { prefs: RosterPrefs };
		setPrefs(parseRosterPrefs(data.prefs));
		setSaved(t("membership.defaultSaved"));
	}

	function toggleParcelColumn(column: ParcelColumn, checked: boolean) {
		setPrefs((current) => {
			const next = checked ? [...current.parcelColumns, column] : current.parcelColumns.filter((item) => item !== column);
			return { ...current, parcelColumns: next.length ? next : current.parcelColumns };
		});
		setSaved("");
	}

	function toggleMemberColumn(column: MemberColumn, checked: boolean) {
		setPrefs((current) => {
			const next = checked ? [...current.memberColumns, column] : current.memberColumns.filter((item) => item !== column);
			return { ...current, memberColumns: next.length ? next : current.memberColumns };
		});
		setSaved("");
	}

	function parcelCell(parcel: Parcel, column: ParcelColumn) {
		if (column === "address") return parcel.propertyAddress;
		if (column === "occupancy") return screenPrint(occupancyLabel(t, parcel.occupancy), printOccupancyLabel(parcel.occupancy));
		if (column === "titleholderType") return screenPrint(typeLabel(t, parcel.titleholderType), printTypeLabel(parcel.titleholderType));
		if (column === "titleholderName") return parcel.titleholderName ?? "";
		if (column === "people") return parcel.people.map((person) => person.name).join(", ");
		if (column === "mailingAddress") return joined(parcel.people.map((person) => person.mailingAddress));
		if (column === "email") return screenPrint(joined(parcel.people.map((person) => person.email)) || t("membership.noEmail"), joined(parcel.people.map((person) => person.email)) || "None");
		if (column === "delivery") return screenPrint(joined(parcel.people.map((person) => deliveryLabel(t, person.preferredDelivery))), joinedPrint(parcel.people.map((person) => printDeliveryLabel(person.preferredDelivery))));
		if (column === "legalNoticeEligible") return parcel.people.filter((person) => person.legalNoticeEligible !== false).map((person) => person.name).join(", ");
		if (column === "votingEligible") return parcel.people.filter((person) => person.votingEligible !== false).map((person) => person.name).join(", ");
		if (column === "listOptOut") return screenPrint(parcel.people.some((person) => person.listOptOut) ? t("membership.filterOptedOut") : t("membership.filterListed"), printListLabel(parcel.people.some((person) => person.listOptOut)));
		const missing = parcel.people.some((person) => !person.email);
		const invalid = parcel.people.some((person) => !person.emailValid);
		return screenPrint(missing ? t("membership.filterMissingEmail") : invalid ? t("membership.filterInvalidEmail") : t("membership.emailOk"), printEmailStatus(missing, invalid));
	}

	function memberCell(member: MemberRow, column: MemberColumn) {
		if (column === "name") return member.name;
		if (column === "address") return member.propertyAddress;
		if (column === "votingTitle") return member.votingTitle ?? "";
		if (column === "email") return screenPrint(member.email ?? t("membership.noEmail"), member.email ?? "None");
		if (column === "delivery") return screenPrint(deliveryLabel(t, member.preferredDelivery), printDeliveryLabel(member.preferredDelivery));
		if (column === "occupancy") return screenPrint(occupancyLabel(t, member.occupancy), printOccupancyLabel(member.occupancy));
		if (column === "titleholderType") return screenPrint(typeLabel(t, member.titleholderType), printTypeLabel(member.titleholderType));
		if (column === "titleholderName") return member.titleholderName ?? "";
		if (column === "mailingAddress") return member.mailingAddress ?? "";
		if (column === "legalNoticeEligible") return screenPrint(yesNo(t, member.legalNoticeEligible !== false), printYesNo(member.legalNoticeEligible !== false));
		if (column === "votingEligible") return screenPrint(yesNo(t, member.votingEligible !== false), printYesNo(member.votingEligible !== false));
		if (column === "listOptOut") return screenPrint(member.listOptOut ? t("membership.filterOptedOut") : t("membership.filterListed"), printListLabel(member.listOptOut));
		return screenPrint(!member.email ? t("membership.filterMissingEmail") : !member.emailValid ? t("membership.filterInvalidEmail") : t("membership.emailOk"), printEmailStatus(!member.email, !member.emailValid));
	}

	const columns = prefs.view === "parcels" ? prefs.parcelColumns : prefs.memberColumns;

	return (
		<div className="relative flex h-full min-h-0 flex-col">
			<style>{ROSTER_PRINT_CSS}</style>
			{headerTarget && createPortal(
				<HeaderSearch value={search} onChange={setSearch} label={t("common.search")} />,
				headerTarget,
			)}
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-3xl bg-surface print:overflow-visible print:rounded-none">
				<div className="flex min-h-[4.25rem] shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
					<h1 className="text-xl font-normal text-fg max-md:text-lg">{t("membership.roster")}</h1>
					<Button type="button" variant="outline" className="print:hidden" onClick={() => window.print()}><Printer size={16} />{t("membership.print")}</Button>
				</div>
				<div className="membership-roster-print mx-auto w-full max-w-6xl space-y-6 px-5 py-6 print:max-w-none print:space-y-2 print:px-0 print:py-2">
					<div className="grid gap-2 md:grid-cols-2 print:hidden">
						<Select value={prefs.view} onChange={(event) => { setPrefs((current) => ({ ...current, view: event.target.value === "members" ? "members" : "parcels" })); setSaved(""); }}>
							<option value="parcels">{t("membership.viewParcels")}</option>
							<option value="members">{t("membership.viewMembers")}</option>
						</Select>
						{prefs.view === "parcels" ? (
							<Select value={prefs.parcelSort} onChange={(event) => { setPrefs((current) => ({ ...current, parcelSort: event.target.value === "address" ? "address" : "street" })); setSaved(""); }}>
								<option value="street">{t("membership.sortStreet")}</option>
								<option value="address">{t("membership.sortAddress")}</option>
							</Select>
						) : (
							<Select value={prefs.memberSort} onChange={(event) => { setPrefs((current) => ({ ...current, memberSort: event.target.value === "first" || event.target.value === "address" ? event.target.value : "name" })); setSaved(""); }}>
								<option value="name">{t("membership.sortLastFirst")}</option>
								<option value="first">{t("membership.sortFirstLast")}</option>
								<option value="address">{t("membership.sortStreet")}</option>
							</Select>
						)}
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
						<div className="flex flex-wrap items-center gap-2">
							<DropdownMenu>
								<DropdownMenuTrigger asChild><Button type="button" variant="outline">{t("membership.columns")}</Button></DropdownMenuTrigger>
								<DropdownMenuContent>
									{prefs.view === "parcels" ? PARCEL_COLUMNS.map((column) => (
										<DropdownMenuCheckboxItem key={column} checked={prefs.parcelColumns.includes(column)} onCheckedChange={(checked) => toggleParcelColumn(column, !!checked)}>{columnLabel(t, column)}</DropdownMenuCheckboxItem>
									)) : MEMBER_COLUMNS.map((column) => (
										<DropdownMenuCheckboxItem key={column} checked={prefs.memberColumns.includes(column)} onCheckedChange={(checked) => toggleMemberColumn(column, !!checked)}>{columnLabel(t, column)}</DropdownMenuCheckboxItem>
									))}
								</DropdownMenuContent>
							</DropdownMenu>
							<Button type="button" variant="outline" onClick={() => void saveDefault()}>{t("membership.saveDefault")}</Button>
							{saved && <span className="text-sm text-fg-muted">{saved}</span>}
						</div>
					</div>
					{asOf && <p className="text-sm text-fg-muted">{t("membership.asOf")}: {asOf}</p>}
					{(prefs.view === "parcels" ? parcelRows.length : memberRows.length) === 0 ? (
						<EmptyState>{t("membership.noMatches")}</EmptyState>
					) : (
						<Table>
							<thead>
								<tr>{columns.map((column) => <th key={column}>{screenPrint(columnLabel(t, column), printColumnLabel(column))}</th>)}</tr>
							</thead>
							<tbody>
								{prefs.view === "parcels" ? parcelRows.map((parcel) => (
									<tr key={parcel.id} className="cursor-pointer" onClick={() => router.push(`/membership/parcel/${parcel.id}${asOf ? `?asOf=${encodeURIComponent(asOf)}` : ""}`)}>
										{prefs.parcelColumns.map((column) => <td key={column} className={rosterCellClass(column)}>{parcelCell(parcel, column)}</td>)}
									</tr>
								)) : memberRows.map((member) => (
									<tr key={member.id} className="cursor-pointer" onClick={() => router.push(`/membership/parcel/${member.parcelId}?person=${encodeURIComponent(member.id)}${asOf ? `&asOf=${encodeURIComponent(asOf)}` : ""}`)}>
										{prefs.memberColumns.map((column) => <td key={column} className={rosterCellClass(column)}>{memberCell(member, column)}</td>)}
									</tr>
								))}
							</tbody>
						</Table>
					)}
				</div>
			</div>
		</div>
	);
}
