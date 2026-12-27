/**
 * Read It Later item storage operations
 * @module storage/items
 */

import { newId, toId } from "./id.js";

function getCollection(application) {
  return application.collections.get("readlater_items");
}

/**
 * Save a URL for later reading
 * @param {object} application - Indiekit application
 * @param {object} data
 * @param {string} data.url - URL to save
 * @param {string} data.title - Display title
 * @param {string} data.source - Source context
 * @returns {Promise<{item: object, created: boolean}>}
 */
export async function saveItem(application, { url, title, source }) {
  const collection = getCollection(application);
  const existing = await collection.findOne({ url });
  if (existing) {
    return { item: existing, created: false };
  }
  const item = {
    _id: newId(),
    url,
    title: String(title || url),
    source: String(source || "manual"),
    savedAt: new Date().toISOString(),
  };
  await collection.insertOne(item);
  return { item, created: true };
}

/**
 * Delete a saved item
 * @param {object} application
 * @param {object} params
 * @param {string} [params.id] - Item _id
 * @param {string} [params.url] - Item URL
 * @returns {Promise<boolean>}
 */
export async function deleteItem(application, { id, url }) {
  const collection = getCollection(application);
  let filter;
  if (id) {
    filter = { _id: toId(id) };
  } else if (url) {
    filter = { url };
  } else {
    return false;
  }
  const result = await collection.deleteOne(filter);
  return result.deletedCount > 0;
}

/**
 * Get saved items with optional filtering and sorting
 * @param {object} application
 * @param {object} [options]
 * @param {string} [options.sort] - "asc" or "desc" (default: "desc")
 * @param {string} [options.source] - Filter by source
 * @param {string} [options.q] - Search query (title and url)
 * @returns {Promise<object[]>}
 */
export async function getItems(application, options = {}) {
  const collection = getCollection(application);
  const filter = {};
  if (options.source) {
    filter.source = options.source;
  }
  const sortDirection = options.sort === "asc" ? 1 : -1;
  const items = await collection
    .find(filter)
    .sort({ savedAt: sortDirection })
    .toArray();

  // ponytail: reads the whole list; use $contains once 1.0.0-beta.32, which
  // does not have it, is no longer supported
  const q = options.q?.toLowerCase();
  return q
    ? items.filter(({ title, url }) =>
        [title, url].some((text) => text?.toLowerCase().includes(q)),
      )
    : items;
}

/**
 * Check if a URL is already saved
 * @param {object} application
 * @param {string} url
 * @returns {Promise<boolean>}
 */
export async function isSaved(application, url) {
  const collection = getCollection(application);
  const item = await collection.findOne({ url });
  return !!item;
}

/**
 * Get distinct source values that have saved items
 * @param {object} application
 * @returns {Promise<string[]>}
 */
export async function getSources(application) {
  const collection = getCollection(application);
  const items = await collection.find({}).toArray();
  return [...new Set(items.map(({ source }) => source))].filter(Boolean).sort();
}
