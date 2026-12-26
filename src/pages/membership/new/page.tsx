"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Panel, Select } from "@mailflare/plugin-sdk/host/design-system";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";

export default function AddParcelPage() {
	const { t } = useLanguage();
	const router = useRouter();
	const [propertyAddress, setPropertyAddress] = useState("");
	const [occupancy, setOccupancy] = useState("owner_occupied");
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [mailingAddress, setMailingAddress] = useState("");
	const [preferredDelivery, setPreferredDelivery] = useState("mail");
	const [error, setError] = useState("");

	async function addParcel(event: React.FormEvent) {
		event.preventDefault();
		const response = await authFetch("/api/membership", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyAddress, occupancy, name, email, mailingAddress, preferredDelivery }) });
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
						{error && <p className="text-sm text-danger">{error}</p>}
					</Panel>
				</div>
			</div>
		</div>
	);
}
