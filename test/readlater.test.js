import test from "node:test";
import assert from "node:assert/strict";
import { ObjectId } from "mongodb";

import ReadLaterEndpoint from "../index.js";
import { readlaterApiController } from "../lib/controllers/api.js";
import { readlaterController } from "../lib/controllers/readlater.js";
import { call, createApplication } from "./support/database.js";

const item = (n, more) => ({
  _id: `${n}`,
  url: `https://example.com/${n}`,
  title: `Item ${n}`,
  source: "manual",
  savedAt: `2026-12-0${n}T00:00:00.000Z`,
  ...more,
});
const seeded = (...items) => createApplication({ readlater_items: items });
const saved = (application) => application.collections.get("readlater_items").docs;

test("a link is saved once, with its own id", async () => {
  const application = createApplication();
  const body = { url: "https://example.com/a", title: "A", source: "microsub" };

  const first = await call(readlaterController.save, application, { body });
  const second = await call(readlaterController.save, application, { body });

  assert.equal(typeof first.body.item._id, "string");
  assert.equal(second.body.alreadySaved, true);
  assert.equal(second.body.item._id, first.body.item._id);
  assert.equal(saved(application).length, 1);
});

test("only a web address can be saved", async () => {
  const application = createApplication();
  const bad = ["javascript:alert(1)", " javascript:alert(1)", "data:text/html,a", "nope", "https://", { a: 1 }];

  for (const url of bad) {
    const { statusCode } = await call(readlaterController.save, application, { body: { url } });
    assert.equal(statusCode, 400, String(url));
    const { body } = await call(readlaterController.bookmarklet, application, { query: { url } });
    assert.ok(body.error, String(url));
  }
  assert.equal(saved(application).length, 0);
});

test("a title that is not text does not break the search", async () => {
  const application = createApplication();
  const body = { url: "https://example.com/a", title: { a: 1 }, source: 2 };
  await call(readlaterController.save, application, { body });

  const { statusCode } = await call(readlaterApiController.listItems, application, { query: { q: "a" } });
  assert.equal(statusCode, 200);
});

test("the bookmarklet saves the page, named by its address if untitled", async () => {
  const application = createApplication();
  const { body } = await call(readlaterController.bookmarklet, application, {
    query: { url: "https://example.com/a" },
  });

  assert.equal(body.savedItem.title, "https://example.com/a");
  assert.equal(body.alreadySaved, false);
});

test("items saved before 1.1.0 keep their id, and can be deleted by it", async () => {
  const _id = new ObjectId();
  const application = seeded(item(1, { _id }), item(2));

  const { body } = await call(readlaterApiController.listItems, application);
  assert.deepEqual(body.items.map(({ id }) => id), ["2", String(_id)]);

  for (const id of [String(_id), "2"]) {
    const { body } = await call(readlaterController.remove, application, { body: { id } });
    assert.equal(body.success, true);
  }
  assert.equal(saved(application).length, 0);
  const again = await call(readlaterController.remove, application, { body: { id: "nope" } });
  assert.equal(again.statusCode, 404);
});

test("items are searched by title and address, filtered and sorted", async () => {
  const application = seeded(
    item(1, { title: "About C++ (part 1)" }),
    item(2, { url: "https://c++.example", source: "microsub" }),
    item(3, { title: null }),
  );
  const ids = async (query) => {
    const { body } = await call(readlaterApiController.listItems, application, { query });
    return body.items.map(({ id }) => id);
  };

  assert.deepEqual(await ids({ q: "C++" }), ["2", "1"]);
  assert.deepEqual(await ids({ q: "(PART" }), ["1"]);
  assert.deepEqual(await ids({ sort: "asc" }), ["1", "2", "3"]);
  assert.deepEqual(await ids({ source: "microsub" }), ["2"]);
});

test("each source is listed once", async () => {
  const application = seeded(item(1), item(2, { source: "blogroll" }), item(3));
  const { body } = await call(readlaterApiController.listSources, application);

  assert.deepEqual(body.items, ["blogroll", "manual"]);
});

test("feed.json is a JSON Feed of the newest items", async () => {
  const application = seeded(
    item(1),
    item(2, { url: "javascript:alert(1)" }),
    item(3, { url: 'https://example.com/"a' }),
  );
  const { headers, body } = await call(readlaterApiController.feed, application, {
    query: { limit: "2" },
  });

  assert.equal(headers["content-type"], "application/feed+json");
  assert.deepEqual(JSON.parse(body), {
    version: "https://jsonfeed.org/version/1.1",
    title: "Read It Later",
    home_page_url: "https://example.com",
    feed_url: "https://example.com/readlater/feed.json",
    items: [
      {
        id: "3",
        url: "https://example.com/%22a",
        title: "Item 3",
        content_text: "Item 3",
        date_published: "2026-12-03T00:00:00.000Z",
        tags: ["manual"],
      },
      {
        id: "2",
        title: "Item 2",
        content_text: "Item 2",
        date_published: "2026-12-02T00:00:00.000Z",
        tags: ["manual"],
      },
    ],
  });
});

test("the plug-in needs no database at init, and declares its indexes", () => {
  const added = {};
  new ReadLaterEndpoint().init({
    config: { application: {} },
    addEndpoint() {},
    addCollection: (name, indexes) => (added[name] = indexes),
  });

  assert.deepEqual(added.readlater_items[0], { key: { url: 1 }, unique: true });
});
