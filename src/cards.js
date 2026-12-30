// A drag can end with a click on the same link in Chromium.
for (const link of document.querySelectorAll('.card-main')) {
  link.addEventListener('click', event => {
    const selection = window.getSelection();
    if (event.detail && selection && !selection.isCollapsed && selection.containsNode(link, true)) {
      event.preventDefault();
    }
  });
}
