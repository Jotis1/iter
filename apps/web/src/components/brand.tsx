import { AppIcon } from "@jotis-me/react";
import Link from "next/link";
import { t } from "@/lib/messages";

/** Iter's icon and name, linking to `href`: the brand of every header (design.md, decision 6). */
export function Brand({ href = "/" }: { href?: string }) {
	return (
		<Link href={href} className="flex items-center gap-2 rounded-md" aria-label={t("app.home")}>
			<AppIcon letters="It" hue="rose" size={32} label={t("app.name")} />
			<span className="font-display text-lg font-bold text-primary">{t("app.name")}</span>
		</Link>
	);
}
