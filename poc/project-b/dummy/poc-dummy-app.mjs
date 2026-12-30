// G-4용 더미 실행 파일. 파일 이름(poc-dummy-app)이 프로세스 감지 표식이다.
// 사용: node poc-dummy-app.mjs [실행 초=10] [종료 코드=0]
const secs = Number(process.argv[2] ?? 10);
const code = Number(process.argv[3] ?? 0);
console.log(`poc-dummy-app pid=${process.pid} running ${secs}s, exit code ${code}`);
setTimeout(() => process.exit(code), secs * 1000);
