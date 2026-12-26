"use client";

import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";

type Translate = ReturnType<typeof useLanguage>["t"];

export const TITLEHOLDER_TYPES = ["individual", "co_owners", "trust", "llc", "corporation", "partnership", "estate"] as const;
export const VOTING_TITLES = [
	"Owner", "Member", "Co-owner", "Joint owner", "Trustee", "Co-trustee",
	"Manager", "Managing member", "Authorized representative", "Designated voting representative",
	"Corporate officer", "Authorized agent", "Designated representative",
	"General partner", "Designated agent", "Executor", "Administrator", "Personal representative",
];

export function typeLabel(t: Translate, type: string) {
	if (type === "co_owners") return t("membership.typeCoOwners");
	if (type === "trust") return t("membership.typeTrust");
	if (type === "llc") return t("membership.typeLlc");
	if (type === "corporation") return t("membership.typeCorporation");
	if (type === "partnership") return t("membership.typePartnership");
	if (type === "estate") return t("membership.typeEstate");
	return t("membership.typeIndividual");
}

export function occupancyLabel(t: Translate, occupancy: string) {
	if (occupancy === "rented") return t("membership.rented");
	if (occupancy === "vacant") return t("membership.vacant");
	if (occupancy === "undeveloped") return t("membership.undeveloped");
	return t("membership.ownerOccupied");
}

export function deliveryLabel(t: Translate, delivery: string) {
	if (delivery === "email") return t("membership.deliveryEmail");
	if (delivery === "both") return t("membership.deliveryBoth");
	return t("membership.deliveryMail");
}
