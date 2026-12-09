"use client";

import { AvatarLabel, Dropdown, Notification } from "@jotis-me/react";
import { LogOut01 } from "@untitledui/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "./auth-client";

/** The account corner of the header: who is in, and «Cerrar sesión», which closes the session on the server. */
export function AccountMenu({
	name,
	email,
	image,
	labels,
}: {
	name: string;
	email: string;
	image: string | null;
	labels: { account: string; signOut: string; signOutFailed: string };
}) {
	const router = useRouter();
	const [failed, setFailed] = useState(false);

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
