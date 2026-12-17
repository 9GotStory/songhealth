// Which texts a shell command posts to GitHub (#527 retro). It imports nothing, so node:test checks
// it directly (tests/node/post-check.test.ts).

/** Where a command can begin: the start, after a separator, or inside parentheses. */
const START = /(?:^|[;&|(\n`])\s*(?:\w+=\S*\s+)*(?:rtk\s+)?gh\s+(?:(?:-R|--repo)\s+\S+\s+)?/.source;

const POSTS = new RegExp(
	`${START}(?:issue|pr|release)\\s+(?:create|new|comment|edit|close|reopen|review|merge)\\b`,
);
/** `gh api` sends a text by a field, an input or a method of its own. */
const SENDS = new RegExp(
	`${START}api\\b[^\\n;|]*\\s(?:-f|-F|--field|--raw-field|--input|-X|--method)\\b`,
);

const VALUE = /("[^"]*"|'[^']*'|[^\s"';|&)]+)/.source;

/**
 * The files whose text a command posts, as it writes their names, or none at all when it posts
 * nothing. A text written in the command itself is for the caller to read there.
 */
export function postedBy(command: string): string[] | undefined {
	// What a heredoc holds is the text of a file or of a post, not a command.
	const commands = command.replace(
		/<<-?\s*(["']?)(\w+)\1([^\n]*)\n[\s\S]*?(?:\n\s*\2(?=\s|$)|$)/g,
		"$3",
	);
	const posts = POSTS.test(commands);
	if (!posts && !SENDS.test(commands)) return undefined;
	const options = posts ? "--body-file|--notes-file|-F" : "--input";
	const named = new RegExp(`(?:\\s(?:${options})(?:=|\\s+)|=@|\\$\\(cat\\s+)${VALUE}`, "g");
	return [...commands.matchAll(named)].map(([, name]) => name!.replace(/^(["'])(.*)\1$/, "$2"));
}
