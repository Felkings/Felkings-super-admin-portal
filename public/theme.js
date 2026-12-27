// Runs before the page draws, so dark mode doesn't flash white. Key shared with src/lib/theme.ts.
try {
  if (localStorage.getItem("felkings.theme") === "dark") {
    document.documentElement.classList.add("dark");
  }
} catch {}
