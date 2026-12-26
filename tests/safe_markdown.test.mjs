import assert from "node:assert/strict";
import test from "node:test";
import { createSafeMarkdownRenderer } from "#ivlyrics/core/safeMarkdown.mjs";

const { renderSafeMarkdownToHTML } = createSafeMarkdownRenderer(() => "https://xpui.app.spotify.com");
const render = markdown => renderSafeMarkdownToHTML(markdown, { imageStyle: "s" });

test("a badge that links somewhere is shown as an image", () => {
	assert.equal(render("[![Build](https://ci.example/badge.svg)](https://ci.example/)"),
		'<p><a href="https://ci.example/" target="_blank" rel="noopener noreferrer">'
		+ '<img src="https://ci.example/badge.svg" alt="Build" style="s" loading="lazy" /></a></p>');
	assert.equal(render("[![Build](https://ci.example/badge.svg)](javascript:alert(1))"),
		'<p><img src="https://ci.example/badge.svg" alt="Build" style="s" loading="lazy" />)</p>');
});

test("code keeps link syntax and can label a link", () => {
	assert.equal(render("`[a](https://a.example)`"), "<p><code>[a](https://a.example)</code></p>");
	assert.equal(render("[`npm test`](https://a.example/)"),
		'<p><a href="https://a.example/" target="_blank" rel="noopener noreferrer"><code>npm test</code></a></p>');
	assert.equal(render('![`a" onerror="b`](https://a.example/i.png)'),
		'<p><img src="https://a.example/i.png" alt="`a&quot; onerror=&quot;b`" style="s" loading="lazy" /></p>');
});

test("placeholder characters in the text cannot repeat rendered parts", () => {
	assert.equal(render("[a](https://a.example/) \uE0000\uE001 [\uE0000\uE001](https://b.example/)"),
		'<p><a href="https://a.example/" target="_blank" rel="noopener noreferrer">a</a> 0 '
		+ '<a href="https://b.example/" target="_blank" rel="noopener noreferrer">0</a></p>');
});
