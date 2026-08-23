export const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>linkbin</title>
<style>
  body { font: 16px system-ui, sans-serif; max-width: 32rem; margin: 3rem auto; padding: 0 1rem; }
  form { display: flex; gap: 0.5rem; }
  input[type="url"] { flex: 1; padding: 0.5rem; }
  button { padding: 0.5rem 1rem; }
  #result, #error { margin-top: 1rem; }
  #error { color: #b00020; }
  #short-link { user-select: all; }
</style>
</head>
<body>
<h1>linkbin</h1>
<form id="shorten-form">
  <input type="url" name="url" placeholder="https://example.com" required>
  <button type="submit">Shorten</button>
</form>
<div id="result" hidden>
  <span id="short-link"></span>
  <button id="copy" type="button">Copy</button>
</div>
<div id="error" hidden></div>
<script>
const form = document.getElementById('shorten-form');
const result = document.getElementById('result');
const error = document.getElementById('error');
const shortLink = document.getElementById('short-link');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  error.hidden = true;
  result.hidden = true;
  const url = new FormData(form).get('url');
  const res = await fetch('/links', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const body = await res.json();
  if (!res.ok) {
    error.textContent = body.error;
    error.hidden = false;
    return;
  }
  shortLink.textContent = location.origin + '/' + body.code;
  result.hidden = false;
});

document.getElementById('copy').addEventListener('click', () => {
  navigator.clipboard.writeText(shortLink.textContent).catch(() => {});
});
</script>
</body>
</html>
`;
