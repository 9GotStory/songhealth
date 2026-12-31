/**
 * The look of a filled pill on an inner page's light hero or under it (Feature 021 #698, #705; spec
 * #692 "Shared pieces"): brand-dark with white words, 48 px high or more, brand-primary under the
 * pointer. A link takes it through PillLink.astro; a link that may leave the site
 * (ContentLink.astro), which marks itself, the button of a form in the hero's card
 * (HeroFilterForm.astro) and the Feedback form's (FeedbackForm.astro, #711) take it by themselves.
 */
export const FILLED_PILL =
	"inline-flex min-h-12 items-center gap-2 rounded-pill border border-transparent bg-brand-dark px-6 py-2 text-copy font-semibold text-surface-base hover:bg-brand-primary motion-safe:transition-colors";
