/** Print-only roster layout. Screen labels stay full; these strings are for paper. */

export const ROSTER_PRINT_CSS = `
@page { size: landscape; margin: 0.4in; }
@media print {
	.membership-roster-print { max-width: none !important; padding: 0 !important; }
	.membership-roster-print table {
		width: 100% !important;
		border-collapse: collapse !important;
		border-spacing: 0 !important;
		font-size: 9px !important;
		line-height: 1.15 !important;
	}
	.membership-roster-print th,
	.membership-roster-print td {
		padding: 1px 4px !important;
		border-radius: 0 !important;
		background: transparent !important;
		vertical-align: middle !important;
		white-space: nowrap !important;
	}
	.membership-roster-print th {
		font-size: 8px !important;
		text-transform: uppercase;
		border-bottom: 1px solid #999;
	}
	.membership-roster-print td { border-bottom: 1px solid #ddd; }
	.membership-roster-print tr { break-inside: avoid; page-break-inside: avoid; }
	.membership-roster-print .roster-address { white-space: nowrap !important; }
}
`;

export function printColumnLabel(column: string): string {
	if (column === "address") return "Address";
	if (column === "occupancy") return "Occ";
	if (column === "titleholderType") return "Type";
	if (column === "titleholderName") return "Title";
	if (column === "people") return "People";
	if (column === "name") return "Name";
	if (column === "votingTitle") return "Vote as";
	if (column === "email") return "Email";
	if (column === "delivery") return "Deliv";
	if (column === "mailingAddress") return "Mail addr";
	if (column === "legalNoticeEligible") return "Notice";
	if (column === "votingEligible") return "Vote";
	if (column === "listOptOut") return "List";
	return "Email";
}

export function printTypeLabel(type: string): string {
	if (type === "co_owners") return "Co-own";
	if (type === "trust") return "Trust";
	if (type === "llc") return "LLC";
	if (type === "corporation") return "Corp";
	if (type === "partnership") return "Ptnr";
	if (type === "estate") return "Est";
	return "Ind";
}

export function printOccupancyLabel(occupancy: string): string {
	if (occupancy === "rented") return "Rent";
	if (occupancy === "vacant") return "Vac";
	if (occupancy === "undeveloped") return "Undev";
	return "Own";
}

export function printDeliveryLabel(delivery: string): string {
	if (delivery === "email") return "Email";
	if (delivery === "both") return "Both";
	return "Mail";
}

export function printYesNo(value: boolean): string {
	return value ? "Y" : "N";
}

export function printListLabel(optedOut: boolean): string {
	return optedOut ? "Opt-out" : "Listed";
}

export function printEmailStatus(missing: boolean, invalid: boolean): string {
	if (missing) return "Miss";
	if (invalid) return "Inv";
	return "OK";
}

export function rosterCellClass(column: string): string {
	if (column === "address" || column === "mailingAddress") return "roster-address";
	return "";
}
