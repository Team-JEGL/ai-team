use std::io::{BufRead, BufReader};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SseEvent {
    pub event: String,
    pub data: String,
    pub id: Option<String>,
}

/// 줄 단위 SSE 파서. 빈 줄에서 이벤트를 완성한다.
#[derive(Default)]
pub struct SseParser {
    event: Option<String>,
    data: Vec<String>,
    last_id: Option<String>,
    pub retry_ms: Option<u64>,
}

impl SseParser {
    pub fn line(&mut self, line: &str) -> Option<SseEvent> {
        let line = line.trim_end_matches(['\r', '\n']);
        if line.is_empty() {
            let ev = self.event.take().unwrap_or_else(|| "message".into());
            if self.data.is_empty() {
                return None;
            }
            let data = std::mem::take(&mut self.data).join("\n");
            return Some(SseEvent { event: ev, data, id: self.last_id.clone() });
        }
        if line.starts_with(':') {
            return None;
        }
        let (field, value) = match line.find(':') {
            Some(i) => (&line[..i], line[i + 1..].strip_prefix(' ').unwrap_or(&line[i + 1..])),
            None => (line, ""),
        };
        match field {
            "event" => self.event = Some(value.to_string()),
            "data" => self.data.push(value.to_string()),
            "id" => self.last_id = Some(value.to_string()),
            "retry" => self.retry_ms = value.parse().ok(),
            _ => {}
        }
        None
    }
}

pub struct SseHandle {
    stop: Arc<AtomicBool>,
}

impl SseHandle {
    pub fn stop(&self) {
        self.stop.store(true, Ordering::SeqCst);
    }
}

/// 백그라운드 스레드에서 SSE를 구독한다. 끊기면 retry 간격으로 재연결한다.
pub fn spawn(
    url: String,
    on_event: impl Fn(SseEvent) + Send + 'static,
    on_status: impl Fn(String) + Send + 'static,
) -> SseHandle {
    let stop = Arc::new(AtomicBool::new(false));
    let stop2 = stop.clone();
    std::thread::Builder::new()
        .name("poc-sse".into())
        .spawn(move || {
            // 읽기 타임아웃 없음(서버 heartbeat 15초). 연결 타임아웃만 둔다.
            let client = reqwest::blocking::Client::builder()
                .connect_timeout(Duration::from_secs(5))
                .timeout(None)
                .build()
                .expect("http client");
            let mut last_id: Option<String> = None;
            while !stop2.load(Ordering::SeqCst) {
                on_status("connecting".into());
                let mut retry = 2000;
                let mut req = client.get(&url).header("accept", "text/event-stream");
                if let Some(id) = &last_id {
                    req = req.header("last-event-id", id);
                }
                match req.send().and_then(|r| r.error_for_status()) {
                    Ok(res) => {
                        on_status("open".into());
                        let mut parser = SseParser::default();
                        let mut reader = BufReader::new(res);
                        let mut line = String::new();
                        loop {
                            line.clear();
                            match reader.read_line(&mut line) {
                                Ok(0) => break,
                                Ok(_) => {
                                    if let Some(ev) = parser.line(&line) {
                                        last_id = ev.id.clone().or(last_id);
                                        on_event(ev);
                                    }
                                }
                                Err(_) => break,
                            }
                            if stop2.load(Ordering::SeqCst) {
                                return;
                            }
                        }
                        retry = parser.retry_ms.unwrap_or(retry);
                        on_status("closed".into());
                    }
                    Err(e) => on_status(format!("error: {e}")),
                }
                std::thread::sleep(Duration::from_millis(retry));
            }
        })
        .expect("spawn sse thread");
    SseHandle { stop }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_events() {
        let mut p = SseParser::default();
        let input = ": hi\r\nretry: 1500\r\nid: 7\r\nevent: notification\r\ndata: {\"a\":\r\ndata: 1}\r\n\r\ndata: plain\n\n";
        let got: Vec<_> = input.split_inclusive('\n').filter_map(|l| p.line(l)).collect();
        assert_eq!(
            got,
            vec![
                SseEvent { event: "notification".into(), data: "{\"a\":\n1}".into(), id: Some("7".into()) },
                SseEvent { event: "message".into(), data: "plain".into(), id: Some("7".into()) },
            ]
        );
        assert_eq!(p.retry_ms, Some(1500));
    }
}
