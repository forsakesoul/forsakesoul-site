// A drag can end with a click on the same link in Chromium.
for (const link of document.querySelectorAll('.card-main')) {
  link.addEventListener('click', event => {
    const selection = window.getSelection();
    if (event.detail && selection && !selection.isCollapsed && selection.containsNode(link, true)) {
      event.preventDefault();
    }
  });
}
// The notes drop into place on the first visit only, not on every way back to the home page.
const board = document.querySelector('.board');
if (board) {
  try {
    if (!sessionStorage.getItem('forsakesoul-home')) {
      sessionStorage.setItem('forsakesoul-home', '1');
      board.classList.add('first');
    }
  } catch {}
}
