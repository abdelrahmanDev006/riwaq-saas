try {
  document.documentElement.classList.toggle("dark", localStorage.getItem("riwaq_theme") === "dark");
} catch {
  // The light theme works when the browser blocks access to its storage.
}
