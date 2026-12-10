"use client";

import { AvatarLabel, ButtonGroup, Dropdown, Notification } from "@jotis-me/react";
import { LogOut01, Monitor01, Moon01, Sun } from "@untitledui/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type ThemeChoice, useTheme } from "@/features/theme/theme";
import { authClient } from "./auth-client";

const THEME_ICONS = { sistema: Monitor01, claro: Sun, oscuro: Moon01 } as const;

/**
 * The account corner of the header: who is in, the theme and «Cerrar sesión», which closes the session on the server.
 * The theme is a row in the panel's footer, like the «Tema» row of Regula's mobile menu (design.md of theme-choice,
 * decision 3): choosing does not close the menu, so the change shows with the panel open.
 */
export function AccountMenu({
	name,
	email,
	image,
	labels,
}: {
	name: string;
	email: string;
	image: string | null;
	labels: {
		account: string;
		signOut: string;
		signOutFailed: string;
		theme: string;
		themes: Record<ThemeChoice, string>;
	};
}) {
	const router = useRouter();
	const [failed, setFailed] = useState(false);
	const [theme, setTheme] = useTheme();

	async function signOut() {
		const { error } = await authClient.signOut();
		if (error) {
			setFailed(true);
			return;
		}
		// Back to the landing; the cached internal pages are dropped so «back» asks the server again
		router.push("/");
		router.refresh();
	}

	return (
		<>
			<Dropdown
				label={name}
				aria-label={labels.account}
				header={
					<AvatarLabel name={name} supporting={email} src={image ?? undefined} alt="" size="md" />
				}
				items={[{ icon: LogOut01, label: labels.signOut, onSelect: signOut }]}
				footer={
					<>
						<span className="font-medium text-secondary">{labels.theme}</span>
						<ButtonGroup
							size="sm"
							aria-label={labels.theme}
							value={theme}
							onChange={(value) => setTheme(value as ThemeChoice)}
							items={(Object.keys(THEME_ICONS) as ThemeChoice[]).map((value) => ({
								value,
								label: labels.themes[value],
								iconOnly: THEME_ICONS[value],
							}))}
						/>
					</>
				}
			/>
			{failed ? (
				// Regula leaves where a notification sits to the app: bottom right, over the page
				<div className="fixed right-4 bottom-4 z-50 w-full max-w-sm">
					<Notification
						color="error"
						title={labels.signOutFailed}
						onClose={() => setFailed(false)}
					/>
				</div>
			) : null}
		</>
	);
}
