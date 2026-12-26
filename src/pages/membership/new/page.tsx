"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Checkbox, Input, Label, Panel, Select } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";

const TITLEHOLDER_TYPES = ["individual", "co_owners", "trust", "llc", "corporation", "partnership", "estate"] as const;
const VOTING_TITLES = [
	"Owner", "Member", "Co-owner", "Joint owner", "Trustee", "Co-trustee",
	"Manager", "Managing member", "Authorized representative", "Designated voting representative",
	"Corporate officer", "Authorized agent", "Designated representative",
	"General partner", "Designated agent", "Executor", "Administrator", "Personal representative",
];

function typeLabel(t: ReturnType<typeof useLanguage>["t"], type: string) {
	if (type === "co_owners") return t("membership.typeCoOwners");
	if (type === "trust") return t("membership.typeTrust");
	if (type === "llc") return t("membership.typeLlc");
	if (type === "corporation") return t("membership.typeCorporation");
	if (type === "partnership") return t("membership.typePartnership");
	if (type === "estate") return t("membership.typeEstate");
	return t("membership.typeIndividual");
}

function defaultTitle(type: string) {
	if (type === "co_owners") return "Co-owner";
	if (type === "trust") return "Trustee";
	if (type === "llc") return "Managing member";
	if (type === "corporation") return "Corporate officer";
	if (type === "partnership") return "General partner";
	if (type === "estate") return "Personal representative";
	return "Owner";
}

export default function AddParcelPage() {
	const { t } = useLanguage();
	const router = useRouter();
	const [propertyAddress, setPropertyAddress] = useState("");
	const [occupancy, setOccupancy] = useState("owner_occupied");
	const [titleholderType, setTitleholderType] = useState("individual");
	const [titleholderName, setTitleholderName] = useState("");
	const [name, setName] = useState("");
	const [votingTitle, setVotingTitle] = useState("Owner");
	const [legalNoticeEligible, setLegalNoticeEligible] = useState(true);
	const [votingEligible, setVotingEligible] = useState(true);
	const [email, setEmail] = useState("");
	const [mailingAddress, setMailingAddress] = useState("");
	const [preferredDelivery, setPreferredDelivery] = useState("mail");
	const [error, setError] = useState("");

	async function addParcel(event: React.FormEvent) {
		event.preventDefault();
		if (!legalNoticeEligible || !votingEligible) {
			setError(t("membership.needEligiblePerson"));
			return;
		}
		const response = await authFetch("/api/membership", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyAddress, occupancy, titleholderType, titleholderName, name, votingTitle, legalNoticeEligible, votingEligible, email, mailingAddress, preferredDelivery }) });
		if (!response.ok) {
			const data = await response.json().catch(() => ({})) as { error?: string };
			setError(data.error ?? t("membership.saveFailed"));
			return;
		}
		router.push("/membership");
	}

	return (
		<div className="relative flex h-full min-h-0 flex-col">
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-3xl bg-surface">
				<div className="flex min-h-[4.25rem] shrink-0 items-center border-b border-line px-5 py-3">
					<h1 className="text-xl font-normal text-fg max-md:text-lg">{t("membership.addParcel")}</h1>
				</div>
				<div className="mx-auto w-full max-w-5xl px-5 py-6">
					<Panel className="space-y-3 p-4">
						<form className="grid gap-2 md:grid-cols-2" onSubmit={(event) => void addParcel(event)}>
							<Input value={propertyAddress} onChange={(event) => setPropertyAddress(event.target.value)} placeholder={t("membership.propertyAddress")} />
							<Select value={occupancy} onChange={(event) => setOccupancy(event.target.value)}>
								<option value="owner_occupied">{t("membership.ownerOccupied")}</option>
								<option value="rented">{t("membership.rented")}</option>
								<option value="vacant">{t("membership.vacant")}</option>
								<option value="undeveloped">{t("membership.undeveloped")}</option>
							</Select>
							<Select value={titleholderType} onChange={(event) => { setTitleholderType(event.target.value); setVotingTitle(defaultTitle(event.target.value)); }}>
								{TITLEHOLDER_TYPES.map((type) => <option key={type} value={type}>{typeLabel(t, type)}</option>)}
							</Select>
							<Input value={titleholderName} onChange={(event) => setTitleholderName(event.target.value)} placeholder={t("membership.titleholderName")} />
							<Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("membership.ownerName")} />
							<Select value={votingTitle} onChange={(event) => setVotingTitle(event.target.value)}>
								{VOTING_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}
							</Select>
							<Input value={mailingAddress} onChange={(event) => setMailingAddress(event.target.value)} placeholder={t("membership.mailingAddress")} />
							<Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("membership.email")} />
							<Select value={preferredDelivery} onChange={(event) => setPreferredDelivery(event.target.value)}>
								<option value="mail">{t("membership.deliveryMail")}</option>
								<option value="email">{t("membership.deliveryEmail")}</option>
								<option value="both">{t("membership.deliveryBoth")}</option>
							</Select>
							<Label className="flex items-center gap-2">
								<Checkbox checked={legalNoticeEligible} onChange={(event) => setLegalNoticeEligible(event.target.checked)} />
								{t("membership.legalNoticeEligible")}
							</Label>
							<Label className="flex items-center gap-2">
								<Checkbox checked={votingEligible} onChange={(event) => setVotingEligible(event.target.checked)} />
								{t("membership.votingEligible")}
							</Label>
							<p className="text-sm text-fg-muted md:col-span-2">{t("membership.emailListHelp")}</p>
							<Button type="submit">{t("membership.addParcel")}</Button>
						</form>
						{error && <p className="text-sm text-danger">{error}</p>}
					</Panel>
				</div>
			</div>
		</div>
	);
}
