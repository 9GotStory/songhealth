// Media on public pages (#55; spec #51 "Public reads", `03` §17).
//
// A page shows a CMS image or offers a Document's file only while the file can be served: EmDash
// serves local media from its storage by key, and a media item deleted in Admin takes its stored
// file with it. These tests drive the check with a stand-in for EmDash's storage adapter.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { availableBody, availableMedia, downloadableFile } from "../../src/lib/media.ts";

/**
 * A stand-in for EmDash's storage adapter holding `files` (storage key → size in bytes), and the
 * runtime that carries it. A missing key fails the way EmDash's adapters fail (emdash 1.1.0
 * src/storage/local.ts download: an EmDashStorageError with code NOT_FOUND).
 */
function runtimeWith(files: Record<string, number> = {}) {
	const asked: string[] = [];
	const open = new Set<string>();
	const stored = new Map(Object.entries(files));
	return {
		asked,
		/** Keys whose download stream was opened and not cancelled. */
		open,
		runtime: {
			storage: {
				exists(key: string) {
					asked.push(key);
					return Promise.resolve(stored.has(key));
				},
				download(key: string) {
					asked.push(key);
					const size = stored.get(key);
					if (size === undefined) {
						return Promise.reject(
							Object.assign(new Error(`File not found: ${key}`), { code: "NOT_FOUND" }),
						);
					}
					open.add(key);
					const body = new ReadableStream<Uint8Array>({
						cancel: () => void open.delete(key),
					});
					return Promise.resolve({ body, contentType: "application/pdf", size });
				},
			},
			getPublicMediaUrl: (key: string) => `/_emdash/api/media/file/${key}`,
		},
	};
}

describe("availableMedia", () => {
	it("gives back local media whose stored file exists, looked up by its storage key", async () => {
		const { asked, runtime } = runtimeWith({ "01JX0001.png": 2_048 });
		const image = { id: "01JX0001", provider: "local", meta: { storageKey: "01JX0001.png" } };
		assert.equal(await availableMedia(image, runtime), image);
		assert.deepEqual(asked, ["01JX0001.png"]);
	});

	it("gives nothing once the stored file is gone, as after its media item was deleted", async () => {
		const { runtime } = runtimeWith();
		const image = { id: "01JX0002", provider: "local", meta: { storageKey: "01JX0002.png" } };
		assert.equal(await availableMedia(image, runtime), undefined);
	});

	it("takes a value without a provider as local media, the way EmDash does", async () => {
		const { runtime } = runtimeWith({ "01JX0003.pdf": 10 });
		const file = { id: "01JX0003", meta: { storageKey: "01JX0003.pdf" } };
		assert.equal(await availableMedia(file, runtime), file);
	});

	it("looks a value without a cached storage key up by its id, as EmDash's image URL does", async () => {
		const { asked, runtime } = runtimeWith({ "01JX0005": 10 });
		const image = { id: "01JX0005", provider: "local" };
		assert.equal(await availableMedia(image, runtime), image);
		assert.deepEqual(asked, ["01JX0005"]);
	});

	it("gives nothing for media of another provider, which a page could only show from another origin", async () => {
		const { asked, runtime } = runtimeWith({ "photo-1": 10 });
		const image = {
			id: "photo-1",
			provider: "external",
			src: "https://images.example/photo-1.jpg",
		};
		assert.equal(await availableMedia(image, runtime), undefined);
		assert.deepEqual(asked, [], "the storage is not asked about another provider's media");
	});

	it("gives nothing without a value or without a storage adapter to serve it", async () => {
		const image = { id: "01JX0004", meta: { storageKey: "01JX0004.png" } };
		assert.equal(await availableMedia(undefined, runtimeWith().runtime), undefined);
		assert.equal(await availableMedia(image, undefined), undefined);
		assert.equal(await availableMedia(image, { storage: null }), undefined);
	});
});

describe("downloadableFile", () => {
	/**
	 * A file field value as EmDash saves the Admin's pick (@emdash-cms/admin 1.1.0
	 * FileFieldRenderer, normalised by emdash 1.1.0 src/media/normalize.ts, which keeps no size).
	 */
	function pickedFile(storageKey: string, filename: string) {
		return {
			id: storageKey.replace(/\..*$/, ""),
			provider: "local",
			filename,
			mimeType: "application/pdf",
			meta: { storageKey },
		};
	}

	it("offers a stored file at EmDash's media URL, labelled with its file type and size, under its original name, and names its type and its size alone", async () => {
		const { runtime } = runtimeWith({ "01JX0010.pdf": 1_258_291 });
		assert.deepEqual(
			await downloadableFile(pickedFile("01JX0010.pdf", "แผนปฏิบัติการ 2569.pdf"), runtime),
			{
				href: "/_emdash/api/media/file/01JX0010.pdf",
				label: "PDF, 1.2 MB",
				type: "PDF",
				size: "1.2 MB",
				filename: "แผนปฏิบัติการ 2569.pdf",
			},
		);
	});

	it("releases the stored file it opened to read the size", async () => {
		const { open, runtime } = runtimeWith({ "01JX0015.pdf": 10 });
		await downloadableFile(pickedFile("01JX0015.pdf", "a.pdf"), runtime);
		assert.deepEqual([...open], []);
	});

	it("offers nothing when the stored file is gone", async () => {
		const { runtime } = runtimeWith();
		assert.equal(await downloadableFile(pickedFile("01JX0011.pdf", "a.pdf"), runtime), undefined);
	});

	it("offers nothing for another provider's file, or without EmDash's storage and media URL", async () => {
		const external = { id: "", provider: "external", src: "https://files.example/a.pdf" };
		assert.equal(await downloadableFile(external, runtimeWith().runtime), undefined);
		const file = pickedFile("01JX0016.pdf", "a.pdf");
		assert.equal(await downloadableFile(file, undefined), undefined);
		const { storage } = runtimeWith({ "01JX0016.pdf": 10 }).runtime;
		assert.equal(await downloadableFile(file, { storage }), undefined);
	});

	it("passes on a storage failure other than a missing file", async () => {
		const runtime = {
			storage: {
				exists: () => Promise.resolve(true),
				download: () =>
					Promise.reject(Object.assign(new Error("disk unreadable"), { code: "DOWNLOAD_FAILED" })),
			},
			getPublicMediaUrl: (key: string) => `/_emdash/api/media/file/${key}`,
		};
		await assert.rejects(
			downloadableFile(pickedFile("01JX0017.pdf", "a.pdf"), runtime),
			/disk unreadable/,
		);
	});

	it("writes the size in the Admin's units, with at most one decimal", async () => {
		const labelOf = async (bytes: number) =>
			(
				await downloadableFile(
					pickedFile("01JX0012.pdf", "a.pdf"),
					runtimeWith({ "01JX0012.pdf": bytes }).runtime,
				)
			)?.label;
		assert.equal(await labelOf(0), "PDF, 0 B");
		assert.equal(await labelOf(820), "PDF, 820 B");
		assert.equal(await labelOf(358_400), "PDF, 350 KB");
		assert.equal(await labelOf(1_536), "PDF, 1.5 KB");
		assert.equal(await labelOf(5_368_709_120), "PDF, 5 GB");
	});

	it("takes the type from the stored file's key when the filename has no extension", async () => {
		const { runtime } = runtimeWith({ "01JX0014.pdf": 2_048 });
		const file = await downloadableFile(pickedFile("01JX0014.pdf", "ตารางสรุป"), runtime);
		assert.deepEqual([file?.label, file?.type], ["PDF, 2 KB", "PDF"]);
	});

	it("labels a file with neither extension by its size alone, and names no type", async () => {
		const { runtime } = runtimeWith({ "01JX0018": 2_048 });
		const file = await downloadableFile(pickedFile("01JX0018", "ตารางสรุป"), runtime);
		assert.deepEqual([file?.label, file && "type" in file], ["2 KB", false]);
	});
});

describe("availableBody", () => {
	/**
	 * An image block as the Admin editor saves a picked media item: its media id as `_ref` and its
	 * URL, EmDash's media route with the storage key (emdash 1.1.0
	 * src/content/converters/prosemirror-to-portable-text.ts convertImage; the media item's `url`,
	 * src/astro/routes/api/media.ts addUrlToMedia).
	 */
	function imageBlock(key: string, storageKey: string) {
		return {
			_type: "image",
			_key: key,
			asset: { _ref: `media-${key}`, url: `/_emdash/api/media/file/${storageKey}` },
			alt: `ภาพ ${key}`,
		};
	}

	function textBlock(key: string) {
		return { _type: "block", _key: key, style: "normal", children: [] };
	}

	it("keeps the text and the images whose stored files exist, in order, asking by the storage key in their URL", async () => {
		const { asked, runtime } = runtimeWith({ "01JX0020.png": 10, "01JX0021.png": 10 });
		const body = [
			textBlock("t1"),
			imageBlock("i1", "01JX0020.png"),
			textBlock("t2"),
			imageBlock("i2", "01JX0021.png"),
		];
		assert.deepEqual(await availableBody(body, runtime), body);
		assert.deepEqual(asked, ["01JX0020.png", "01JX0021.png"]);
	});

	it("leaves out an image whose stored file is gone, as after its media item was deleted", async () => {
		const { runtime } = runtimeWith({ "01JX0022.png": 10 });
		const kept = imageBlock("i1", "01JX0022.png");
		const gone = imageBlock("i2", "01JX0023.png");
		const body = [textBlock("t1"), gone, kept, textBlock("t2")];
		assert.deepEqual(await availableBody(body, runtime), [textBlock("t1"), kept, textBlock("t2")]);
	});

	it("looks an image without a URL up by its media id, as EmDash's renderer does", async () => {
		const { asked, runtime } = runtimeWith({ "01JX0024": 10 });
		const image = { _type: "image", _key: "i1", asset: { _ref: "01JX0024" } };
		assert.deepEqual(await availableBody([image], runtime), [image]);
		assert.deepEqual(asked, ["01JX0024"]);
	});

	it("leaves out an image of another provider or at another address, which a page could only show from another origin", async () => {
		const { asked, runtime } = runtimeWith({ "photo-1": 10 });
		const otherProvider = {
			_type: "image",
			_key: "i1",
			asset: { _ref: "photo-1", url: "https://images.example/photo-1.jpg", provider: "external" },
		};
		const otherAddress = {
			_type: "image",
			_key: "i2",
			asset: { _ref: "photo-1", url: "https://images.example/photo-1.jpg" },
		};
		assert.deepEqual(await availableBody([otherProvider, otherAddress], runtime), []);
		assert.deepEqual(asked, [], "the storage is not asked about media it does not hold");
	});

	it("keeps only the gallery pictures whose stored files exist, and leaves out a gallery with none", async () => {
		const { runtime } = runtimeWith({ "01JX0025.png": 10 });
		const kept = imageBlock("g1", "01JX0025.png");
		const gone = imageBlock("g2", "01JX0026.png");
		const gallery = { _type: "gallery", _key: "gal1", images: [gone, kept], columns: 2 };
		const empty = { _type: "gallery", _key: "gal2", images: [imageBlock("g3", "01JX0027.png")] };
		assert.deepEqual(await availableBody([gallery, empty], runtime), [
			{ ...gallery, images: [kept] },
		]);
	});

	it("leaves out every image without a storage adapter to serve it", async () => {
		const body = [textBlock("t1"), imageBlock("i1", "01JX0028.png")];
		assert.deepEqual(await availableBody(body, undefined), [textBlock("t1")]);
	});
});
