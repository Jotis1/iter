import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { es } from "@/data/messages/es";
import { ActivityEventsProvider } from "@/features/activities/events";
import { TestActivity } from "@/features/activities/test-activity";

// The component reaches the server action, which reads the session
vi.mock("server-only", () => ({}));
vi.mock("@/features/progress/actions", () => ({ answerActivity: vi.fn() }));

// Without a DOM in the unit tests, these render the markup; that `onResult` is called after correcting is covered by the
// review e2e, where «Siguiente» only shows once it is.

const prompt = {
	question: "¿Qué es la socialización?",
	options: [
		{ id: 2, text: "Un trastorno" },
		{ id: 0, text: "La adaptación a un grupo" },
		{ id: 1, text: "El crecimiento físico" },
	],
	multiple: false,
};
const props = { activityId: "a", position: "Pregunta 1 de 1", prompt, labels: es.test };

describe("TestActivity", () => {
	it("shows the options in the order of the prompt, named by their id", () => {
		const html = renderToStaticMarkup(<TestActivity {...props} result={null} />);
		const order = ["Un trastorno", "La adaptación a un grupo", "El crecimiento físico"].map((t) =>
			html.indexOf(t),
		);
		expect(order).toEqual([...order].sort((a, b) => a - b));
		expect(html).toContain('value="2"');
	});

	it("shows a correction in the order of the prompt", () => {
		const result = {
			correct: true,
			feedback: {
				options: [
					{
						id: 0,
						text: "La adaptación a un grupo",
						correct: true,
						selected: true,
						explanation: "Sí.",
					},
					{
						id: 1,
						text: "El crecimiento físico",
						correct: false,
						selected: false,
						explanation: "No.",
					},
					{ id: 2, text: "Un trastorno", correct: false, selected: false, explanation: "Tampoco." },
				],
			},
		};
		const html = renderToStaticMarkup(<TestActivity {...props} result={result} />);
		expect(html.indexOf("Tampoco.")).toBeLessThan(html.indexOf("Sí."));
		expect(html.indexOf("Sí.")).toBeLessThan(html.indexOf("No."));
	});

	it("renders the same with the events of a review around it as without", () => {
		const alone = renderToStaticMarkup(<TestActivity {...props} result={null} />);
		const inReview = renderToStaticMarkup(
			<ActivityEventsProvider value={{ onResult: vi.fn() }}>
				<TestActivity {...props} result={null} />
			</ActivityEventsProvider>,
		);
		expect(inReview.replaceAll(/_R_[\w]+_/g, "")).toBe(alone.replaceAll(/_R_[\w]+_/g, ""));
	});
});
