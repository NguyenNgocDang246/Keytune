export function listenWebKeys(el, stream) {
  el.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    stream.down(e.key, e.code, e.timeStamp);
  });
  el.addEventListener('keyup', (e) => stream.up(e.code, e.timeStamp));
}
