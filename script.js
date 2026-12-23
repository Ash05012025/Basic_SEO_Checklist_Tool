(function () {
  var $ = function (id) { return document.getElementById(id); };
  var input = $("input");
  var results = $("results");

  var SAMPLE = '<!DOCTYPE html>\n<html><head>\n<title>Handmade Leather Wallets and Cardholders | Northfield Goods</title>\n<meta name="description" content="Shop slim, hand-stitched leather wallets made in small batches.">\n</head>\n<body>\n<header><h2>Northfield Goods</h2></header>\n<img src="wallet.jpg" alt="Brown bifold wallet">\n<img src="stitch.jpg">\n<img src="divider.png" alt="">\n<p>Every wallet is cut and stitched by hand from vegetable-tanned leather. We make each one in small batches so nothing sits in a warehouse for long.</p>\n<script>var x = "ignored words in scripts";</script>\n</body></html>';

  // Escape text so pasted content is shown safely, never run as HTML
  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  // Collapse whitespace and trim
  function clean(s) {
    return (s || "").replace(/\s+/g, " ").trim();
  }

  // Build one result card. status: "ok" | "warn" | "bad"
  function card(status, title, badge, valueHtml, msg, extra) {
    return '<section class="check ' + status + '"><div class="head"><h2>' + title +
      '</h2><span class="badge">' + badge + '</span></div>' +
      (valueHtml ? '<div class="value">' + valueHtml + '</div>' : '') +
      (msg ? '<p class="msg">' + msg + '</p>' : '') +
      (extra || '') + '</section>';
  }

  // Length meter with a highlighted target zone. Scale runs from 0 to max.
  function meter(len, lo, hi, max) {
    var pct = function (n) { return Math.min(100, n / max * 100); };
    return '<div class="meter"><div class="zone" style="left:' + pct(lo) +
      '%;width:' + (pct(hi) - pct(lo)) + '%"></div>' +
      '<div class="fill" style="width:' + pct(len) + '%"></div></div>' +
      '<div class="scale"><span>0</span><span>' + lo + '–' + hi +
      ' target</span><span>' + max + '+</span></div>';
  }

  function analyze(src) {
    var out = "";

    // Does the pasted text look like HTML at all?
    var isHtml = /<\s*(html|head|body|title|meta|h[1-6]|p|div|img|a|span|ul|ol|section|article)[\s>\/]/i.test(src);

    if (!isHtml) {
      var plain = clean(src);
      var wc = plain ? plain.split(" ").length : 0;
      out += '<div class="note">No HTML tags detected, so this was treated as plain text. Only the word count applies.</div>';
      out += card("ok", "Word count", "Counted", wc.toLocaleString() + ' <small>words</small>', "");
      return out;
    }

    var doc = new DOMParser().parseFromString(src, "text/html");

    // ---- Title: target 50-60 characters ----
    var t = doc.querySelector("title");
    var title = t ? clean(t.textContent) : "";
    if (!title) {
      out += card("bad", "Title", "Missing", "", "No &lt;title&gt; tag found, or it is empty.");
    } else {
      var n = title.length, s, b, m;
      if (n >= 50 && n <= 60) {
        s = "ok"; b = "In range"; m = "Within the 50–60 character range.";
      } else if (n < 50) {
        s = "warn"; b = "Too short";
        m = "Add " + (50 - n) + " more character" + (50 - n === 1 ? "" : "s") + " to reach 50.";
      } else {
        s = "warn"; b = "Too long";
        m = "Cut " + (n - 60) + " character" + (n - 60 === 1 ? "" : "s") + " to reach 60. Search results may truncate it.";
      }
      out += card(s, "Title length", b, n + ' <small>characters</small>', m,
        meter(n, 50, 60, 80) + '<p class="text">' + esc(title) + '</p>');
    }

    // ---- Meta description: commonly 120-160 characters ----
    var md = doc.querySelector('meta[name="description" i]');
    var desc = md ? clean(md.getAttribute("content")) : "";
    if (!desc) {
      out += card("bad", "Meta description", "Missing", "", "No meta description found, or its content is empty.");
    } else {
      var d = desc.length, ds, db, dm;
      if (d >= 120 && d <= 160) {
        ds = "ok"; db = "In range"; dm = "Within the commonly used 120–160 character range.";
      } else if (d < 120) {
        ds = "warn"; db = "Short"; dm = "Under the commonly used 120–160 range. Search engines may write their own snippet.";
      } else {
        ds = "warn"; db = "Long"; dm = "Over 160 characters. It will probably be cut off in search results.";
      }
      out += card(ds, "Meta description length", db, d + ' <small>characters</small>', dm,
        meter(d, 120, 160, 200) + '<p class="text">' + esc(desc) + '</p>');
    }

    // ---- Word count: visible body text only ----
    var imgs = Array.prototype.slice.call(doc.querySelectorAll("img")); // grab images before cleanup
    var h1s = doc.querySelectorAll("h1");
    var body = doc.body;
    body.querySelectorAll("script,style,noscript,template").forEach(function (e) { e.remove(); });
    var text = clean(body.textContent);
    var words = text ? text.split(" ").length : 0;
    out += card("ok", "Word count", "Counted", words.toLocaleString() + ' <small>words</small>',
      "Visible page text only. Scripts, styles and tag attributes are not counted.");

    // ---- H1 ----
    if (h1s.length === 0) {
      out += card("bad", "H1 heading", "Missing", "", "No &lt;h1&gt; found. Add one main heading that describes the page.");
    } else if (h1s.length > 1) {
      out += card("warn", "H1 heading", h1s.length + " found", "",
        "Pages usually have a single &lt;h1&gt;. Found:",
        '<ul class="list">' + Array.prototype.map.call(h1s, function (h) {
          return "<li>" + esc(clean(h.textContent) || "(empty)") + "</li>";
        }).join("") + "</ul>");
    } else {
      var ht = clean(h1s[0].textContent);
      out += card(ht ? "ok" : "warn", "H1 heading", ht ? "Present" : "Empty", "",
        ht ? "One &lt;h1&gt; found." : "An &lt;h1&gt; exists but has no text.",
        ht ? '<p class="text">' + esc(ht) + '</p>' : "");
    }

    // ---- Image alt text ----
    if (imgs.length === 0) {
      out += card("ok", "Image alt text", "No images", "", "No &lt;img&gt; tags found.");
    } else {
      var missing = imgs.filter(function (i) { return !i.hasAttribute("alt"); });
      var empty = imgs.filter(function (i) { return i.hasAttribute("alt") && clean(i.getAttribute("alt")) === ""; });
      var label = function (i) { return i.getAttribute("src") ? i.getAttribute("src") : "(no src)"; };
      var extra = "";

      if (missing.length) {
        extra += '<p class="msg">Missing the alt attribute:</p><ul class="list">' +
          missing.map(function (i) { return "<li>" + esc(label(i)) + "</li>"; }).join("") + "</ul>";
      }
      if (empty.length) {
        extra += '<p class="msg" style="margin-top:10px">Empty alt (fine for decorative images, otherwise add a description):</p><ul class="list">' +
          empty.map(function (i) { return "<li>" + esc(label(i)) + "</li>"; }).join("") + "</ul>";
      }

      var st = missing.length ? "bad" : (empty.length ? "warn" : "ok");
      var bd = missing.length ? missing.length + " missing" : (empty.length ? "Check" : "All set");
      var summary = missing.length
        ? missing.length + " of " + imgs.length + " without an alt attribute."
        : (empty.length ? "Every image has an alt attribute; " + empty.length + " are empty." : "Every image has alt text.");

      out += card(st, "Image alt text", bd,
        imgs.length + ' <small>image' + (imgs.length === 1 ? "" : "s") + '</small>', summary, extra);
    }

    return out;
  }

  // ---- Buttons ----
  $("run").addEventListener("click", function () {
    var src = input.value;
    if (!src.trim()) {
      results.innerHTML = '<div class="note">Paste some HTML or text first.</div>';
      results.hidden = false;
      return;
    }
    results.innerHTML = analyze(src);
    results.hidden = false;
    results.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("sample").addEventListener("click", function () {
    input.value = SAMPLE;
    $("run").click();
  });

  $("clear").addEventListener("click", function () {
    input.value = "";
    results.hidden = true;
    results.innerHTML = "";
    input.focus();
  });
})();
