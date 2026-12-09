import { Footer, MarketingNav } from "@jotis-me/react";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { t } from "@/lib/messages";

export default function PublicLayout({ children }: { children: ReactNode }) {
	return (
		<>
			<MarketingNav brand={<Brand />} items={[]} />
			<main
				id="content"
				tabIndex={-1}
				className="mx-auto w-full max-w-container px-4 py-16 md:px-8 md:py-24"
			>
				{children}
			</main>
			<Footer
				type="small-01"
				brand={<Brand />}
				links={[{ label: t("footer.privacy"), href: "/privacy" }]}
				copyright={t("footer.suite")}
			/>
		</>
	);
}
