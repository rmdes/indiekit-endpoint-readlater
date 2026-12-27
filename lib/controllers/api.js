/**
 * Public API controller (no auth required)
 * @module controllers/api
 */

import { getItems, getSources } from "../storage/items.js";

/**
 * Before 1.1.0 any text could be saved: only a web address may become a link,
 * and parsing it encodes any quote that could end an HTML attribute
 */
const webUrl = (url) =>
  /^https?:/i.test(url) ? URL.parse(url)?.href : undefined;

/**
 * List saved items — GET /api/items
 * Public read-only endpoint for the frontend page
 */
async function listItems(request, response) {
  const { application } = request.app.locals;

  const { sort, source, q } = request.query;

  try {
    const items = await getItems(application, { sort, source, q });

    response.json({
      items: items.map((item) => ({
        id: item._id.toString(),
        url: item.url,
        title: item.title,
        source: item.source,
        savedAt: item.savedAt,
      })),
      total: items.length,
    });
  } catch (error) {
    console.error("[ReadLater API] listItems error:", error);
    response.status(500).json({ error: "Failed to fetch items" });
  }
}

/**
 * List distinct sources — GET /api/sources
 * Public read-only endpoint for filtering
 */
async function listSources(request, response) {
  const { application } = request.app.locals;

  try {
    const sources = await getSources(application);
    response.json({ items: sources });
  } catch (error) {
    console.error("[ReadLater API] listSources error:", error);
    response.status(500).json({ error: "Failed to fetch sources" });
  }
}

/**
 * Newest items as JSON Feed — GET /feed.json
 * Query: limit (default 50, at most 200)
 * @see {@link https://jsonfeed.org/version/1.1}
 */
async function feed(request, response) {
  const { application } = request.app.locals;

  try {
    const limit = Math.min(Math.max(Number.parseInt(request.query.limit, 10) || 50, 1), 200);
    const items = await getItems(application);

    response.type("application/feed+json").send(
      JSON.stringify({
        version: "https://jsonfeed.org/version/1.1",
        title: "Read It Later",
        home_page_url: application.url,
        feed_url: new URL(`${request.baseUrl}/feed.json`, application.url).href,
        items: items.slice(0, limit).map((item) => ({
          id: item._id.toString(),
          url: webUrl(item.url),
          title: item.title,
          content_text: item.title,
          date_published: item.savedAt,
          tags: [item.source],
        })),
      }),
    );
  } catch (error) {
    console.error("[ReadLater API] feed error:", error);
    response.status(500).json({ error: "Failed to fetch items" });
  }
}

export const readlaterApiController = { feed, listItems, listSources };
