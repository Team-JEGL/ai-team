// 메인 프로세스(창과 무관)에서 SSE를 구독한다. 연결이 끊기면 retry 간격으로 재연결한다.

/** SSE 텍스트 스트림 파서. feed(chunk)마다 완성된 이벤트를 onEvent로 넘긴다. */
export function createSseParser(onEvent) {
  let buf = '';
  let ev = { event: 'message', data: [], id: undefined };
  let retry;
  return {
    get retry() {
      return retry;
    },
    feed(chunk) {
      buf += chunk;
      let idx;
      while ((idx = buf.search(/\r\n|\r|\n/)) >= 0) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + (buf.startsWith('\r\n', idx) ? 2 : 1));
        if (line === '') {
          if (ev.data.length) onEvent({ event: ev.event, data: ev.data.join('\n'), id: ev.id });
          ev = { event: 'message', data: [], id: ev.id };
          continue;
        }
        if (line.startsWith(':')) continue;
        const c = line.indexOf(':');
        const field = c < 0 ? line : line.slice(0, c);
        let value = c < 0 ? '' : line.slice(c + 1);
        if (value.startsWith(' ')) value = value.slice(1);
        if (field === 'event') ev.event = value;
        else if (field === 'data') ev.data.push(value);
        else if (field === 'id') ev.id = value;
        else if (field === 'retry' && /^\d+$/.test(value)) retry = Number(value);
      }
    },
  };
}

export function connectSse(url, { onEvent, onStatus = () => {}, defaultRetryMs = 2000 } = {}) {
  let closed = false;
  let controller;
  let lastId;
  (async function loop() {
    while (!closed) {
      controller = new AbortController();
      const parser = createSseParser((e) => {
        lastId = e.id ?? lastId;
        onEvent(e);
      });
      try {
        onStatus('connecting');
        const res = await fetch(url, { headers: { accept: 'text/event-stream', ...(lastId ? { 'last-event-id': lastId } : {}) }, signal: controller.signal });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        onStatus('open');
        const decoder = new TextDecoder();
        for await (const chunk of res.body) parser.feed(decoder.decode(chunk, { stream: true }));
        onStatus('closed');
      } catch (e) {
        if (closed) break;
        onStatus(`error: ${e.message}`);
      }
      if (closed) break;
      await new Promise((r) => setTimeout(r, parser.retry ?? defaultRetryMs));
    }
  })();
  return {
    close() {
      closed = true;
      controller?.abort();
    },
  };
}
