"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Building2, Mail, Plus, Users } from "@mailflare/plugin-sdk/host/components/icons";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { useSidebar } from "@mailflare/plugin-sdk/host/components/sidebar-state";
import { SidebarFooter } from "@mailflare/plugin-sdk/host/components/sidebar-footer";

export function MembershipNav({ onNavigate }: { onNavigate?: () => void }) {
	const { t } = useLanguage();
	const { minimal, mobile } = useSidebar();
	const pathname = usePathname();
	const compact = minimal && !mobile;
	const links = [
		{ href: "/membership", label: t("membership.title"), icon: Users },
		{ href: "/board", label: t("board.title"), icon: Building2 },
		{ href: "/notices", label: t("notices.title"), icon: Mail },
	];

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="min-h-0 flex-1 overflow-y-auto px-3 pt-1">
				<a href="#membership-add" onClick={onNavigate} aria-label={t("membership.addParcel")} className={clsx("mb-4 flex h-14 items-center gap-3 rounded-2xl bg-white text-sm font-medium text-neutral-800 shadow-md transition-shadow hover:shadow-lg", compact ? "w-14 justify-center" : "w-fit px-5")}>
					<Plus size={22} />{!compact && t("membership.addParcel")}
				</a>
				<nav aria-label={t("membership.title")} className="space-y-0.5">
					{links.map(({ href, label, icon: Icon }) => {
						const active = pathname === href || pathname.startsWith(`${href}/`);
						return (
							<Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} title={compact ? label : undefined} className={clsx("flex h-10 items-center gap-3 rounded-full text-sm", compact ? "w-10 justify-center" : "px-4", active ? "bg-blue-100 font-semibold text-blue-900" : "text-neutral-700 hover:bg-neutral-200/60")}>
								<Icon size={16} />{!compact && label}
							</Link>
						);
					})}
				</nav>
			</div>
			{!compact && <SidebarFooter />}
		</div>
	);
}
