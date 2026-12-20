export class EventBus {
  constructor() {
    this.map = new Map();
  }

  on(event, cb) {
    if (!this.map.has(event)) this.map.set(event, []);
    this.map.get(event).push(cb);
    return () => this.off(event, cb);
  }

  once(event, cb) {
    const off = this.on(event, (payload, evt) => {
      off();
      cb(payload, evt);
    });
    return off;
  }

  off(event, cb) {
    const list = this.map.get(event);
    if (!list) return;
    const i = list.indexOf(cb);
    if (i >= 0) list.splice(i, 1);
  }

  // '*' listeners har event sunte hain: bus.on('*', (payload, eventName) => ...)
  emit(event, payload) {
    this._dispatch(this.map.get(event), payload, event);
    this._dispatch(this.map.get('*'), payload, event);
  }

  _dispatch(list, payload, event) {
    if (!list || list.length === 0) return;
    for (const cb of list.slice()) {
      try {
        cb(payload, event);
      } catch (err) {
        console.error(`[EventBus] handler error on "${event}"`, err);
      }
    }
  }

  clear() {
    this.map.clear();
  }
}
