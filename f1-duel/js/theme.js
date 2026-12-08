(() => {
  const root = document.documentElement;
  root.dataset.theme = "dark";
  try {
    localStorage.removeItem("f1-duel-theme");
  } catch (_) {}
})();
