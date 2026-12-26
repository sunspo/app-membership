import type { CurrentUser } from "@mailflare/plugin-sdk/host/hooks/use-current-user";
import { canEditMembership } from "../system/access";

export function membershipCanEdit(user: CurrentUser | null): boolean {
	return !!user && canEditMembership(user);
}
