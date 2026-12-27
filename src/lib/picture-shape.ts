// The shape of a picture, which says how a card shows it (Feature 021 #696; spec #692 "Shared
// pieces", Titles; src/components/CardPicture.astro).

/**
 * Whether a picture is portrait: higher than it is wide. A square one is not, nor one whose size
 * EmDash could not read, which has no width and height (docs/agents/emdash-1.1.0.md "Media").
 */
export function isPortrait({ width, height }: { width?: number; height?: number }): boolean {
	return !!width && (height ?? 0) > width;
}
