import { HeaderNav } from "@jotis-me/react";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { AccountMenu } from "@/features/auth/account-menu";
import { t } from "@/lib/messages";

/** The frame of every page that needs an account: Regula's header with the account menu, and the main region. */
export function AppShell({
	user,
	current,
	children,
}: {
	user: { name: string; email: string; image?: string | null };
	/** The item of the header that is the current page, if any: the reader pages are under none. */
	current?: "home";
	children: ReactNode;
}) {
	return (
		<>
			<HeaderNav
				brand={<Brand href="/home" />}
				items={[{ label: t("home.metaTitle"), href: "/home", current: current === "home" }]}
				labels={{ nav: t("app.nav") }}
				account={
					<AccountMenu
						name={user.name}
						email={user.email}
						image={user.image ?? null}
						labels={{
							account: t("home.account"),
							signOut: t("home.signOut"),
							signOutFailed: t("home.signOutFailed"),
							theme: t("home.theme"),
							themes: {
								sistema: t("home.themeSystem"),
								claro: t("home.themeLight"),
								oscuro: t("home.themeDark"),
							},
						}}
					/>
				}
			/>
			<main
				id="content"
				tabIndex={-1}
				className="mx-auto w-full max-w-container px-4 py-8 md:px-8 md:py-12"
			>
				{children}
			</main>
		</>
	);
}
