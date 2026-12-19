// Apply the saved theme before the page is painted.
try {
  document.documentElement.dataset.theme =
    localStorage.getItem("catalogue-theme") || "light";
} catch {
  document.documentElement.dataset.theme = "light";
}
