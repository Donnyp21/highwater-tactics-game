// Mouse + keyboard input, translated to tile clicks and named keys.
export function attachInput(canvas, layout, handlers) {
  function tileAtEvent(e) {
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (canvas.width / r.width);
    const py = (e.clientY - r.top) * (canvas.height / r.height);
    const x = Math.floor((px - layout.boardX) / layout.tile);
    const y = Math.floor((py - layout.boardY) / layout.tile);
    return { px, py, x, y, inBoard: x >= 0 && y >= 0 && x < 11 && y < 8 };
  }
  canvas.addEventListener('mousemove', (e) => handlers.hover(tileAtEvent(e)));
  canvas.addEventListener('click', (e) => handlers.click(tileAtEvent(e)));
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    handlers.key(e.key);
  });
}
