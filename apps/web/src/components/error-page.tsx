import { FeaturedIcon, type IconProp } from "@jotis-me/react";
import type { ReactNode } from "react";

/**
 * The body of an error page (404 or a failure), built like Regula's own 404: a `FeaturedIcon`, the title as the page's
 * `h1` and the way out. `EmptyState` is not used here because its title is an `h3`, which breaks the heading order.
 */
export function ErrorPage({
	icon,
	title,
	body,
	actions,
}: {
	icon: IconProp;
	title: string;
	body: string;
	actions: ReactNode;
}) {
	return (
		<main
			id="content"
			tabIndex={-1}
			className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-16 text-center"
		>
			<FeaturedIcon icon={icon} variant="modern" size="xl" />
			<div className="flex max-w-paragraph flex-col gap-3">
				<h1 className="font-display text-display-sm font-semibold text-primary">{title}</h1>
				<p className="text-lg text-tertiary">{body}</p>
			</div>
			<div className="flex flex-wrap justify-center gap-3">{actions}</div>
		</main>
	);
}
