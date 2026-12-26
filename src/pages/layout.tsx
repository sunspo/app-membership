"use client";

import { SkipToContent } from "@mailflare/plugin-sdk/host/components/skip-to-content";
import { Suspense } from "react";
import { AuthGuard } from "@mailflare/plugin-sdk/host/components/auth/auth-guard";
import { ComposeProvider } from "@mailflare/plugin-sdk/host/components/compose/compose-context";
import { FloatingComposer } from "@mailflare/plugin-sdk/host/components/compose/floating-composer";
import { useAssistantPanel } from "@mailflare/plugin-sdk/host/components/agent/use-assistant-panel";
import { AssistantOpenContext } from "@mailflare/plugin-sdk/host/components/agent/assistant-open-state";
import { SettingsModal } from "@mailflare/plugin-sdk/host/components/settings/settings-modal";
import { LicenseIndicator } from "@mailflare/plugin-sdk/host/components/license-indicator";
import { MailSearchProvider } from "@mailflare/plugin-sdk/host/components/mail-search/mail-search-context";
import { MailboxProvider } from "@mailflare/plugin-sdk/host/components/mailbox-provider";
import { MailboxSelector } from "@mailflare/plugin-sdk/host/components/mailbox-selector";
import { SidebarAside, MobileMenuButton } from "@mailflare/plugin-sdk/host/components/sidebar-aside";
import { SidebarHeader } from "@mailflare/plugin-sdk/host/components/sidebar-header";
import { SidebarResizeBoundary } from "@mailflare/plugin-sdk/host/components/sidebar-resize-boundary";
import { SidebarProvider, useSidebar } from "@mailflare/plugin-sdk/host/components/sidebar-state";
import { ShortcutsProvider } from "@mailflare/plugin-sdk/host/components/shortcuts";
import { RouteTitle } from "@mailflare/plugin-sdk/host/components/route-title";
import { AppPageGate } from "@mailflare/plugin-sdk/host/plugins/app-page-gate";
import { MembershipNav } from "./membership-nav";

function MembershipFrame({ children }: { children: React.ReactNode }) {
	const { mobile, toggle } = useSidebar();
	const assistant = useAssistantPanel();
	return (
		<div className="safe-area grid h-dvh grid-cols-[minmax(0,1fr)] overflow-hidden bg-canvas transition-[grid-template-columns] md:grid-cols-[var(--sidebar-width)_minmax(0,1fr)] print:block print:h-auto print:overflow-visible" style={{ transitionDuration: "var(--sidebar-transition-duration)" }}>
			<SkipToContent />
			<SidebarAside className="print:hidden">
				<div className="flex h-full min-h-0 flex-col">
					<div className="shrink-0 px-3 pt-4"><SidebarHeader href="/membership" /></div>
					<MembershipNav onNavigate={mobile ? toggle : undefined} />
				</div>
				<SidebarResizeBoundary />
			</SidebarAside>
			<div className="flex min-h-0 min-w-0 flex-col">
				<header className="flex h-16 w-full shrink-0 items-center gap-3 pr-4 text-sm print:hidden">
					<MobileMenuButton className="ml-2" />
					<div id="membership-header-slot" className="flex min-w-0 flex-1 items-center" />
					<LicenseIndicator />
					<div className="flex shrink-0 items-center gap-1">
						<Suspense fallback={null}><SettingsModal /></Suspense>
						{assistant.button}
						<MailboxSelector />
					</div>
				</header>
				<div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
					<AssistantOpenContext.Provider value={assistant.visible}>
						<main id="main-content" tabIndex={-1} className="focus:outline-none min-h-0 min-w-0 flex-1 overflow-hidden md:pr-4" aria-hidden={assistant.covering} inert={assistant.covering}>
							<AppPageGate app="app-membership">{children}</AppPageGate>
						</main>
					</AssistantOpenContext.Provider>
					{assistant.panel}
				</div>
			</div>
			<FloatingComposer />
		</div>
	);
}

export default function MembershipLayout({ children }: { children: React.ReactNode }) {
	return (
		<AuthGuard>
			<SidebarProvider mobileOverlay>
				<MailboxProvider>
					<ComposeProvider>
						<MailSearchProvider>
							<ShortcutsProvider>
								<RouteTitle />
								<MembershipFrame>{children}</MembershipFrame>
							</ShortcutsProvider>
						</MailSearchProvider>
					</ComposeProvider>
				</MailboxProvider>
			</SidebarProvider>
		</AuthGuard>
	);
}
