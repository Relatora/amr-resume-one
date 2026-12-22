// Runs before React hydrates, to avoid flashes: applies the saved theme, tints
// the mobile browser's toolbar to match, and covers the page on phones when
// the intro is about to play over it.
(function () {
  var root = document.documentElement;
  try {
    if (localStorage.getItem("resume-theme") === "light") root.classList.add("light");
  } catch {
    // storage unavailable - default theme applies
  }

  // lib/theme.ts updates this tag when the theme is toggled.
  var meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.content = root.classList.contains("light") ? "#f5f7fc" : "#070b15";
  document.head.appendChild(meta);

  // Same conditions as IntroProvider, and the same query as ProjectIntro.
  var seen = false;
  try {
    seen = !!sessionStorage.getItem("resume-intro-seen");
  } catch {
    // storage unavailable - the intro plays on every load
  }
  if (!seen && !location.hash && matchMedia("(pointer: coarse), (max-width: 767px)").matches) {
    root.classList.add("intro-pending");
  }
})();
