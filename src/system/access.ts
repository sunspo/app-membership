export function canEditMembership(user: { role: string; associationRole?: string | null }) {
	return user.role === "admin" || user.associationRole === "board" || user.associationRole === "officer" || user.associationRole === "manager";
}

export function canReadMembership(user: { role: string; associationRole?: string | null }) {
	return canEditMembership(user) || user.associationRole === "member_inspect";
}
