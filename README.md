# @rmdes/indiekit-endpoint-readlater

Read It Later endpoint for Indiekit. Save links from anywhere, to read when you have time.

The plug-in collects and publishes. It does not add a page to your website: your theme does that, whatever it is built with. See [Show it on your website](#show-it-on-your-website).

The list is public: anyone who knows the address can read it, whether or not your website shows it.

## Installation

```bash
npm install @rmdes/indiekit-endpoint-readlater
```

## Configuration

Add to your `indiekit.config.js`:

```javascript
export default {
  plugins: ["@rmdes/indiekit-endpoint-readlater"],
};
```

| Option | Type | Description |
| :--- | :--- | :--- |
| `mountPath` | `string` | Path to the plug-in. _Optional_, defaults to `/readlater`. The save buttons of other plug-ins and themes expect the default. |

## Requirements

- **Indiekit:** `>=1.0.0-beta.25`
- **Database:** any [database adapter](https://getindiekit.com/api/add-collection) Indiekit offers
- **Node.js:** `>=22.1`

## Usage

Go to `/readlater` on your Indiekit server to save a link, search the list or remove an item. Drag the **Read Later** bookmarklet to your bookmarks bar to save the page you are on.

`@rmdes/indiekit-endpoint-microsub` and `@rmdes/indiekit-endpoint-activitypub` show a save button in their readers when this plug-in is installed.

## Data

| Address | Format |
| :--- | :--- |
| `/readlater/feed.json` | Latest links as [JSON Feed](https://jsonfeed.org), dated when they were saved. The tag is where the link was saved from, such as `manual` or `bookmarklet`. `?limit=` sets how many, 50 by default and at most 200. |
| `/readlater/api/items` | All links as JSON. `?q=` searches titles and addresses, `?source=` keeps one source, `?sort=asc` puts the oldest first. |
| `/readlater/api/sources` | The sources in use, as JSON |

## Show it on your website

Read `feed.json` when your site builds, and rebuild it on a schedule: saving a link does not trigger a build the way publishing a post does. Replace `https://indiekit.example` with the address of your Indiekit server.

The examples put the page at `/reading-list/`. If Indiekit and your website share one domain, `/readlater` belongs to the plug-in.

### Eleventy

`_data/readlater.js`:

```js
export default async function () {
  const response = await fetch("https://indiekit.example/readlater/feed.json");
  if (!response.ok) throw new Error(`Reading list: ${response.status}`);
  return response.json();
}
```

`reading-list.njk`, in your content directory:

```njk
---
title: Reading list
permalink: /reading-list/
---
<ul>
{% for post in readlater.items %}
  <li>
    <a href="{{ post.url }}">{{ post.title }}</a>, from {{ post.tags[0] }}
  </li>
{% endfor %}
</ul>
```

### Hugo

`content/reading-list.md`:

```md
---
title: Reading list
layout: reading-list
---
```

`layouts/_default/reading-list.html`:

```go-html-template
{{ define "main" }}
{{ $url := "https://indiekit.example/readlater/feed.json" }}
{{ with try (resources.GetRemote $url) }}
  {{ with .Err }}
    {{ errorf "Reading list: %s" . }}
  {{ else with .Value }}
    {{ $feed := . | transform.Unmarshal (dict "format" "json") }}
    <ul>
    {{ range $feed.items }}
      <li>
        <a href="{{ .url }}">{{ .title }}</a>, from {{ index .tags 0 }}
      </li>
    {{ end }}
    </ul>
  {{ else }}
    {{ errorf "Reading list: nothing at %s" $url }}
  {{ end }}
{{ end }}
{{ end }}
```

Hugo keeps what it downloads: build with `--ignoreCache`, or set `maxAge` for `getresource` under [caches](https://gohugo.io/configuration/caches/).

### Jekyll

Jekyll cannot read an address itself. Download the file before each build:

```sh
curl -fsS https://indiekit.example/readlater/feed.json -o _data/readlater.json
```

`reading-list.html`:

```liquid
---
title: Reading list
permalink: /reading-list/
---
<ul>
{% for post in site.data.readlater.items %}
  <li>
    <a href="{{ post.url }}">{{ post.title | escape }}</a>, from {{ post.tags[0] | escape }}
  </li>
{% endfor %}
</ul>
```

## License

MIT
