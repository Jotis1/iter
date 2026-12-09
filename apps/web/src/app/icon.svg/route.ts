// The favicon, drawn by Regula: Iter's letters and hue in the solid variant, which Regula picks for small sizes because
// the dark one blurs in dark tabs (foundation «Marca e iconos de app»).
import { appIconSvg } from "@jotis-me/react/app-icon";

export const dynamic = "force-static";

export function GET() {
	return new Response(appIconSvg({ letters: "It", hue: "rose", variant: "solid", label: "Iter" }, 32), {
		headers: { "Content-Type": "image/svg+xml" },
	});
}
