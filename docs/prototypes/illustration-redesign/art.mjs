// PROTOTYPE (throwaway): the illustration set the three Homepage variants share.
// One style: a deep line (3 px at every size), a white body, and a pastel fill set off from it.
// Colours are classes, so the page's palette switch recolours every picture.

const il = (name, inner) =>
	`<svg class="il il-${name}" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${inner}</svg>`;

const spark = (x, y) =>
	`<g class="m m-twinkle"><path class="s s2" d="M${x} ${y - 6}v12M${x - 6} ${y}h12"/></g>`;

export const art = {
	// Services
	complaint: il(
		"complaint",
		`<path class="p-peach" d="M34 34h58a10 10 0 0 1 10 10v34a10 10 0 0 1-10 10H66L48 104V88H34a10 10 0 0 1-10-10V44a10 10 0 0 1 10-10z"/>
<path class="sf" d="M26 24h58a10 10 0 0 1 10 10v34a10 10 0 0 1-10 10H58L40 94V78H26a10 10 0 0 1-10-10V34a10 10 0 0 1 10-10z"/>
<g class="m m-pop"><path class="s" d="M55 36v18"/><circle class="d" cx="55" cy="64" r="2.8"/></g>
<g class="m m-twinkle"><path class="s s2" d="M103 21l5-5M108 32h8M95 15V7"/></g>`,
	),
	heart: il(
		"heart",
		`<path class="p-peach" d="M67 105C31 81 27 53 45 43c12-6 20 2 22 8 2-6 10-14 22-8 18 10 14 38-22 62z"/>
<g class="m m-beat"><path class="sf" d="M60 98C24 74 20 46 38 36c12-6 20 2 22 8 2-6 10-14 22-8 18 10 14 38-22 62z"/></g>
<path class="s" d="M14 66h26l6-13 9 25 8-18 4 6h14"/>
<circle class="p-sun m m-float" cx="100" cy="24" r="7"/>`,
	),
	leaf: il(
		"leaf",
		`<circle class="p-sun" cx="26" cy="24" r="9"/>
<path class="p-sage" d="M35 101C35 61 63 39 103 37c0 38-26 64-68 64z"/>
<g class="m m-sway"><path class="sf" d="M28 94C28 54 56 32 96 30c0 38-26 64-68 64z"/><path class="s" d="M28 94 80 44"/><path class="s s2" d="M46 76h20M58 64V46M68 54h16"/></g>
<g class="m m-drift"><path class="s s2" d="M10 50c7-5 13 5 20 0s13 5 20 0"/></g>`,
	),
	syringe: il(
		"syringe",
		`<g transform="rotate(-40 60 60)"><rect class="p-sky" x="42" y="57" width="52" height="24" rx="6"/>
<path class="s" d="M36 60H14"/><rect class="sf" x="36" y="48" width="50" height="24" rx="6"/>
<path class="s s2" d="M48 48v8M58 48v8M68 48v8"/>
<g class="m m-push"><rect class="p-jade" x="72" y="52" width="10" height="16" rx="3"/><path class="s" d="M86 60h18M104 50v20"/></g></g>
<g class="m m-drop"><path class="p-sky" d="M13 103c0-5 6-10 6-14 0 4 6 9 6 14a6 6 0 0 1-12 0z"/></g>
${spark(98, 28)}`,
	),
	document: il(
		"document",
		`<rect class="p-lilac" x="38" y="26" width="58" height="76" rx="8"/>
<path class="sf" d="M30 26a8 8 0 0 1 8-8h32l18 18v48a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8z"/>
<path class="s" d="M70 18v18h18"/>
<path class="s s2" d="M42 50h30M42 62h34M42 74h18"/>
<g class="m m-pop"><circle class="sf fy" cx="88" cy="88" r="15"/><path class="s" d="M88 80v15M82 90l6 6 6-6"/></g>`,
	),
	shield: il(
		"shield",
		`<path class="p-sky" d="M67 24l34 12v28c0 22-16 38-34 46-18-8-34-24-34-46V36z"/>
<path class="sf" d="M60 16l34 12v28c0 22-16 38-34 46-18-8-34-24-34-46V28z"/>
<g class="m m-pop"><path class="s" d="M45 60l11 11 20-23"/></g>
${spark(104, 18)}`,
	),
	// Health Topics
	cold: il(
		"cold",
		`<path class="p-lilac" d="M41 82c0-34 52-34 52 0z"/>
<path class="sf" d="M34 74c0-34 52-34 52 0z"/><path class="s s2" d="M48 54v18M60 50v22M72 54v18"/>
<g class="m m-sway"><circle class="sf fy" cx="60" cy="38" r="9"/></g>
<rect class="sf fp" x="26" y="72" width="68" height="18" rx="9"/>
<g class="m m-fall"><path class="s s2" d="M102 26v14M96 29.500l12 7M108 29.500l-12 7"/></g>
<g class="m m-fall m-late"><path class="s s2" d="M18 42v10M13.700 44.500l8.600 5M22.300 44.500l-8.600 5"/></g>
<circle class="d" cx="104" cy="62" r="2.200"/><circle class="d" cx="24" cy="22" r="2.200"/>`,
	),
	pm25: il(
		"pm25",
		`<path class="p-sky" d="M40 34a13 13 0 0 1 25-6 11 11 0 0 1 20 5 9 9 0 0 1 3 17H44a10 10 0 0 1-4-16z"/>
<path class="p-mint" d="M36 60c16-8 40-8 56 0v24c-16 12-40 12-56 0z"/>
<path class="sf" d="M28 54c16-8 40-8 56 0v24c-16 12-40 12-56 0z"/>
<path class="s s2" d="M37 62c12-4 26-4 38 0M37 72c12 4 26 4 38 0"/>
<path class="s" d="M28 58c-11 0-13 14 0 16M84 58c11 0 13 14 0 16"/>
<g class="m m-drift"><circle class="d" cx="104" cy="52" r="2.600"/><circle class="d" cx="110" cy="68" r="1.800"/><circle class="d" cx="98" cy="72" r="1.800"/><circle class="p-sun" cx="106" cy="88" r="5"/></g>`,
	),
	stroke: il(
		"stroke",
		`<circle class="p-peach" cx="65" cy="72" r="32"/>
<path class="s" d="M50 22h16M58 22v10M83 37l6-6"/>
<circle class="sf" cx="58" cy="64" r="32"/>
<path class="s s2" d="M58 38v4M84 64h-4M58 90v-4M32 64h4"/>
<g class="m m-spin"><path class="s" d="M58 64V44"/><path class="s0" d="M58 64v20"/></g><circle class="d" cx="58" cy="64" r="3.200"/>
<g class="m m-twinkle"><path class="s s2" d="M100 56h10M101 44l9-5M101 68l9 5"/></g>`,
	),
	dengue: il(
		"dengue",
		`<circle class="p-sun" cx="66" cy="66" r="40"/><circle class="s" cx="60" cy="60" r="40"/>
<g transform="rotate(28 60 60)"><g transform="rotate(-38 50 54)"><ellipse class="p-sky m m-flutter" cx="50" cy="54" rx="7" ry="16"/></g>
<g transform="rotate(38 70 54)"><ellipse class="p-sky m m-flutter" cx="70" cy="54" rx="7" ry="16"/></g>
<path class="s s2" d="M60 42V30M54 62l-15-5M54 70l-16 5M66 62l15-5M66 70l16 5"/>
<ellipse class="sf" cx="60" cy="68" rx="6" ry="15"/><circle class="sf" cx="60" cy="47" r="5.500"/></g>
<path class="s" d="M32 32l56 56"/>`,
	),
	// Quick Access
	ita: il(
		"ita",
		`<rect class="p-mint" x="34" y="29" width="58" height="76" rx="8"/>
<rect class="sf" x="26" y="22" width="58" height="76" rx="8"/><rect class="sf fy" x="43" y="14" width="24" height="15" rx="5"/>
<path class="s s2" d="M36 48l5 5 8-9M57 49h17M36 66l5 5 8-9M57 67h17"/>
<g class="m m-scan"><circle class="sf fs" cx="86" cy="84" r="13"/><path class="s" d="M95 94l11 11"/></g>`,
	),
	megaphone: il(
		"megaphone",
		`<path class="p-sun" d="M43 58l44-20v56L43 74z"/>
<path class="sf" d="M36 50l44-20v56L36 66z"/><rect class="sf" x="20" y="50" width="16" height="16" rx="4"/>
<path class="s" d="M40 68l6 22h10l-5-19"/>
<g class="m m-wave"><path class="s" d="M90 46c5 6 5 18 0 24"/><path class="s s2" d="M99 38c10 11 10 29 0 40"/></g>`,
	),
	folder: il(
		"folder",
		`<path class="p-sun" d="M24 51a4 4 0 0 1 4-4h24l8 10h40a4 4 0 0 1 4 4v36a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6z"/>
<path class="sf" d="M16 44a4 4 0 0 1 4-4h24l8 10h40a4 4 0 0 1 4 4v36a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z"/>
<g class="m m-rise"><rect class="sf" x="30" y="28" width="52" height="42" rx="5"/><path class="s s2" d="M40 40h30M40 50h20"/></g>
<path class="sf" d="M16 62h80v28a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z"/>`,
	),
	// Section headings
	care: il(
		"care",
		`<path class="p-mint" d="M22 84h16c8 0 10 6 20 6h16l26-12c7-3 12 5 6 10L72 108c-6 3-12 3-18 0l-16-8H22z"/>
<path class="sf" d="M14 76h16c8 0 10 6 20 6h14a6 6 0 0 1 0 12H50h14l26-12c7-3 12 5 6 10L64 104c-6 3-12 3-18 0l-16-8H14z"/>
<g class="m m-beat"><path class="sf fp" d="M60 58C42 46 40 31 50 26c6-3 9 1 10 5 1-4 4-8 10-5 10 5 8 20-10 32z"/></g>
${spark(98, 30)}`,
	),
	people: il(
		"people",
		`<circle class="p-lilac" cx="86" cy="46" r="12"/><path class="p-lilac" d="M66 100c0-16 9-26 22-26s22 10 22 26z"/>
<circle class="s" cx="84" cy="42" r="10"/><path class="s" d="M78 68c15-4 28 8 28 26"/>
<circle class="sf" cx="46" cy="40" r="14"/><path class="sf" d="M18 100c0-20 12-32 28-32s28 12 28 32z"/>`,
	),
	news: il(
		"news",
		`<rect class="p-sky" x="28" y="30" width="74" height="70" rx="8"/>
<rect class="sf" x="20" y="22" width="74" height="70" rx="8"/><rect class="sf fy" x="32" y="34" width="22" height="20" rx="4"/>
<path class="s s2" d="M63 36h20M63 46h20M32 66h51M32 78h34"/>
${spark(106, 18)}`,
	),
	station: il(
		"station",
		`<rect class="p-mint" x="34" y="54" width="66" height="50" rx="4"/>
<rect class="sf" x="26" y="48" width="66" height="48" rx="4"/><path class="sf" d="M20 50l39-24 39 24z"/>
<rect class="sf" x="51" y="72" width="16" height="24" rx="3"/><path class="s s2" d="M35 60h10v10H35zM73 60h10v10H73z"/>
<path class="p-peach" d="M59 66c-6-4-7-9-3-11 2-1 3 1 3 2 0-1 1-3 3-2 4 2 3 7-3 11z"/>
<g class="m m-pin"><path class="sf fy" d="M98 12a12 12 0 0 1 12 12c0 9-12 21-12 21S86 33 86 24a12 12 0 0 1 12-12z"/><circle class="d" cx="98" cy="24" r="3.600"/></g>`,
	),
	camera: il(
		"camera",
		`<rect class="p-peach" x="26" y="43" width="82" height="58" rx="10"/>
<path class="sf" d="M18 44a8 8 0 0 1 8-8h14l6-10h28l6 10h14a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H26a8 8 0 0 1-8-8z"/>
<circle class="sf fs" cx="60" cy="62" r="16"/><circle class="s s2" cx="60" cy="62" r="7"/><circle class="d" cx="90" cy="48" r="2.600"/>
<g class="m m-twinkle"><path class="s s2" d="M105 20l5-5M109 31h8M97 14V6"/></g>`,
	),
	phone: il(
		"phone",
		`<path class="p-sun" d="M45 29l14 14-8 12c4 12 16 24 28 28l12-8 14 14c-4 12-16 18-30 14-22-6-38-22-44-44-4-14 2-26 14-30z"/>
<g class="m m-ring"><path class="sf" d="M38 22l14 14-8 12c4 12 16 24 28 28l12-8 14 14c-4 12-16 18-30 14-22-6-38-22-44-44-4-14 2-26 14-30z"/></g>
<g class="m m-wave"><path class="s" d="M70 30c10 2 18 10 20 20"/><path class="s s2" d="M74 15c16 3 28 15 31 31"/></g>`,
	),
};

/** Lucide's control icons (ISC), the ones the brief keeps: 24 px grid, 2 px stroke. */
const lucide = (inner, size = 20) =>
	`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

export const icon = {
	search: (s) => lucide(`<circle cx="11" cy="11" r="8"/><path d="m21 21-4.300-4.300"/>`, s),
	arrow: (s) => lucide(`<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>`, s),
	menu: (s) => lucide(`<path d="M4 12h16M4 6h16M4 18h16"/>`, s),
	out: (s) => lucide(`<path d="M7 7h10v10"/><path d="M7 17 17 7"/>`, s),
	pin: (s) =>
		lucide(
			`<path d="M20 10c0 5-5.500 10.200-7.400 11.800a1 1 0 0 1-1.200 0C9.500 20.200 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>`,
			s,
		),
	clock: (s) => lucide(`<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>`, s),
};

/**
 * The landscape of Song district: ridges of the Phi Pan Nam range, the Yom, a health station
 * among houses and teak. `tone` picks the layer colours: light on the page, deep in a hero.
 */
export const landscape = (tone = "light") => `
<svg class="land land-${tone}" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
<g class="m m-sun"><circle class="ls-sun" cx="1080" cy="96" r="46"/></g>
<g class="m m-cloud"><path class="ls-cloud" d="M250 96a22 22 0 0 1 42-8 18 18 0 0 1 34 6 15 15 0 0 1 4 29h-74a17 17 0 0 1-6-27z"/></g>
<g class="m m-cloud m-late"><path class="ls-cloud" d="M820 62a16 16 0 0 1 31-6 13 13 0 0 1 25 5 11 11 0 0 1 3 21h-55a12 12 0 0 1-4-20z"/></g>
<path class="ls-far" d="M0 220C120 150 200 120 300 170c80 40 130-60 260-50 120 10 160 80 260 60 110-20 160-90 280-70 120 20 200 80 340 40v210H0z"/>
<path class="ls-mid" d="M0 262c160-60 260-30 400-20 140 10 200-50 360-30 160 20 240 50 380 20 120-25 220 0 300-15v143H0z"/>
<path class="ls-river" d="M676 232c26 12-30 22 4 38 52 22-44 34 20 68h84c-72-30 26-46-36-68-30-12 14-26-40-38z"/>
<path class="ls-near" d="M0 302c200-40 380 0 560-10 200-10 300-40 480-10 160 25 280 0 400 10v68H0z"/>
<g class="ls-things">
<g transform="translate(872 236)"><rect class="ls-wall" x="0" y="18" width="76" height="40" rx="3"/><path class="ls-roof" d="M-8 20l46-24 46 24z"/><rect class="ls-door" x="30" y="34" width="16" height="24" rx="2"/><path class="ls-heart" d="M38 28c-6-4-7-9-3-11 2-1 3 1 3 2 0-1 1-3 3-2 4 2 3 7-3 11z"/><path class="ls-pole" d="M92 58V6"/><g class="m m-flag"><path class="ls-flag" d="M92 6h22l-6 8 6 8H92z"/></g></g>
<g transform="translate(1010 262)"><rect class="ls-wall" x="0" y="12" width="34" height="24" rx="2"/><path class="ls-roof" d="M-5 14l22-14 22 14z"/></g>
<g transform="translate(760 262)"><rect class="ls-wall" x="0" y="12" width="30" height="22" rx="2"/><path class="ls-roof" d="M-5 14l20-13 20 13z"/></g>
<g transform="translate(330 268)"><rect class="ls-wall" x="0" y="12" width="34" height="24" rx="2"/><path class="ls-roof" d="M-5 14l22-14 22 14z"/></g>
${[
	[240, 286, 1.1],
	[290, 282, 0.8],
	[420, 284, 1],
	[560, 280, 1.2],
	[604, 286, 0.8],
	[820, 286, 0.9],
	[1076, 284, 1.1],
	[1130, 288, 0.8],
	[1250, 290, 1],
	[150, 296, 0.9],
]
	.map(
		([x, y, k], i) =>
			`<g transform="translate(${x} ${y}) scale(${k})"><path class="ls-trunk" d="M0 0v-20"/><g class="m m-tree${i % 2 ? " m-late" : ""}"><ellipse class="ls-tree${i % 3 === 0 ? " ls-tree2" : ""}" cx="0" cy="-34" rx="14" ry="20"/></g></g>`,
	)
	.join("")}
</g>
<path class="ls-front" d="M0 338c240-25 480 10 720-5s480 15 720-5v32H0z"/>
</svg>`;

/** Three translucent waves: the lower edge of a band. */
export const waves = (cls = "") => `
<svg class="waves ${cls}" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" focusable="false">
<path class="wv wv1" d="M0 60c180-50 360 40 600 10s420-70 840-10v80H0z"/>
<path class="wv wv2" d="M0 86c240-40 420 30 720 6s480-40 720 4v44H0z"/>
<path class="wv wv3" d="M0 112c300-30 540 24 840 4s420-20 600 0v24H0z"/>
</svg>`;

/** An organic blob, for behind a picture or a portrait. */
export const blob = (cls = "") =>
	`<svg class="blob ${cls}" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><path d="M100 12c34-6 66 14 78 44 12 32 4 70-20 92-26 24-66 34-98 18C28 150 8 116 14 82c6-36 44-64 86-70z"/></svg>`;
