import assert from "node:assert/strict";
import test from "node:test";
import { createNoticeRepository } from "#ivlyrics/app/noticeRepository.mjs";

const notice = (id, date, extra) => ({ id, date, priority: "normal", ...extra });

test("closing all notices remembers the shown ones without another request", async () => {
	const stored = new Map();
	let requests = 0;
	const notices = [notice("newest", "2026-12-20"), notice("older", "2026-12-18"), notice("expired", "2026-12-01", { expiresAt: "2026-12-02" })];
	const open = () => createNoticeRepository({
		getStorage: () => ({ getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) }),
		request: async () => { requests++; return Response.json({ notices }); },
	});
	const repository = open();
	const shown = await repository.getUnseenNotices();
	assert.deepEqual(shown.map(({ id }) => id), ["newest", "older"]);
	repository.dismissAllNotices(shown);
	assert.equal(requests, 1);
	assert.deepEqual(await open().getUnseenNotices(), []);

	notices.push(notice("later", "2026-12-21"));
	assert.deepEqual((await open().getUnseenNotices()).map(({ id }) => id), ["later"]);
});
